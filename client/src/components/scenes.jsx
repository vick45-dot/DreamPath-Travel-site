import { useId } from 'react';

/**
 * Purpose-drawn illustrations used wherever a listing, trip or destination has no real photo.
 * Every scene is drawn on a 400 x 260 canvas and scales to fill its container.
 */

const INK = '#0F2E3A';
const FLAMINGO = '#FF5C7A';
const GOLD = '#F2B33D';

const useUid = () => useId().replace(/:/g, '');

function ridge(y, amp, freq, phase, steps = 48) {
  let d = 'M0 260';
  for (let i = 0; i <= steps; i += 1) {
    const x = (400 / steps) * i;
    const yy = y + Math.sin(i * freq + phase) * amp + Math.sin(i * freq * 2.3 + phase * 1.7) * amp * 0.35;
    d += ` L${x.toFixed(1)} ${yy.toFixed(1)}`;
  }
  return `${d} L400 260 Z`;
}

function Frame({ label, children }) {
  return (
    <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" role="img" aria-label={label} width="100%" height="100%">
      {children}
    </svg>
  );
}

function Sky({ uid, stops }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}s`} x1="0" y1="0" x2="0" y2="1">
          {stops.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
        </linearGradient>
      </defs>
      <rect width="400" height="260" fill={`url(#${uid}s)`} />
    </>
  );
}

const SKY = {
  dawn: [[0, '#26456B'], [0.5, '#E8708A'], [1, '#FBC76B']],
  day: [[0, '#6FB9D1'], [1, '#E4F2EE']],
  sunset: [[0, '#2A3B6B'], [0.55, '#E5617E'], [1, '#F6B84E']],
  night: [[0, '#06202B'], [1, '#14485A']],
  gold: [[0, '#3C5C7C'], [0.6, '#F2A45F'], [1, '#FCD58A']],
};

const Sun = ({ cx, cy, r, color = '#FFE7A8', glow = '#FFD36B' }) => (
  <g>
    <circle cx={cx} cy={cy} r={r * 2.4} fill={glow} opacity="0.16" />
    <circle cx={cx} cy={cy} r={r * 1.5} fill={glow} opacity="0.28" />
    <circle cx={cx} cy={cy} r={r} fill={color} />
  </g>
);

const Cloud = ({ x, y, s = 1, o = 0.8 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="#fff" opacity={o}>
    <ellipse cx="0" cy="0" rx="22" ry="6" /><ellipse cx="-10" cy="-5" rx="12" ry="7" /><ellipse cx="8" cy="-6" rx="14" ry="8" />
  </g>
);

const Acacia = ({ x, y, s = 1, c = '#0F3B2A' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-1.5 0 C-1 -14 -3 -22 -9 -30 M-1 -14 C2 -20 6 -26 12 -30" stroke={c} strokeWidth="2.8" fill="none" strokeLinecap="round" />
    <ellipse cx="0" cy="-34" rx="30" ry="7" fill={c} /><ellipse cx="-15" cy="-30" rx="14" ry="5" fill={c} /><ellipse cx="17" cy="-31" rx="15" ry="5.5" fill={c} />
  </g>
);

const Giraffe = ({ x, y, s = 1, flip = false, c = '#8a4a14', spot = '#4a2308' }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} fill={c}>
    <rect x="-10" y="-22" width="3" height="22" /><rect x="-5" y="-22" width="3" height="22" />
    <rect x="6" y="-22" width="3" height="22" /><rect x="11" y="-22" width="3" height="22" />
    <ellipse cx="2" cy="-27" rx="16" ry="8" />
    <path d="M10 -31 L19 -66 L24 -64 L17 -27 Z" />
    <ellipse cx="25" cy="-67" rx="7" ry="3.6" transform="rotate(-18 25 -67)" />
    <path d="M22 -70 L21 -75 M26 -70 L27 -75" stroke={c} strokeWidth="1.6" fill="none" />
    <path d="M-14 -29 Q-20 -26 -19 -16" stroke={c} strokeWidth="1.6" fill="none" />
    <g fill={spot}><circle cx="-4" cy="-27" r="2.6" /><circle cx="3" cy="-30" r="2.2" /><circle cx="8" cy="-25" r="2.4" /><circle cx="14" cy="-44" r="1.8" /><circle cx="17" cy="-56" r="1.6" /></g>
  </g>
);

function Zebra({ x, y, s = 1, flip = false }) {
  const id = useUid();
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <clipPath id={id}><ellipse cx="0" cy="-20" rx="16" ry="8" /></clipPath>
      <g fill="#1b2f38"><rect x="-11" y="-19" width="2.8" height="19" /><rect x="-6" y="-19" width="2.8" height="19" /><rect x="7" y="-19" width="2.8" height="19" /><rect x="12" y="-19" width="2.8" height="19" /></g>
      <ellipse cx="0" cy="-20" rx="16" ry="8" fill="#f3f1ea" />
      <g clipPath={`url(#${id})`} stroke="#1b2f38" strokeWidth="2.2"><path d="M-12 -30 L-8 -10 M-7 -30 L-3 -10 M-2 -30 L2 -10 M3 -30 L7 -10 M8 -30 L12 -10" /></g>
      <path d="M10 -24 L17 -38 L22 -36 L16 -22 Z" fill="#f3f1ea" stroke="#1b2f38" strokeWidth="1.2" />
      <ellipse cx="23" cy="-37" rx="6.5" ry="3.4" transform="rotate(20 23 -37)" fill="#f3f1ea" stroke="#1b2f38" strokeWidth="1" />
      <path d="M12 -27 L19 -39" stroke="#1b2f38" strokeWidth="2.4" />
      <path d="M-15 -23 Q-21 -19 -19 -10" stroke="#1b2f38" strokeWidth="1.6" fill="none" />
    </g>
  );
}

