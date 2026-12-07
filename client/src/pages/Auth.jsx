import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import Brand from '../components/Logo';
import Trail from '../components/Trail';

const DEMO_PASSWORD = 'DreamPath#2026';
const DEMOS = [
  { email: 'amina@dreampath.test', label: 'Amina, trip organiser' },
  { email: 'brian@dreampath.test', label: 'Brian, group member' },
  { email: 'lodge@dreampath.test', label: 'Rift View Lodge, vendor' },
  { email: 'admin@dreampath.test', label: 'Site admin' },
];

export default function Auth({ initialMode = 'login' }) {
  const { login, register } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/';
  const [mode, setMode] = useState(initialMode);
  const [health, setHealth] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [f, setF] = useState({ full_name: '', email: '', phone: '', password: '', role: 'traveller', business_name: '', consent: false });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  useEffect(() => { api('/health').then(setHealth).catch(() => {}); }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      if (mode === 'login') await login(f.email, f.password);
      else await register({ ...f, business_name: f.role === 'vendor' ? f.business_name : undefined });
      nav(next, { replace: true });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const demo = async (email) => {
    setBusy(true); setError('');
    try { await login(email, DEMO_PASSWORD); nav(next, { replace: true }); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="auth">
      <section className="auth-art on-ink">
        <Brand />
        <div className="stack" style={{ '--gap': '20px' }}>
          <h1>Get your whole group there.</h1>
          <p className="lede">Save for a trip together through M-Pesa. If someone doesn&rsquo;t commit by the deadline, they&rsquo;re refunded in full and everyone&rsquo;s share is recalculated.</p>
        </div>
        <div style={{ maxWidth: 520 }}><Trail progress={0.62} initial="A" label="A trip that is 62% saved" /></div>
      </section>

      <section className="auth-form">
        <div className="inner">
          <div className="seg block" role="tablist" aria-label="Account">
            <button role="tab" aria-selected={mode === 'login'} onClick={() => { setMode('login'); setError(''); }}>Log in</button>
            <button role="tab" aria-selected={mode === 'register'} onClick={() => { setMode('register'); setError(''); }}>Create account</button>
          </div>

          <form className="stack" style={{ '--gap': '16px' }} onSubmit={submit} noValidate>
            {mode === 'register' && (
              <>
                <div className="seg block" role="group" aria-label="I am a">
                  <button type="button" aria-pressed={f.role === 'traveller'} onClick={() => setF((x) => ({ ...x, role: 'traveller' }))}>I&rsquo;m travelling</button>
                  <button type="button" aria-pressed={f.role === 'vendor'} onClick={() => setF((x) => ({ ...x, role: 'vendor' }))}>I run a business</button>
                </div>
                <div className="field"><label htmlFor="name">Full name</label><input id="name" className="input" autoComplete="name" value={f.full_name} onChange={set('full_name')} /></div>
                {f.role === 'vendor' && <div className="field"><label htmlFor="biz">Business name</label><input id="biz" className="input" value={f.business_name} onChange={set('business_name')} /></div>}
                <div className="field">
                  <label htmlFor="phone">M-Pesa phone number</label>
                  <input id="phone" className="input" inputMode="tel" autoComplete="tel" placeholder="0712 345 678" value={f.phone} onChange={set('phone')} />
                </div>
              </>
            )}
            <div className="field"><label htmlFor="email">Email</label><input id="email" type="email" className="input" autoComplete="email" value={f.email} onChange={set('email')} /></div>
            <div className="field">
              <label htmlFor="pw">Password</label>
              <input id="pw" type="password" className="input" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={f.password} onChange={set('password')} />
              {mode === 'register' && <span className="hint">At least 8 characters, with a letter and a number.</span>}
            </div>
            {mode === 'register' && (
              <label className="check">
                <input type="checkbox" checked={f.consent} onChange={set('consent')} />
                <span>I agree that DreamPath may store my name, phone number and payment records to run my trips, as described under the Data Protection Act, 2019.</span>
              </label>
            )}
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'One moment' : mode === 'login' ? 'Log in' : 'Create account'}</button>
          </form>

          {health && health.demo && (
            <div className="demo-box">
              <div><b className="small">Demo accounts</b><p className="hint">One tap to look around. All use the same demo password.</p></div>
              <div className="row wrap" style={{ '--gap': '8px' }}>
                {DEMOS.map((d) => <button key={d.email} type="button" className="chip-btn" disabled={busy} onClick={() => demo(d.email)}>{d.label}</button>)}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
