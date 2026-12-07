import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogoMark } from '../components/Logo';
import { PHOTOS } from '../data/photos';
import RuleStory from '../landing/RuleStory';
import RuleDemo from '../landing/RuleDemo';
import Journey from '../landing/Journey';
import BackdropSection from '../landing/BackdropSection';
import RouteMap from '../landing/RouteMap';
import '../styles/story.css';
import '../styles/landing-play.css';

const RULES = [
  { photo: 'mara-lions', title: 'A ledger nobody can edit', text: 'Every deposit, refund and booking is recorded once, in front of the whole group. Even the database refuses to change an entry.' },
  { photo: 'mara', title: 'Deadlines that enforce themselves', text: 'At the deadline the system removes anyone who has not paid, refunds them, and tells the group what changed. Nobody has to chase.' },
  { photo: 'nakuru', title: 'Shares that stay fair', text: 'Rooms and activities cost per person. A van is shared. When the group changes, every share is recalculated from those two facts.' },
  { photo: 'kenya', title: 'Timing checks on the map', text: 'If two stops are too close together for the drive between them, DreamPath warns you before anyone leaves.' },
];

function Rules() {
  const [on, setOn] = useState(0);
  const photos = RULES.map((r) => PHOTOS[r.photo]);
  return (
    <BackdropSection photos={photos} active={on} className="lp-rules" aria-labelledby="rules-h">
      <div className="lp-wrap">
        <h2 id="rules-h" className="lp-h2">What the app takes care of.</h2>
        <ul className="rules-list">
          {RULES.map((r, i) => (
            <li key={r.title} className={i === on ? 'on' : ''}>
              <h3>
                <button type="button" aria-expanded={i === on} aria-controls={`rule-${i}`}
                  onClick={() => setOn(i)} onFocus={() => setOn(i)}
                  onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOn(i); }}>{r.title}</button>
              </h3>
              <div className="rule-body"><p id={`rule-${i}`}>{r.text}</p></div>
            </li>
          ))}
        </ul>
      </div>
    </BackdropSection>
  );
}

export default function Landing() {
  const [solid, setSolid] = useState(false);
  const hero = PHOTOS.mara;
  const cta = PHOTOS.kenya;

  useEffect(() => {
    document.body.classList.add('lp-body');
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const on = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY; const vh = window.innerHeight;
        setSolid(y > vh * 0.78);
        if (!calm && y < vh * 1.2) document.documentElement.style.setProperty('--hp', String(Math.min(1, y / vh)));
      });
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => { document.body.classList.remove('lp-body'); window.removeEventListener('scroll', on); document.documentElement.style.removeProperty('--hp'); if (raf) cancelAnimationFrame(raf); };
  }, []);

  return (
    <div className="lp">
      <header className={`lp-head ${solid ? 'solid' : ''}`}>
        <Link to="/" className="brand" aria-label="DreamPath home"><LogoMark /><span>DreamPath</span></Link>
        <nav className="row" style={{ '--gap': '8px' }} aria-label="Account">
          <Link to="/login" className="lp-link">Log in</Link>
          <Link to="/register" className="btn btn-primary btn-sm">Create account</Link>
        </nav>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-h">
          <div className="hero-photo"><img src={hero.src} alt={hero.alt} fetchpriority="high" decoding="async" /></div>
          <div className="hero-scrim" />
          <div className="hero-copy">
            <h1 id="hero-h">Everyone says they&rsquo;re coming.</h1>
            <p>DreamPath is where a group saves for a trip together and finds out who is really in, before the money is spent.</p>
            <div className="row wrap" style={{ '--gap': '12px' }}>
              <Link to="/register" className="btn btn-primary btn-lg">Start a trip</Link>
              <a href="#story" className="btn btn-ghost btn-lg">See what happens next</a>
            </div>
          </div>
        </section>

        <BackdropSection id="story" photos={[PHOTOS.nakuru]} torch className="story" aria-labelledby="story-h">
          <div className="lp-wrap">
            <h2 id="story-h" className="lp-h2">Here is how a group trip usually goes.</h2>
          </div>
          <div className="lp-wrap"><RuleStory /></div>
        </BackdropSection>

        <section className="lp-demo" aria-labelledby="demo-h">
          <div className="lp-wrap">
            <h2 id="demo-h" className="lp-h2">Now change the numbers.</h2>
            <p className="lp-lede">Press a name to change what they have paid, move the sliders, then run the deadline. It is the same sharing maths the real app uses.</p>
            <RuleDemo />
          </div>
        </section>

        <Journey />

        <section className="lp-route" aria-labelledby="route-h">
          <div className="lp-wrap">
            <h2 id="route-h" className="lp-h2">Plan the drive.</h2>
            <p className="lp-lede">Press places on the map of Kenya to build a route. DreamPath adds up the distance and the driving time, and warns you when two stops are too close together for the drive between them.</p>
            <RouteMap />
          </div>
        </section>

        <Rules />

        <section className="closing" aria-labelledby="cta-h">
          <div className="hero-photo"><img src={cta.src} alt={cta.alt} loading="lazy" decoding="async" /></div>
          <div className="hero-scrim" />
          <div className="hero-copy">
            <h2 id="cta-h">Start the trip your group chat keeps talking about.</h2>
            <div className="row wrap" style={{ '--gap': '12px' }}>
              <Link to="/register" className="btn btn-primary btn-lg">Create an account</Link>
              <Link to="/login" className="btn btn-ghost btn-lg">Try the demo</Link>
            </div>
          </div>
        </section>
      </main>
      <footer className="lp-foot">DreamPath Travel. A diploma project at Kabarak University. Vendors and prices in the demo are fictional. <Link to="/credits" style={{ textDecoration: 'underline' }}>Photo credits</Link></footer>
    </div>
  );
}