const Flamingo = ({ x, y, s = 1, flip = false }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
    <path d="M-1 -14 L-1 0 M2 -14 L5 -7 L3 0" stroke="#FF9BB0" strokeWidth="1.3" fill="none" strokeLinecap="round" />
    <ellipse cx="0" cy="-19" rx="8" ry="5" fill="#FF7A92" />
    <path d="M-7 -20 L-12 -17 L-5 -16 Z" fill="#E8506C" />
    <path d="M5 -21 C13 -25 11 -33 7 -35" stroke="#FF7A92" strokeWidth="2.3" fill="none" strokeLinecap="round" />
    <circle cx="7" cy="-36" r="2.2" fill="#FF7A92" />
    <path d="M8.6 -36.4 L13 -34.6 L8.8 -34.2 Z" fill="#14262d" />
  </g>
);

function Palm({ x, y, s = 1, lean = 1 }) {
  const fronds = [-75, -40, -5, 30, 65, 105, -110];
  return (
    <g transform={`translate(${x} ${y}) scale(${s * lean} ${s})`}>
      <path d="M0 0 C4 -20 6 -40 12 -58" stroke="#6b4a2b" strokeWidth="4.5" fill="none" strokeLinecap="round" />
      <g transform="translate(12 -58)">
        {fronds.map((a) => <path key={a} transform={`rotate(${a})`} d="M0 0 C14 -16 36 -12 46 6 C32 -3 14 -3 0 0 Z" fill="#1E8A5C" />)}
        <circle cx="-2" cy="2" r="3" fill="#5a3b1d" /><circle cx="3" cy="3" r="3" fill="#5a3b1d" />
      </g>
    </g>
  );
}

const Tent = ({ x, y, s = 1, c = GOLD, glow = true }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {glow && <ellipse cx="0" cy="-8" rx="30" ry="16" fill="#FFD36B" opacity="0.2" />}
    <path d="M-28 0 L0 -36 L28 0 Z" fill={c} />
    <path d="M0 -36 L0 0 L-28 0 Z" fill="rgba(0,0,0,0.14)" />
    <path d="M-9 0 L0 -19 L9 0 Z" fill={glow ? '#FFE7A8' : INK} />
    <path d="M0 -36 L0 -42" stroke={INK} strokeWidth="1.5" />
  </g>
);

const Fire = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="0" cy="-10" rx="22" ry="14" fill="#FF8A3D" opacity="0.22" />
    <path d="M0 0 C-9 -6 -7 -17 0 -26 C2 -15 9 -13 7 -4 C6 -1 2 0 0 0 Z" fill="#FF8A3D" />
    <path d="M0 0 C-4 -4 -3 -10 0 -15 C2 -9 4 -8 3 -3 Z" fill="#FFD36B" />
    <rect x="-12" y="-2" width="24" height="3.5" rx="1.7" fill="#4a2c14" transform="rotate(8)" />
    <rect x="-12" y="-2" width="24" height="3.5" rx="1.7" fill="#5c3a1d" transform="rotate(-8)" />
  </g>
);

const Wheel = ({ cx, cy, r = 7 }) => (<g><circle cx={cx} cy={cy} r={r} fill={INK} /><circle cx={cx} cy={cy} r={r * 0.45} fill="#cfd8d6" /></g>);

const Van = ({ x, y, s = 1, body = '#FFFFFF', stripe = FLAMINGO }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="2" cy="1" rx="58" ry="3.5" fill="#000" opacity="0.18" />
    <rect x="-34" y="-36" width="54" height="9" rx="3" fill="#E7EEEC" />
    <path d="M-48 -3 L-48 -22 Q-48 -27 -43 -27 L22 -27 L37 -16 L48 -14 Q52 -13 52 -9 L52 -3 Z" fill={body} />
    <g fill="#bfe0e8"><rect x="-40" y="-24" width="11" height="9" rx="1.5" /><rect x="-27" y="-24" width="11" height="9" rx="1.5" /><rect x="-14" y="-24" width="11" height="9" rx="1.5" /><rect x="-1" y="-24" width="11" height="9" rx="1.5" /></g>
    <path d="M25 -25 L35 -16 L25 -16 Z" fill="#bfe0e8" />
    <rect x="-48" y="-11" width="100" height="3.2" fill={stripe} />
    <rect x="46" y="-9" width="6" height="3" fill="#FFE7A8" />
    <Wheel cx={-28} cy={-3} /><Wheel cx={32} cy={-3} />
  </g>
);

