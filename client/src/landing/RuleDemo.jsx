import { useMemo, useState } from 'react';
import { Check, Clock, Lock, RotateCcw, UserX } from 'lucide-react';
import { share } from '../lib/quota';
import { useCountUp } from '../lib/useCountUp';
import { kes } from '../format';

const PEOPLE = [
  { name: 'Amina', hue: 'h0' }, { name: 'Brian', hue: 'h1' }, { name: 'Wanjiru', hue: 'h2' },
  { name: 'Otieno', hue: 'h3' }, { name: 'Zawadi', hue: 'h4' }, { name: 'Kip', hue: 'h0' },
];
const START = { Amina: 'paid', Brian: 'paid', Wanjiru: 'paid', Otieno: 'part', Zawadi: 'none', Kip: 'none' };
const DEPOSIT = 2000;
const PART = 800;
const NEXT = { none: 'part', part: 'paid', paid: 'none' };
const LABEL = { none: 'Hasn’t paid', part: `Paid ${kes(PART)} of ${kes(DEPOSIT)}`, paid: `Paid ${kes(DEPOSIT)}` };
const ICON = { none: Clock, part: Clock, paid: Check };

function Slider({ id, label, value, min, max, step, onChange, format }) {
  return (
    <div className="rd-slider">
      <label htmlFor={id}>{label}<output htmlFor={id}>{format(value)}</output></label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export default function RuleDemo() {
  const [states, setStates] = useState(START);
  const [after, setAfter] = useState(false);
  const [flat, setFlat] = useState(24000);
  const [per, setPer] = useState(9500);
  const [buf, setBuf] = useState(5);

  const everyone = PEOPLE.length;
  const stayers = PEOPLE.filter((p) => states[p.name] === 'paid');
  const gone = PEOPLE.filter((p) => states[p.name] !== 'paid');
  const n = after ? stayers.length : everyone;

  const before = share(flat, per, everyone, buf);
  const now = share(flat, per, n, buf);
  const shown = useCountUp(now);
  const rise = now - before;

  const cycle = (name) => { if (!after) setStates((s) => ({ ...s, [name]: NEXT[s[name]] })); };
  const reset = () => { setAfter(false); setStates(START); };

  const ledger = useMemo(() => {
    if (!after) return [];
    return gone.map((p) => (states[p.name] === 'part'
      ? { id: p.name, text: `Refund ${kes(PART)} to ${p.name}`, tone: 'refund' }
      : { id: p.name, text: `${p.name} removed. Nothing to refund`, tone: 'plain' }));
  }, [after, gone, states]);

  let message;
  if (!after) message = `Split between ${everyone} people. Deposits are due in 3 days.`;
  else if (n === 0) message = 'Nobody paid the deposit, so there is no trip to split.';
  else if (rise === 0) message = `Everyone paid, so nobody is removed. The share stays the same.`;
  else message = `Split between ${n} ${n === 1 ? 'person' : 'people'}, up from ${kes(before)}.`;

  return (
    <div className="rd">
      <div className="rd-people" role="group" aria-label="The group">
        {PEOPLE.map((p) => {
          const st = states[p.name]; const out = after && st !== 'paid'; const Icon = out ? UserX : ICON[st];
          return (
            <button type="button" key={p.name} className={`rd-person st-${st} ${out ? 'out' : ''} ${after && !out ? 'kept' : ''}`}
              onClick={() => cycle(p.name)} disabled={after} aria-label={`${p.name}: ${out ? 'removed' : LABEL[st]}.${after ? '' : ' Press to change.'}`}>
              <span className={`avatar ${p.hue}`} aria-hidden="true">{p.name[0]}</span>
              <b>{p.name}</b>
              <span className="rd-status"><Icon size={14} aria-hidden="true" />{out ? 'Removed' : LABEL[st]}</span>
            </button>
          );
        })}
      </div>

      <div className="rd-grid">
        <div className="rd-controls">
          <Slider id="rd-flat" label="Shared costs (a van)" value={flat} min={0} max={40000} step={1000} onChange={setFlat} format={kes} />
          <Slider id="rd-per" label="Costs per person (stay, activities)" value={per} min={3000} max={20000} step={500} onChange={setPer} format={kes} />
          <Slider id="rd-buf" label="Safety buffer" value={buf} min={0} max={10} step={1} onChange={setBuf} format={(v) => `${v}%`} />
          <p className="rd-hint">Shared costs stay the same when people leave. Per-person costs leave with them. That is why the share moves.</p>
        </div>

        <div className="rd-result">
          <span className="rd-label">Each person pays</span>
          <output className="rd-amount num" aria-live="polite">{kes(shown)}</output>
          <p className="rd-msg">{message}</p>
          {after && n > 0 && rise > 0 && <span className="rd-delta">+{kes(rise)} each</span>}
          <div className="rd-actions">
            {!after
              ? <button type="button" className="btn btn-primary" onClick={() => setAfter(true)} data-cursor="Run">Run the deadline</button>
              : <button type="button" className="btn btn-line" onClick={reset}><RotateCcw size={16} aria-hidden="true" />Start again</button>}
          </div>
        </div>
      </div>

      {after && (
        <div className="rd-ledger" role="status">
          <div className="rd-ledger-head"><Lock size={14} aria-hidden="true" /><b>Ledger</b><span>Entries can&rsquo;t be edited or deleted</span></div>
          <ul>
            {ledger.map((l, i) => <li key={l.id} className={l.tone} style={{ '--d': `${i * 120}ms` }}>{l.text}</li>)}
            {n > 0 && <li className="plain" style={{ '--d': `${ledger.length * 120}ms` }}>Everyone&rsquo;s share recalculated for {n} {n === 1 ? 'person' : 'people'}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
