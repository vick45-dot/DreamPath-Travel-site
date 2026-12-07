import { TYPE_LABEL } from './icons';
import { ListingPicture } from './Photo';
import { Reveal, useTilt } from './interact';
import { kes } from '../format';

/** One marketplace listing: photo, details, price and (for travellers) an "Add to trip" button. */
export default function ListingCard({ l, i = 0, canAdd = false, onAdd, extra }) {
  const tilt = useTilt(4);
  return (
    <Reveal delay={(i % 3) * 70} className="reveal-fill">
      <article className="listing tilt" {...tilt}>
        <div className="pic cover-pic"><ListingPicture listing={l} small /></div>
        <div className="body">
          <div className="row between"><span className="chip">{TYPE_LABEL[l.type]}</span><span className="xs muted">{extra || l.town}</span></div>
          <h3>{l.name}</h3>
          <p className="small muted">{l.description}</p>
          <p className="xs muted">by {l.business_name}</p>
          <div className="foot">
            <span className="price">{kes(l.price)}<span className="xs muted" style={{ fontFamily: 'var(--font-body)', fontWeight: 500 }}> {l.price_basis === 'per_person' ? 'per person' : 'for the group'}</span></span>
            {canAdd && <button className="btn btn-ink btn-sm" onClick={() => onAdd(l)}>Add to trip</button>}
          </div>
        </div>
      </article>
    </Reveal>
  );
}
