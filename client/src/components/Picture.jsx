import { Scene } from './scenes';
import { EXAMPLE_PHOTOS } from './photos';

/**
 * One picture, always honest about what it is:
 *  - `photo`: a real destination photograph (see photos.js). No label.
 *  - `image`: a photo uploaded by the vendor of that listing. No label.
 *  - an example photo for the category, labelled "Example photo".
 *  - otherwise a drawing, labelled "Illustration".
 */
export function Picture({ photo, image, kind, alt, tag = true, eager = false, small = false }) {
  const load = eager ? 'eager' : 'lazy';
  if (photo) return <img className="pic-img" src={small && photo.thumb ? photo.thumb : photo.src} alt={photo.alt} loading={load} decoding="async" style={{ objectPosition: photo.pos }} />;
  if (image) return <img className="pic-img" src={image} alt={alt || 'Photo'} loading={load} decoding="async" />;
  const example = EXAMPLE_PHOTOS[kind];
  if (example) {
    return (
      <>
        <img className="pic-img" src={example.src} alt={example.alt} loading={load} decoding="async" />
        {tag && <span className="pic-tag">Example photo</span>}
      </>
    );
  }
  return (
    <>
      <Scene kind={kind} label={alt ? `Illustration: ${alt}` : undefined} />
      {tag && <span className="pic-tag">Illustration</span>}
    </>
  );
}