const Coach = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="0" cy="1" rx="76" ry="3.5" fill="#000" opacity="0.2" />
    <path d="M-70 -3 L-70 -34 Q-70 -39 -65 -39 L52 -39 Q64 -39 68 -24 L70 -10 L70 -3 Z" fill="#fff" />
    <rect x="-70" y="-14" width="140" height="11" fill={INK} opacity="0.1" />
    <rect x="-70" y="-17" width="140" height="3.4" fill={FLAMINGO} />
    <g fill="#bfe0e8">{[-60, -42, -24, -6, 12, 30].map((wx) => <rect key={wx} x={wx} y="-34" width="14" height="13" rx="2" />)}</g>
    <path d="M47 -34 L60 -34 Q64 -34 65 -27 L66 -21 L47 -21 Z" fill="#bfe0e8" />
    <Wheel cx={-44} cy={-3} r={8} /><Wheel cx={-26} cy={-3} r={8} /><Wheel cx={46} cy={-3} r={8} />
  </g>
);

const Jeep = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="0" cy="1" rx="46" ry="3" fill="#000" opacity="0.22" />
    <g fill="#0F2E3A"><circle cx="-14" cy="-33" r="3.6" /><circle cx="-2" cy="-34" r="3.6" /><circle cx="10" cy="-33" r="3.6" /></g>
    <g fill="#F2B33D"><path d="M-18 -36 H-10 L-12 -39 H-16 Z" /><path d="M6 -36 H14 L12 -39 H8 Z" /></g>
    <path d="M-20 -26 V-32 M26 -26 V-32 M-20 -32 H26" stroke={INK} strokeWidth="2" fill="none" />
    <path d="M-40 -3 L-40 -17 Q-40 -21 -36 -21 L24 -21 L30 -26 L36 -26 L38 -14 L42 -12 L42 -3 Z" fill="#F6EBD0" />
    <rect x="-40" y="-12" width="82" height="3" fill="#B5612A" opacity="0.7" />
    <Wheel cx={-23} cy={-3} r={8} /><Wheel cx={26} cy={-3} r={8} />
  </g>
);

const Hiker = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill={INK} stroke={INK}>
    <circle cx="0" cy="-23" r="3.3" stroke="none" />
    <path d="M-3 -19 L3 -19 L4 -7 L-4 -7 Z" stroke="none" />
    <path d="M-2 -7 L-3 0 M2 -7 L4 0" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    <rect x="-7" y="-19" width="4.4" height="10" rx="1.6" fill={FLAMINGO} stroke="none" />
    <path d="M5 -16 L10 -2" strokeWidth="1.2" fill="none" />
  </g>
);

const Cyclist = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="-13" cy="-8" r="8" /><circle cx="13" cy="-8" r="8" />
    <path d="M-13 -8 L-3 -8 L4 -19 L13 -8 M-3 -8 L-5 -19 M-5 -19 L4 -19" />
    <path d="M-5 -19 L2 -31 M2 -31 L9 -21 M-5 -19 L0 -10 L2 -3" stroke={FLAMINGO} strokeWidth="2.6" />
    <circle cx="4" cy="-35" r="3.4" fill={INK} stroke="none" />
  </g>
);

const Dhow = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-34 0 Q-38 -7 -31 -9 L30 -9 Q38 -7 44 -14 L40 0 Z" fill="#5a3b1d" />
    <path d="M0 -9 L0 -56" stroke="#3b2713" strokeWidth="2" />
    <path d="M2 -54 L2 -11 L36 -15 Z" fill="#fff" />
    <path d="M-2 -46 L-2 -11 L-26 -13 Z" fill="#F7E2B9" />
  </g>
);

const Reeds = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke="#1c6b3e" strokeWidth="1.8" fill="none" strokeLinecap="round">
    <path d="M0 0 C0 -14 -2 -24 -5 -32 M4 0 C4 -16 6 -26 10 -34 M8 0 C8 -12 14 -22 20 -26 M-4 0 C-6 -10 -12 -18 -16 -24" />
  </g>
);

const Birds = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke={INK} strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.75">
    <path d="M0 0 Q4 -5 8 0 Q12 -5 16 0" /><path d="M20 8 Q23 4 26 8 Q29 4 32 8" />
  </g>
);

const STARS = [[30, 24], [74, 52], [120, 18], [166, 40], [214, 14], [262, 46], [310, 22], [352, 56], [380, 20], [96, 82], [236, 74], [330, 90], [52, 100], [188, 92]];

/* ------------------------------------------------------------------ destinations */

