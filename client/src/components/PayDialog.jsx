import { celebrate } from './celebrate';
import { useEffect, useRef, useState } from 'react';
import { Check, Smartphone } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import Sheet from './Sheet';
import { kes } from '../format';

const local = (p) => (p && p.startsWith('254') ? `0${p.slice(3)}` : p || '');

/** Deposit flow: amount, M-Pesa prompt on the phone, then confirmation. */
export default function PayDialog({ detail, onClose, onPaid }) {
  const { user } = useAuth();
  const { trip, me } = detail;
  const depositGap = trip.group && !me.deposit_paid ? Math.max(Math.min(me.remaining, trip.group.deposit_amount - me.paid), 0) : 0;
  const [amount, setAmount] = useState(String(depositGap || me.remaining));
  const [phone, setPhone] = useState(local(user.phone));
  const [stage, setStage] = useState('form');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [demo, setDemo] = useState(false);
  const timer = useRef(null);

  useEffect(() => { api('/health').then((h) => setDemo(h.mpesa_mode === 'simulate')).catch(() => {}); return () => clearInterval(timer.current); }, []);

  const value = Number(amount) || 0;
  const min = Math.min(10, me.remaining);
  const invalid = value < min ? `The smallest deposit is ${kes(min)}.` : value > me.remaining ? `Your remaining share is ${kes(me.remaining)}.` : '';

  const poll = (id) => {
    const started = Date.now();
    timer.current = setInterval(async () => {
      try {
        const r = await api(`/payments/${id}`);
        if (r.status !== 'pending') {
          clearInterval(timer.current); setResult(r);
          setStage(r.status === 'success' ? 'success' : 'failed');
          if (r.status === 'success') { onPaid(); celebrate(); }
        } else if (Date.now() - started > 120000) {
          clearInterval(timer.current); setResult({ failure_reason: 'We did not get a reply from M-Pesa in time. If money left your account, it will show in the ledger shortly.' }); setStage('failed');
        }
      } catch { /* keep polling */ }
    }, 1500);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (invalid) return setError(invalid);
    setError('');
    try {
      const r = await api(`/trips/${trip.trip_id}/deposits`, { method: 'POST', body: { amount: value, phone } });
      setStage('waiting'); poll(r.request_id);
    } catch (err) { setError(err.message); }
  };

  const chips = [];
  if (depositGap > 0) chips.push([`Deposit ${kes(depositGap)}`, depositGap]);
  if (me.remaining > depositGap) chips.push([`Full share ${kes(me.remaining)}`, me.remaining]);

  return (
    <Sheet title={stage === 'form' ? 'Add to your share' : 'M-Pesa payment'} onClose={onClose}>
      {stage === 'form' && (
        <form className="stack" style={{ '--gap': '16px' }} onSubmit={submit} noValidate>
          <div className="share"><span className="small muted">Still to pay for {trip.title}</span><b>{kes(me.remaining)}</b></div>
          {chips.length > 0 && <div className="type-chips">{chips.map(([l, v]) => <button key={l} type="button" className="chip-btn" aria-pressed={value === v} onClick={() => setAmount(String(v))}>{l}</button>)}</div>}
          <div className="field">
            <label htmlFor="amt">Amount</label>
            <div className="input-affix"><span>KES</span><input id="amt" className="input num" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} aria-invalid={!!invalid} /></div>
            {invalid && <span className="hint" style={{ color: 'var(--alert)' }}>{invalid}</span>}
          </div>
          <div className="field">
            <label htmlFor="ph">M-Pesa number</label>
            <input id="ph" className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <span className="hint">We send a payment prompt to this phone. Enter your M-Pesa PIN to approve.</span>
          </div>
          {demo && <div className="banner info xs">Demo mode: no real money moves. The payment is confirmed automatically a few seconds after you send it.</div>}
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="btn btn-primary btn-lg" disabled={!!invalid}>Send M-Pesa prompt</button>
        </form>
      )}
      {stage === 'waiting' && (
        <div className="pay-state" aria-live="polite">
          <Smartphone size={40} color="var(--ink-2)" aria-hidden="true" />
          <h3>Check your phone</h3>
          <p className="muted">Enter your M-Pesa PIN to pay {kes(value)}. This screen updates by itself.</p>
          <div className="spinner" aria-label="Waiting for M-Pesa" />
        </div>
      )}
      {stage === 'success' && (
        <div className="pay-state" aria-live="polite">
          <div className="tick"><Check size={34} strokeWidth={3} aria-hidden="true" /></div>
          <h3>{kes(value)} received</h3>
          {result && result.mpesa_ref && <p className="muted small">M-Pesa reference {result.mpesa_ref}</p>}
          <button className="btn btn-ink" onClick={onClose}>Done</button>
        </div>
      )}
      {stage === 'failed' && (
        <div className="pay-state" aria-live="polite">
          <div className="form-error" role="alert">{(result && result.failure_reason) || 'The payment did not go through.'}</div>
          <button className="btn btn-ink" onClick={() => { setStage('form'); setError(''); }}>Try again</button>
        </div>
      )}
    </Sheet>
  );
}
