import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { PHOTOS } from '../data/photos';

/** Full-size photo viewer. Photos are shown at their real size and never stretched. */
export default function Lightbox({ ids, index, onClose, onChange }) {
  const photo = PHOTOS[ids[index]];
  const box = useRef(null);
  const go = (d) => onChange((index + d + ids.length) % ids.length);
  useEffect(() => {
    const previous = document.activeElement;
    const key = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    document.addEventListener('keydown', key);
    const overflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    if (box.current) box.current.focus();
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = overflow; if (previous && previous.focus) previous.focus(); };
  }); // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Photo viewer" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="lb-inner" tabIndex={-1} ref={box}>
        <button className="lb-btn lb-close" onClick={onClose} aria-label="Close"><X size={24} /></button>
        <figure>
          <img src={photo.src} alt={photo.alt} />
          <figcaption>
            <span>{photo.alt}</span>
            <small>{photo.source}. <a href="/credits">Photo credits</a></small>
          </figcaption>
        </figure>
        {ids.length > 1 && (
          <>
            <button className="lb-btn lb-prev" onClick={() => go(-1)} aria-label="Previous photo"><ChevronLeft size={28} /></button>
            <button className="lb-btn lb-next" onClick={() => go(1)} aria-label="Next photo"><ChevronRight size={28} /></button>
            <span className="lb-count" aria-live="polite">{index + 1} of {ids.length}</span>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