function Nakuru({ label }) {
  const uid = useUid();
  return (
    <Frame label={label}>
      <Sky uid={uid} stops={SKY.dawn} />
      <Sun cx={290} cy={118} r={20} />
      <Birds x={60} y={50} /><Birds x={300} y={36} s={0.8} />
      <path d={ridge(138, 7, 0.5, 1)} fill="#4a5f86" opacity="0.7" />
      <path d={ridge(152, 6, 0.7, 2)} fill="#2F5E6E" />
      <rect y="168" width="400" height="92" fill="#3A8497" />
      <rect y="168" width="400" height="92" fill="#FF9BB0" opacity="0.18" />
      <g stroke="#fff" strokeWidth="1.3" opacity="0.28"><path d="M20 190 H80 M150 204 H230 M260 186 H340 M60 222 H150 M240 232 H330" /></g>
      {[[60, 188], [76, 192], [92, 187], [110, 194], [150, 200], [168, 196], [186, 203], [204, 198], [250, 190], [270, 187], [290, 193], [312, 189], [330, 196]].map(([fx, fy], i) => <Flamingo key={i} x={fx} y={fy} s={0.62} flip={i % 3 === 0} />)}
      <path d={ridge(236, 6, 0.6, 3)} fill="#6a8a3b" />
      <Acacia x={330} y={246} s={1.5} /><Acacia x={44} y={252} s={1.1} />
    </Frame>
  );
}

function HellsGate({ label }) {
  const uid = useUid();
  return (
    <Frame label={label}>
      <Sky uid={uid} stops={SKY.day} />
      <Sun cx={200} cy={52} r={16} />
      <Cloud x={90} y={44} /><Cloud x={310} y={70} s={0.8} />
      <path d="M0 40 L60 52 L92 100 L74 140 L110 190 L90 260 L0 260 Z" fill="#C8742B" />
      <path d="M400 30 L338 50 L312 98 L330 146 L292 196 L316 260 L400 260 Z" fill="#B5612A" />
      <g stroke="#8E4420" strokeWidth="2.2" opacity="0.6"><path d="M0 70 L74 84 M0 100 L84 112 M0 130 L82 142 M400 64 L328 80 M400 100 L324 112 M400 140 L318 152" /></g>
      <path d="M92 100 L120 120 L108 190 L128 260 L90 260 L110 190 L74 140 Z" fill="#8E4420" opacity="0.35" />
      <path d={ridge(214, 5, 0.6, 0)} fill="#D9A15B" />
      <path d="M150 260 C170 232 220 232 232 214 C244 198 200 190 214 178" stroke="#EBCB8B" strokeWidth="14" fill="none" strokeLinecap="round" />
      <Giraffe x={262} y={238} s={1.0} flip />
      <Acacia x={96} y={250} s={1.15} c="#335c2a" />
      <Acacia x={350} y={252} s={0.8} c="#335c2a" />
      <Birds x={230} y={86} s={0.9} />
    </Frame>
  );
}

function Menengai({ label }) {
  const uid = useUid();
  return (
    <Frame label={label}>
      <Sky uid={uid} stops={SKY.dawn} />
      <Sun cx={200} cy={132} r={26} />
      <path d={ridge(138, 6, 0.4, 0.5)} fill="#5a4a74" opacity="0.8" />
      <path d={ridge(158, 9, 0.35, 2)} fill="#3b4f6e" />
      <ellipse cx="200" cy="205" rx="260" ry="46" fill="#244057" />
      <ellipse cx="200" cy="214" rx="200" ry="30" fill="#1b3449" />
      <ellipse cx="200" cy="196" rx="150" ry="14" fill="#fff" opacity="0.18" />
      <ellipse cx="150" cy="214" rx="110" ry="8" fill="#fff" opacity="0.16" />
      <path d={ridge(232, 5, 0.6, 1)} fill="#142a3a" />
      <Birds x={80} y={60} s={0.9} />
    </Frame>
  );
}

function Naivasha({ label }) {
  const uid = useUid();
  return (
    <Frame label={label}>
      <Sky uid={uid} stops={SKY.gold} />
      <Sun cx={110} cy={120} r={18} />
      <path d={ridge(136, 10, 0.4, 2)} fill="#5f6f8e" opacity="0.75" />
      <path d={ridge(152, 7, 0.55, 0)} fill="#35644f" />
      <rect y="164" width="400" height="96" fill="#2F7C86" />
      <rect y="164" width="400" height="96" fill="#F2A45F" opacity="0.22" />
      <path d="M60 176 H150 M200 188 H300 M90 206 H190 M260 214 H360" stroke="#FFE7A8" strokeWidth="1.6" opacity="0.5" />
      <g transform="translate(250 204)"><path d="M-26 0 Q-20 8 0 8 Q22 8 28 0 Z" fill="#5a3b1d" /><circle cx="-4" cy="-8" r="3.4" fill={INK} /><path d="M-8 -6 L0 -6 L2 0 L-9 0 Z" fill={INK} /><path d="M10 -26 L6 4" stroke="#3b2713" strokeWidth="1.6" /></g>
      <Reeds x={30} y={248} s={1.4} /><Reeds x={62} y={252} s={1.1} /><Reeds x={360} y={250} s={1.5} /><Reeds x={332} y={254} s={1.1} />
      <Birds x={170} y={70} />
    </Frame>
  );
}

