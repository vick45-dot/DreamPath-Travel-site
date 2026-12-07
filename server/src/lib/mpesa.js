const crypto = require('crypto');
const fs = require('fs');
const config = require('../config');

const { mpesa } = config;
const isSimulated = () => mpesa.mode !== 'daraja';

let tokenCache = { value: null, expires: 0 };

async function getToken() {
  if (tokenCache.value && Date.now() < tokenCache.expires) return tokenCache.value;
  const basic = Buffer.from(`${mpesa.consumerKey}:${mpesa.consumerSecret}`).toString('base64');
  const res = await fetch(`${mpesa.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${basic}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Daraja token request failed (${res.status})`);
  const data = await res.json();
  tokenCache = { value: data.access_token, expires: Date.now() + (Number(data.expires_in) - 60) * 1000 };
  return tokenCache.value;
}

const timestamp = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);

async function darajaPost(path, body) {
  const token = await getToken();
  const res = await fetch(`${mpesa.baseUrl}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.errorMessage || `Daraja request failed (${res.status})`);
  return data;
}

/** Send an STK Push prompt to the customer's phone. Returns { providerRef }. */
async function stkPush({ phone, amount, accountRef, description }) {
  if (isSimulated()) return { providerRef: `SIM-STK-${crypto.randomBytes(6).toString('hex')}` };
  const ts = timestamp();
  const password = Buffer.from(`${mpesa.shortcode}${mpesa.passkey}${ts}`).toString('base64');
  const data = await darajaPost('/mpesa/stkpush/v1/processrequest', {
    BusinessShortCode: mpesa.shortcode,
    Password: password,
    Timestamp: ts,
    TransactionType: 'CustomerPayBillOnline',
    Amount: amount,
    PartyA: phone,
    PartyB: mpesa.shortcode,
    PhoneNumber: phone,
    CallBackURL: `${mpesa.callbackBase}/api/mpesa/callback/${mpesa.callbackSecret}`,
    AccountReference: accountRef,
    TransactionDesc: description,
  });
  if (data.ResponseCode !== '0') throw new Error(data.ResponseDescription || 'STK Push was not accepted');
  return { providerRef: data.CheckoutRequestID };
}

function securityCredential() {
  const cert = fs.readFileSync(mpesa.certPath);
  return crypto
    .publicEncrypt({ key: cert, padding: crypto.constants.RSA_PKCS1_PADDING }, Buffer.from(mpesa.initiatorPassword))
    .toString('base64');
}

/** Pay money back to a customer (B2C). Returns { providerRef }. */
async function b2c({ phone, amount, remarks }) {
  if (isSimulated()) return { providerRef: `SIM-B2C-${crypto.randomBytes(6).toString('hex')}` };
  const data = await darajaPost('/mpesa/b2c/v1/paymentrequest', {
    InitiatorName: mpesa.initiatorName,
    SecurityCredential: securityCredential(),
    CommandID: 'BusinessPayment',
    Amount: amount,
    PartyA: mpesa.b2cShortcode,
    PartyB: phone,
    Remarks: remarks,
    QueueTimeOutURL: `${mpesa.callbackBase}/api/mpesa/b2c/timeout/${mpesa.callbackSecret}`,
    ResultURL: `${mpesa.callbackBase}/api/mpesa/b2c/result/${mpesa.callbackSecret}`,
    Occasion: 'DreamPath refund',
  });
  if (data.ResponseCode !== '0') throw new Error(data.ResponseDescription || 'B2C refund was not accepted');
  return { providerRef: data.OriginatorConversationID };
}

/** Pull the fields we need out of a Daraja STK callback body. */
function parseStkCallback(body) {
  const cb = body && body.Body && body.Body.stkCallback;
  if (!cb) return null;
  const items = (cb.CallbackMetadata && cb.CallbackMetadata.Item) || [];
  const meta = Object.fromEntries(items.map((i) => [i.Name, i.Value]));
  return {
    providerRef: cb.CheckoutRequestID,
    ok: cb.ResultCode === 0,
    reason: cb.ResultDesc,
    amount: meta.Amount != null ? Number(meta.Amount) : null,
    receipt: meta.MpesaReceiptNumber || null,
  };
}

/** Pull the fields we need out of a Daraja B2C result body. */
function parseB2cResult(body) {
  const r = body && body.Result;
  if (!r) return null;
  const params = (r.ResultParameters && r.ResultParameters.ResultParameter) || [];
  const meta = Object.fromEntries(params.map((p) => [p.Key, p.Value]));
  return {
    providerRef: r.OriginatorConversationID,
    ok: r.ResultCode === 0,
    reason: r.ResultDesc,
    amount: meta.TransactionAmount != null ? Number(meta.TransactionAmount) : null,
    receipt: meta.TransactionReceipt || r.TransactionID || null,
  };
}

module.exports = { isSimulated, stkPush, b2c, parseStkCallback, parseB2cResult };
