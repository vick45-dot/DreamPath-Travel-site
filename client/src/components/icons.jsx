import { BedDouble, Bus, Mountain, MapPin } from 'lucide-react';

export const TYPE_LABEL = { stay: 'Stay', transport: 'Transport', activity: 'Activity', other: 'Other' };

export function TypeIcon({ type, size = 20 }) {
  const P = { stay: BedDouble, transport: Bus, activity: Mountain }[type] || MapPin;
  return <P size={size} aria-hidden="true" />;
}