function Mara({ label }) {
  const uid = useUid();
  return (
    <Frame label={label}>
      <Sky uid={uid} stops={SKY.sunset} />
      <Sun cx={300} cy={146} r={22} />
      <Cloud x={70} y={60} o={0.35} /><Cloud x={200} y={42} s={1.2} o={0.28} />
      <path d={ridge(170, 4, 0.5, 1)} fill="#8a5a3a" opacity="0.65" />
      <path d={ridge(188, 5, 0.4, 3)} fill="#6a4a2a" />
      <path d={ridge(214, 6, 0.5, 0)} fill="#3b3a1d" />
      <Acacia x={90} y={192} s={0.9} c="#241a10" /><Acacia x={250} y={186} s={0.7} c="#241a10" /><Acacia x={346} y={196} s={1.1} c="#241a10" />
      <Zebra x={150} y={236} s={0.95} /><Zebra x={196} y={242} s={1.1} flip /><Zebra x={240} y={234} s={0.85} />
      <Giraffe x={44} y={244} s={0.9} c="#5a3010" spot="#2a1405" />
      <Birds x={310} y={70} />
    </Frame>
  );
}

function Kenya({ label }) {
  const uid = useUid();
  return (
    <Frame label={label}>
      <Sky uid={uid} stops={SKY.dawn} />
      <Sun cx={70} cy={96} r={16} />
      <path d="M40 200 L130 120 L158 140 L206 54 L236 94 L262 70 L330 150 L400 190 L400 260 L0 260 Z" fill="#556b8c" />
      <path d="M206 54 L190 96 L206 88 L214 106 L226 84 L236 94 Z" fill="#fff" />
      <path d="M262 70 L252 94 L264 88 L272 100 Z" fill="#fff" opacity="0.9" />
      <path d="M130 120 L120 138 L132 132 L140 142 Z" fill="#fff" opacity="0.85" />
      <path d="M0 200 L90 170 L170 196 L250 164 L330 192 L400 176 L400 260 L0 260 Z" fill="#2c5a4a" />
      <g fill="#123d2f">{[20, 54, 90, 130, 176, 220, 264, 306, 350, 384].map((tx, i) => <path key={tx} d={`M${tx} ${232 + (i % 3) * 6} l9 -${34 + (i % 4) * 6} l9 ${34 + (i % 4) * 6} Z`} />)}</g>
      <path d="M0 252 L400 244 L400 260 L0 260 Z" fill="#0c2a21" />
    </Frame>
  );
}

function Diani({ label }) {
  const uid = useUid();
  return (
    <Frame label={label}>
      <Sky uid={uid} stops={SKY.day} />
      <Sun cx={310} cy={60} r={20} />
      <Cloud x={90} y={50} /><Cloud x={220} y={86} s={0.7} />
      <rect y="120" width="400" height="80" fill="#2FA6B8" />
      <rect y="120" width="400" height="30" fill="#7FD0DA" opacity="0.5" />
      <path d="M30 140 H110 M180 156 H280 M120 176 H210 M290 148 H370" stroke="#fff" strokeWidth="1.6" opacity="0.55" />
      <g transform="translate(250 128)"><path d="M-14 0 L14 0 L10 6 L-10 6 Z" fill="#fff" /><path d="M0 -2 L0 -34 L16 -4 Z" fill="#fff" /><path d="M-2 -2 L-2 -26 L-14 -4 Z" fill="#FFE7A8" /></g>
      <path d="M0 196 Q100 176 200 190 T400 184 L400 260 L0 260 Z" fill="#F3DDA8" />
      <path d="M0 214 Q120 200 240 212 T400 206 L400 260 L0 260 Z" fill="#EBCB8B" />
      <Palm x={70} y={226} s={1.5} lean={1} /><Palm x={116} y={232} s={1.1} lean={-1} /><Palm x={350} y={230} s={1.4} lean={-1} />
    </Frame>
  );
}

function Lamu({ label }) {
  const uid = useUid();
  return (
    <Frame label={label}>
      <Sky uid={uid} stops={SKY.sunset} />
      <Sun cx={200} cy={150} r={24} />
      <g fill="#2a2147" opacity="0.9"><rect x="14" y="150" width="30" height="40" /><rect x="48" y="138" width="24" height="52" /><path d="M48 138 Q60 122 72 138 Z" /><rect x="76" y="156" width="34" height="34" /><rect x="320" y="146" width="28" height="44" /><rect x="352" y="156" width="36" height="34" /><path d="M320 146 Q334 128 348 146 Z" /></g>
      <rect y="188" width="400" height="72" fill="#3b3d7a" />
      <rect y="188" width="400" height="72" fill="#F6B84E" opacity="0.2" />
      <g stroke="#FFD58A" strokeWidth="1.8" opacity="0.6"><path d="M170 196 H230 M150 206 H250 M120 220 H280 M90 236 H310" /></g>
      <Dhow x={150} y={214} s={1.3} />
      <Birds x={300} y={60} />
    </Frame>
  );
}

