import Sheet from './Sheet';

export default function ConfirmSheet({ title, message, confirmLabel, danger = false, busy = false, onConfirm, onClose }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="stack" style={{ '--gap': '20px' }}>
        <p>{message}</p>
        <div className="row wrap" style={{ '--gap': '10px', justifyContent: 'flex-end' }}>
          <button className="btn btn-line" onClick={onClose}>Keep it</button>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-ink'}`} disabled={busy} onClick={onConfirm}>{busy ? 'Working' : confirmLabel}</button>
        </div>
      </div>
    </Sheet>
  );
}
