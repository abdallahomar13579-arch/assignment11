export default function BookList({ books, busyId, onToggleRead, onRate, onEdit, onDelete }) {
  return (
    <ul className="plain">
      {books.map((b) => {
        const busy = busyId === b.id;
        return (
          <li key={b.id}>
            <strong>{b.title}</strong> by {b.author?.name ?? 'unknown'} ({b.year}, {b.genre})
            {b.tags.map((t) => <span key={t} className="tag">{t}</span>)}
            <div className="row">
              <label className="row">
                <input type="checkbox" checked={b.read} disabled={busy} onChange={() => onToggleRead(b)} /> Read
              </label>
              <label className="row">Rating
                <select value={b.rating ?? ''} disabled={busy || !b.read}
                  onChange={(e) => onRate(b, e.target.value === '' ? null : Number(e.target.value))}>
                  <option value="">—</option>
                  {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
              <button onClick={() => onEdit(b)} disabled={busy}>Edit</button>
              <button onClick={() => onDelete(b)} disabled={busy}>Delete</button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