function Generic({ label }) {
  const uid = useUid();
  return (
    <Frame label={label}>
      <Sky uid={uid} stops={SKY.dawn} />
      <Sun cx={280} cy={110} r={20} />
      <path d={ridge(150, 10, 0.45, 1)} fill="#3b4f6e" opacity="0.8" />
      <path d={ridge(186, 9, 0.5, 2)} fill="#2F5E6E" />
      <path d={ridge(222, 7, 0.6, 0)} fill="#1E8A5C" />
      <path d="M30 252 C90 220 130 240 190 214 S300 190 362 170" stroke={FLAMINGO} strokeWidth="5" fill="none" strokeLinecap="round" strokeDasharray="1 11" />
      <Acacia x={80} y={238} s={1} />
    </Frame>
  );
}

/* ------------------------------------------------------------------ vehicles */

function VanScene({ label }) {
  const uid = useUid();
  return (
    <Frame label={label}>
      <Sky uid={uid} stops={SKY.day} />
      <Sun cx={320} cy={64} r={18} />
      <Cloud x={80} y={52} /><Cloud x={210} y={84} s={0.7} />
      <path d={ridge(150, 8, 0.45, 1)} fill="#7aa3a0" opacity="0.7" />
      <path d={ridge(176, 6, 0.55, 2)} fill="#3d8a62" />
      <rect y="206" width="400" height="54" fill="#4a5560" />
      <path d="M0 232 H400" stroke="#F2B33D" strokeWidth="3" strokeDasharray="22 16" />
      <Acacia x={52} y={196} s={0.9} c="#1b4a30" /><Acacia x={346} y={194} s={0.8} c="#1b4a30" />
      <Van x={206} y={224} s={1.55} />
    </Frame>
  );
}

function CoachScene({ label }) {
  const uid = useUid();
  return (
    <Frame label={label}>
      <Sky uid={uid} stops={SKY.gold} />
      <Sun cx={80} cy={96} r={18} />
      <path d={ridge(150, 9, 0.4, 0)} fill="#6a7fa0" opacity="0.7" />
      <path d={ridge(178, 7, 0.5, 2)} fill="#2F5E6E" />
      <rect y="208" width="400" height="52" fill="#46515c" />
      <path d="M0 234 H400" stroke="#fff" strokeWidth="3" strokeDasharray="22 16" opacity="0.8" />
      <g fill="#14262d"><rect x="22" y="150" width="3" height="58" /><rect x="14" y="150" width="19" height="14" rx="2" fill="#1E8A5C" /></g>
      <Coach x={216} y={226} s={1.3} />
    </Frame>
  );
}

/* ------------------------------------------------------------------ stays */

function Bed({ x, y, blanket = INK }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="0" y="-34" width="112" height="46" rx="5" fill="#7A5236" />
      <rect x="6" y="0" width="100" height="36" rx="6" fill="#fff" />
      <rect x="6" y="14" width="100" height="22" rx="5" fill={blanket} />
      <rect x="12" y="2" width="34" height="14" rx="6" fill="#EAF2F1" />
      <rect x="4" y="34" width="6" height="14" fill="#5a3b1d" /><rect x="102" y="34" width="6" height="14" fill="#5a3b1d" />
    </g>
  );
}

function Room({ label }) {
  const uid = useUid();
  return (
    <Frame label={label}>
      <rect width="400" height="260" fill="#DCE9E6" />
      <rect y="196" width="400" height="64" fill="#C99B6B" />
      <path d="M0 196 H400" stroke="#a97d4f" strokeWidth="3" />
      <g stroke="#b88a58" strokeWidth="1.5" opacity="0.6"><path d="M0 214 H400 M0 232 H400 M0 250 H400" /></g>
      <Sky uid={uid} stops={SKY.dawn} />
      <rect x="150" y="34" width="100" height="108" fill="#DCE9E6" />
      <g>
        <clipPath id={`${uid}w`}><rect x="156" y="40" width="88" height="96" /></clipPath>
        <g clipPath={`url(#${uid}w)`}><rect x="150" y="34" width="100" height="108" fill={`url(#${uid}s)`} /><circle cx="210" cy="104" r="14" fill="#FFE7A8" /><path d="M150 112 Q180 96 200 108 T250 104 V142 H150 Z" fill="#2F5E6E" /></g>
        <rect x="150" y="34" width="100" height="108" fill="none" stroke="#f4f7f6" strokeWidth="7" />
        <path d="M200 34 V142 M150 88 H250" stroke="#f4f7f6" strokeWidth="4" />
      </g>
      <path d="M140 28 Q150 90 138 150 L124 150 L124 28 Z" fill={FLAMINGO} /><path d="M260 28 Q250 90 262 150 L276 150 L276 28 Z" fill={FLAMINGO} />
      <rect x="120" y="24" width="160" height="6" rx="3" fill="#5a3b1d" />
      <Bed x={22} y={150} blanket={INK} /><Bed x={266} y={150} blanket="#2B6A7A" />
      <rect x="170" y="158" width="60" height="38" rx="3" fill="#7A5236" />
      <g><ellipse cx="200" cy="134" rx="36" ry="26" fill="#FFD36B" opacity="0.22" /><path d="M188 150 L192 126 H208 L212 150 Z" fill="#F7E2B9" /><rect x="198" y="150" width="4" height="8" fill="#3b2713" /></g>
      <ellipse cx="200" cy="232" rx="70" ry="12" fill={FLAMINGO} opacity="0.35" />
    </Frame>
  );
}

