const { tripTotal, quota, lineTotal } = require('../src/lib/quota');
const { haversineKm, estimateMinutes, analyseItinerary, humanDuration } = require('../src/lib/geo');
const { normalizePhone } = require('../src/lib/phone');
const { parseStkCallback, parseB2cResult } = require('../src/lib/mpesa');

describe('Quota re-balancing (Section 3.8.4 of the proposal)', () => {
  const flat60k = [{ unit_price: 60000, quantity: 1, price_basis: 'flat' }];

  test('KES 60,000 with a 10% buffer shared by 12 people is KES 5,500 each', () => {
    expect(quota(flat60k, 12, 10)).toBe(5500);
  });
  test('when two members are pruned, the remaining 10 owe KES 6,600 each', () => {
    expect(quota(flat60k, 10, 10)).toBe(6600);
  });
  test('rounds up to a whole shilling so the group never falls short', () => {
    expect(quota([{ unit_price: 1000, quantity: 1, price_basis: 'flat' }], 3, 0)).toBe(334);
  });
  test('per-person items scale with group size, flat items are shared', () => {
    const items = [
      { unit_price: 24000, quantity: 1, price_basis: 'flat' },
      { unit_price: 3800, quantity: 2, price_basis: 'per_person' },
    ];
    expect(tripTotal(items, 4)).toBe(24000 + 7600 * 4);
    expect(quota(items, 4, 0)).toBe(6000 + 7600);
    expect(quota(items, 2, 0)).toBe(12000 + 7600);
  });
  test('an empty group or itinerary needs nothing', () => {
    expect(quota(flat60k, 0, 5)).toBe(0);
    expect(quota([], 4, 10)).toBe(0);
  });
  test('line totals respect the price basis', () => {
    expect(lineTotal({ unit_price: 1500, quantity: 2, price_basis: 'per_person' }, 5)).toBe(15000);
    expect(lineTotal({ unit_price: 1500, quantity: 2, price_basis: 'flat' }, 5)).toBe(3000);
  });
});

describe('Distance and travel time', () => {
  const nakuru = { latitude: -0.3031, longitude: 36.08 };
  const nairobi = { latitude: -1.2864, longitude: 36.8272 };
  test('Haversine distance Nakuru to Nairobi is about 140 km', () => {
    const d = haversineKm(nakuru, nairobi);
    expect(d).toBeGreaterThan(125);
    expect(d).toBeLessThan(150);
  });
  test('a point has zero distance to itself', () => expect(haversineKm(nakuru, nakuru)).toBe(0));
  test('travel time is estimated at 40 km/h', () => expect(estimateMinutes(40)).toBe(60));
  test('durations read naturally', () => {
    expect(humanDuration(45)).toBe('45 min');
    expect(humanDuration(120)).toBe('2 h');
    expect(humanDuration(95)).toBe('1 h 35 min');
  });
});

describe('Transit buffer warnings', () => {
  const t = (h, m = 0) => h * 60 + m; // minutes after midnight, Nairobi time
  const mk = (id, type, coords, startMin, endMin) => ({
    item_id: id, title: `Stop ${id}`, type, latitude: coords[0], longitude: coords[1],
    start_at: new Date(Date.UTC(2030, 0, 10, 0, startMin - 180)), end_at: new Date(Date.UTC(2030, 0, 10, 0, endMin - 180)),
  });
  const gate = [-0.3667, 36.0833];
  const hellsGate = [-0.9, 36.317]; // about 66 km away

  test('flags two far-apart activities that are only 20 minutes apart', async () => {
    const { warnings } = await analyseItinerary([mk(1, 'activity', gate, t(6), t(10)), mk(2, 'activity', hellsGate, t(10, 20), t(12))]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatchObject({ status: 'tight', gap_minutes: 20, method: 'estimate' });
    expect(warnings[0].message).toMatch(/Stop 1 and Stop 2/);
  });
  test('accepts the same stops with enough time between them', async () => {
    const { warnings } = await analyseItinerary([mk(1, 'activity', gate, t(6), t(10)), mk(2, 'activity', hellsGate, t(13), t(15))]);
    expect(warnings).toHaveLength(0);
  });
  test('flags overlapping activities', async () => {
    const { warnings } = await analyseItinerary([mk(1, 'activity', gate, t(9), t(12)), mk(2, 'activity', gate, t(11), t(13))]);
    expect(warnings[0].status).toBe('overlap');
  });
  test('does not warn about stays, which are not a place you rush between', async () => {
    const { warnings } = await analyseItinerary([mk(1, 'stay', gate, t(6), t(10)), mk(2, 'activity', hellsGate, t(10), t(11))]);
    expect(warnings).toHaveLength(0);
  });
  test('skips legs when a stop has no coordinates', async () => {
    const a = mk(1, 'activity', gate, t(6), t(7)); const b = { ...mk(2, 'activity', gate, t(7, 5), t(8)), latitude: null, longitude: null };
    expect((await analyseItinerary([a, b])).legs).toHaveLength(0);
  });
});

describe('Phone numbers', () => {
  test.each([
    ['0712345678', '254712345678'], ['+254 712 345 678', '254712345678'], ['254112345678', '254112345678'], ['0112-345-678', '254112345678'],
  ])('%s becomes %s', (input, out) => expect(normalizePhone(input)).toBe(out));
  test.each(['12345', '0612345678', 'abcdefghij', '', null])('rejects %p', (input) => expect(normalizePhone(input)).toBeNull());
});

describe('Daraja payloads', () => {
  test('reads a successful STK callback', () => {
    const cb = parseStkCallback({ Body: { stkCallback: { MerchantRequestID: 'm', CheckoutRequestID: 'ws_CO_1', ResultCode: 0, ResultDesc: 'ok',
      CallbackMetadata: { Item: [{ Name: 'Amount', Value: 500 }, { Name: 'MpesaReceiptNumber', Value: 'QWE123' }] } } } });
    expect(cb).toMatchObject({ providerRef: 'ws_CO_1', ok: true, amount: 500, receipt: 'QWE123' });
  });
  test('reads a cancelled STK callback', () => {
    const cb = parseStkCallback({ Body: { stkCallback: { CheckoutRequestID: 'ws_CO_2', ResultCode: 1032, ResultDesc: 'Request cancelled by user' } } });
    expect(cb).toMatchObject({ ok: false, reason: 'Request cancelled by user' });
  });
  test('reads a B2C result', () => {
    const r = parseB2cResult({ Result: { ResultCode: 0, OriginatorConversationID: 'o-1', ResultParameters: { ResultParameter: [{ Key: 'TransactionAmount', Value: 750 }, { Key: 'TransactionReceipt', Value: 'RFD1' }] } } });
    expect(r).toMatchObject({ providerRef: 'o-1', ok: true, amount: 750, receipt: 'RFD1' });
  });
});
