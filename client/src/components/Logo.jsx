import { Link } from 'react-router-dom';

export function LogoMark({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#0F2E3A" />
      <path d="M12 48c10 0 8-18 18-18s7 14 14 14" fill="none" stroke="#FF5C7A" strokeWidth="6" strokeLinecap="round" />
      <circle cx="46" cy="18" r="6" fill="#F2B33D" />
    </svg>
  );
}

export default function Brand({ to = '/' }) {
  return (
    <Link className="brand" to={to} aria-label="DreamPath home">
      <LogoMark />
      <span>DreamPath</span>
    </Link>
  );
}