function Bunk({ x, blankets }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="0" y="70" width="6" height="150" fill="#5a3b1d" /><rect x="104" y="70" width="6" height="150" fill="#5a3b1d" />
      <rect x="6" y="150" width="98" height="8" fill="#7A5236" /><rect x="6" y="100" width="98" height="8" fill="#7A5236" />
      <rect x="10" y="130" width="90" height="22" rx="5" fill="#fff" /><rect x="10" y="140" width="90" height="12" rx="4" fill={blankets[0]} />
      <rect x="10" y="80" width="90" height="22" rx="5" fill="#fff" /><rect x="10" y="90" width="90" height="12" rx="4" fill={blankets[1]} />
      <rect x="14" y="132" width="26" height="9" rx="4" fill="#EAF2F1" /><rect x="14" y="82" width="26" height="9" rx="4" fill="#EAF2F1" />
      <path d="M96 100 V150 M96 110 H104 M96 124 H104 M96 138 H104" stroke="#3b2713" strokeWidth="2" opacity="0.7" />
    </g>
  );
}

function Dorm({ label }) {
  return (
    <Frame label={label}>
      <rect width="400" height="260" fill="#D7E5E2" />
      <rect y="206" width="400" height="54" fill="#B9946A" />
      <rect x="170" y="40" width="60" height="64" fill="#8fc6d6" stroke="#f4f7f6" strokeWidth="6" /><path d="M200 40 V104 M170 72 H230" stroke="#f4f7f6" strokeWidth="3" />
      <circle cx="212" cy="88" r="6" fill="#FFE7A8" />
      <Bunk x={30} blankets={[FLAMINGO, GOLD]} /><Bunk x={260} blankets={['#2B6A7A', FLAMINGO]} />
      <g transform="translate(180 206)"><rect x="-4" y="-22" width="48" height="22" rx="3" fill="#7A5236" /><rect x="0" y="-30" width="14" height="8" rx="2" fill="#fff" /><rect x="18" y="-28" width="20" height="6" rx="2" fill={GOLD} /></g>
    </Frame>
  );
}

function Camp({ label }) {
  const uid = useUid();
  return (
    <Frame label={label}>
      <Sky uid={uid} stops={SKY.night} />
      {STARS.map(([sx, sy], i) => <circle key={i} cx={sx} cy={sy} r={i % 3 === 0 ? 1.7 : 1.1} fill="#fff" opacity={0.5 + (i % 4) * 0.12} />)}
      <circle cx="318" cy="52" r="30" fill="#FFE7A8" opacity="0.12" /><circle cx="318" cy="52" r="16" fill="#FFF3CC" />
      <path d={ridge(150, 9, 0.5, 1)} fill="#0b2b3a" />
      <rect y="170" width="400" height="90" fill="#0f3a4b" />
      <g stroke="#FFF3CC" strokeWidth="2" opacity="0.4" strokeLinecap="round"><path d="M300 182 H336 M308 192 H328 M296 202 H340" /></g>
      <path d={ridge(226, 5, 0.6, 2)} fill="#07202a" />
      <Tent x={92} y={234} s={1.5} c={GOLD} /><Tent x={306} y={236} s={1.3} c={FLAMINGO} />
      <Fire x={200} y={244} s={1.5} />
      <g fill="#0b2b3a"><circle cx="160" cy="236" r="4" /><path d="M155 242 Q160 232 165 242 Z" /><circle cx="240" cy="238" r="4" /><path d="M235 244 Q240 234 245 244 Z" /></g>
    </Frame>
  );
}

/* ------------------------------------------------------------------ activities */

function Safari({ label }) {
  const uid = useUid();
  return (
    <Frame label={label}>
      <Sky uid={uid} stops={SKY.sunset} />
      <Sun cx={310} cy={140} r={24} />
      <path d={ridge(176, 5, 0.5, 1)} fill="#8a5a3a" opacity="0.7" />
      <path d={ridge(200, 6, 0.4, 3)} fill="#5b4220" />
      <Acacia x={64} y={196} s={0.9} c="#241a10" /><Acacia x={330} y={202} s={1} c="#241a10" />
      <Giraffe x={236} y={218} s={1.15} c="#6e3a10" spot="#331706" /><Giraffe x={286} y={224} s={0.8} flip c="#6e3a10" spot="#331706" />
      <path d={ridge(230, 5, 0.6, 0)} fill="#3b3a1d" />
      <Jeep x={118} y={246} s={1.5} />
      <Birds x={160} y={70} />
    </Frame>
  );
}

