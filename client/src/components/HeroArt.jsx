import { PHOTOS } from '../data/photos';
import { PLACES, placeKeyFor } from '../data/places';

/** A real photo of the destination behind a hero card. Nothing is drawn when we have no photo of the place. */
export default function HeroArt({ destination }) {
  const key = placeKeyFor(destination);
  const photo = key && PHOTOS[PLACES[key].header];
  if (!photo) return null;
  return (
    <div className="hero-art photo" aria-hidden="true">
      <img src={photo.src} alt="" loading="eager" decoding="async" style={{ objectPosition: photo.pos }} />
    </div>
  );
}
