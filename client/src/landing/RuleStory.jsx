import { useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { share } from '../lib/quota';
import { useCountUp } from '../lib/useCountUp';
import { kes } from '../format';

// The same sharing rule the server uses: shared costs plus per-person costs, split between whoever is still in.
const FLAT = 24000; const PER = 9500; const BUFFER = 5;
const BEFORE = share(FLAT, PER, 6, BUFFER);
const AFTER = share(FLAT, PER, 3, BUFFER);

const FRIENDS = [
  { name: 'Amina', hue: 'h0' }, { name: 'Brian', hue: 'h1' }, { name: 'Wanjiru', hue: 'h2' },
  { name: 'Otieno', hue: 'h3' }, { name: 'Zawadi', hue: 'h4' }, { name: 'Kip', hue: 'h0' },
];

const WHO = {
  start: { Amina: 'idle', Brian: 'idle', Wanjiru: 'idle', Otieno: 'idle', Zawadi: 'idle', Kip: 'idle' },
  paid: { Amina: 'paid', Brian: 'paid', Wanjiru: 'paid', Otieno: 'idle', Zawadi: 'idle', Kip: 'idle' },
  stalled: { Amina: 'paid', Brian: 'paid', Wanjiru: 'paid', Otieno: 'part', Zawadi: 'promise', Kip: 'typing' },
  after: { Amina: 'paid', Brian: 'paid', Wanjiru: 'paid', Otieno: 'refund', Zawadi: 'out', Kip: 'out' },
};
const LABEL = {
  idle: 'In the group chat', paid: `Paid ${kes(2000)}`, part: `Paid ${kes(800)}`, promise: '“Nitatuma kesho”',
  typing: 'Typing…', refund: `Refunded ${kes(800)}`, out: 'Removed',
};

const STEPS = [
  { frame: 'start', text: <>Six friends decide on a weekend in the Maasai Mara. The van, the camp and the game drives come to <b>{kes(BEFORE)}</b> each.</> },
  { frame: 'paid', text: <>The deposit is <b>{kes(2000)}</b> and it is due on Friday. Amina, Brian and Wanjiru pay the same day.</> },
  { frame: 'stalled', text: <>Otieno sends <b>{kes(800)}</b> and says the rest is coming. Zawadi says &ldquo;nitatuma kesho&rdquo;, which means <i>I&rsquo;ll send tomorrow</i>. Kip is typing.</> },
  { frame: 'stalled', deadline: true, text: <>Friday comes. In a group chat, this is where the organiser starts chasing people. In DreamPath, the deadline simply arrives.</> },
  { frame: 'after', deadline: true, ledger: true, text: <>Otieno gets his <b>{kes(800)}</b> back. Zawadi and Kip are removed. The cost is split between the three who paid: <b>{kes(AFTER)}</b> each.</> },
  { frame: 'after', deadline: true, ledger: true, text: <>That is <b>{kes(AFTER - BEFORE)}</b> more each, because three people now share the van instead of six. The whole group sees that straight away, and nobody pays for anyone else.</> },
  { frame: 'after', deadline: true, ledger: true, text: <>Every shilling sits in a ledger that no one can edit. Now try it with your own numbers.</> },
];

export default function RuleStory() {
  const [step, setStep] = useState(0);
  const refs = useRef([]);

  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 899px)').matches;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setStep(Number(e.target.dataset.i)); });
    }, { rootMargin: narrow ? '-60% 0px -10% 0px' : '-42% 0px -42% 0px' });
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const s = STEPS[step];
  const who = WHO[s.frame];
  const n = s.frame === 'after' ? 3 : 6;
  const shown = useCountUp(n === 3 ? AFTER : BEFORE, 800);

  return (
    <div className="rs">
      <div className="rs-stage-wrap">
        <div className="rs-stage" aria-hidden="true">
          <div className="rs-people">
            {FRIENDS.map((p) => {
              const st = who[p.name];
              return (
                <div key={p.name} className={`rs-p st-${st}`}>
                  <span className={`avatar ${p.hue}`}>{p.name[0]}</span>
                  <b>{p.name}</b>
                  <span>{LABEL[st]}</span>
                </div>
              );
            })}
          </div>
          <div className="rs-sum">
            <span className="rs-sum-l">Each person pays</span>
            <span className="rs-sum-n num">{kes(shown)}</span>
            <span className="rs-sum-s">Split between {n} people{s.deadline ? '' : '. Deposits are due on Friday.'}</span>
          </div>
          <div className={`rs-flag ${s.deadline ? 'on' : ''}`}>Friday: deposit deadline {s.deadline ? 'reached' : ''}</div>
          <ul className={`rs-ledger ${s.ledger ? 'on' : ''}`}>
            <li><Lock size={13} />Refund {kes(800)} to Otieno</li>
            <li><Lock size={13} />Zawadi removed. Nothing to refund</li>
            <li><Lock size={13} />Kip removed. Nothing to refund</li>
          </ul>
        </div>
      </div>
      <ol className="rs-steps">
        {STEPS.map((x, i) => (
          <li key={i} data-i={i} ref={(el) => { refs.current[i] = el; }} className={`rs-step ${i === step ? 'on' : ''}`}>
            <p>{x.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