function Hike({ label }) {
  const uid = useUid();
  return (
    <Frame label={label}>
      <Sky uid={uid} stops={SKY.dawn} />
      <Sun cx={252} cy={118} r={24} />
      <path d={ridge(130, 6, 0.4, 0.5)} fill="#5a4a74" opacity="0.8" />
      <path d={ridge(158, 10, 0.35, 2)} fill="#3b4f6e" />
      <ellipse cx="200" cy="170" rx="210" ry="26" fill="#fff" opacity="0.2" />
      <path d="M0 260 L0 196 Q60 168 120 184 T240 176 T400 168 L400 260 Z" fill="#244057" />
      <path d="M40 230 Q120 200 200 206 T380 190" stroke="#EBCB8B" strokeWidth="4" fill="none" strokeDasharray="2 6" strokeLinecap="round" />
      <path d="M0 260 L0 232 Q110 214 220 226 T400 214 L400 260 Z" fill="#142a3a" />
      <Hiker x={104} y={222} s={1.9} /><Hiker x={136} y={216} s={1.7} /><Hiker x={166} y={211} s={1.8} />
      <Birds x={70} y={60} />
    </Frame>
  );
}

function Bike({ label }) {
  const uid = useUid();
  return (
    <Frame label={label}>
      <Sky uid={uid} stops={SKY.day} />
      <Sun cx={200} cy={48} r={15} />
      <path d="M0 0 L120 0 L96 60 L124 112 L90 170 L130 260 L0 260 Z" fill="#C8742B" />
      <path d="M400 0 L290 0 L316 52 L286 112 L322 168 L280 260 L400 260 Z" fill="#B5612A" />
      <g stroke="#8E4420" strokeWidth="2.4" opacity="0.55"><path d="M0 40 H108 M0 80 H112 M0 124 H104 M0 164 H96 M400 36 H300 M400 78 H298 M400 122 H300 M400 166 H292" /></g>
      <path d="M0 234 Q120 214 200 226 T400 218 L400 260 L0 260 Z" fill="#D9A15B" />
      <path d="M130 260 C150 240 220 244 238 226 C250 212 210 204 226 192" stroke="#EBCB8B" strokeWidth="18" fill="none" strokeLinecap="round" />
      <g fill="#fff" opacity="0.5"><ellipse cx="146" cy="236" rx="12" ry="4" /><ellipse cx="128" cy="240" rx="9" ry="3" /></g>
      <Acacia x={330} y={246} s={1} c="#335c2a" />
      <Cyclist x={190} y={238} s={1.55} />
    </Frame>
  );
}

/* ------------------------------------------------------------------ public API */

export const SCENES = {
  nakuru: Nakuru, hellsgate: HellsGate, menengai: Menengai, naivasha: Naivasha, mara: Mara, kenya: Kenya, diani: Diani, lamu: Lamu, generic: Generic,
  van: VanScene, coach: CoachScene, room: Room, dorm: Dorm, camp: Camp, safari: Safari, hike: Hike, bike: Bike,
};

export const SCENE_LABEL = {
  nakuru: 'a lake with flamingos at sunrise', hellsgate: 'a red rock gorge with a giraffe', menengai: 'a volcanic crater at sunrise', naivasha: 'a lake at sunset with a fishing boat',
  mara: 'savanna with zebra and giraffe at sunset', kenya: 'snow-capped mountain peaks above a forest', diani: 'a palm-lined beach', lamu: 'a dhow sailing at sunset',
  generic: 'hills with a winding trail', van: 'a safari van on the road', coach: 'a long-distance coach', room: 'a twin bedroom with a window view', dorm: 'a dormitory with bunk beds',
  camp: 'tents and a campfire by a lake at night', safari: 'a game drive jeep near giraffes', hike: 'hikers on a crater rim at sunrise', bike: 'a cyclist in a rocky gorge',
};

const has = (text, ...words) => words.some((w) => text.includes(w));
const word = (text, ...words) => new RegExp(`\\b(${words.join('|')})\\b`).test(text);

/** Pick the destination scene that matches a place name. */
export function sceneForDestination(name = '') {
  const t = name.toLowerCase();
  if (has(t, 'nakuru')) return 'nakuru';
  if (has(t, 'hell')) return 'hellsgate';
  if (has(t, 'menengai')) return 'menengai';
  if (has(t, 'naivasha')) return 'naivasha';
  if (has(t, 'mara')) return 'mara';
  if (has(t, 'kenya')) return 'kenya';
  if (has(t, 'diani', 'beach', 'mombasa', 'watamu', 'malindi')) return 'diani';
  if (has(t, 'lamu')) return 'lamu';
  return 'generic';
}

/** Pick the scene that best matches a vendor listing by its name, then its type. */
export function sceneForListing({ type, name = '' }) {
  const t = name.toLowerCase();
  if (type === 'stay') {
    if (has(t, 'camp', 'tent', 'glamp')) return 'camp';
    if (has(t, 'dorm', 'bunk', 'hostel', 'shared')) return 'dorm';
    return 'room';
  }
  if (type === 'transport') return word(t, 'coach', 'bus', 'train', 'sgr') ? 'coach' : 'van';
  if (type === 'activity') {
    if (has(t, 'bike', 'cycl', 'gorge')) return 'bike';
    if (has(t, 'hike', 'walk', 'crater', 'climb', 'trek')) return 'hike';
    return 'safari';
  }
  return 'generic';
}

export function Scene({ kind = 'generic', label }) {
  const Comp = SCENES[kind] || SCENES.generic;
  return <Comp label={label || `Illustration of ${SCENE_LABEL[kind] || SCENE_LABEL.generic}`} />;
}
