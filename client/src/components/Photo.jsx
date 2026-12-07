import { Camera } from 'lucide-react';
import { PHOTOS } from '../data/photos';
import { PLACES, placeKeyFor, exampleIdForListing } from '../data/places';

/** A real photo from the manifest, cropped to its focal point. `small` uses the lighter copy for cards. */
export function Img({ photo, small = false, eager = false, alt }) {
  return (
    <img className="pic-img" src={small && photo.thumb ? photo.thumb : photo.src} alt={alt ?? photo.alt}
      loading={eager ? 'eager' : 'lazy'} decoding="async" draggable="false" style={{ objectPosition: photo.pos }} />
  );
}

/** Shown when there is no photo. A plain tile, never a drawing. */
export function NoPhoto({ label = 'No photo yet' }) {
  return (
    <div className="nophoto" role="img" aria-label={label}>
      <Camera size={22} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

/**
 * The picture for a vendor listing or an itinerary item: the vendor's own photo if there is one, otherwise a real
 * example photo of that kind of place, vehicle or activity (labelled), otherwise a plain "No photo yet" tile.
 */
export function ListingPicture({ listing, small = false, tag = true }) {
  if (listing.image_path) {
    return <img className="pic-img" src={listing.image_path} alt={listing.name} loading="lazy" decoding="async" draggable="false" />;
  }
  const id = exampleIdForListing(listing);
  if (id) {
    return (
      <>
        <Img photo={PHOTOS[id]} small={small} />
        {tag && <span className="pic-tag">Example photo</span>}
      </>
    );
  }
  return <NoPhoto />;
}

/** The header photo for a destination, or a plain tile when we have no photo of that place. */
export function PlacePicture({ destination, placeKey, small = false, eager = false, label }) {
  const key = placeKey || placeKeyFor(destination);
  const photo = key && PHOTOS[PLACES[key].header];
  return photo ? <Img photo={photo} small={small} eager={eager} /> : <NoPhoto label={label || 'No photo for this place yet'} />;
}
