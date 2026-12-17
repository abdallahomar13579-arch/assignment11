import { useState } from 'react';
import ErrorMessage from './ErrorMessage.jsx';

const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];

const toForm = (b) => ({
  title: b?.title ?? '',
  author: b?.author?.id ?? '',
  year: b?.year ?? '',
  genre: b?.genre ?? 'other',
  read: b?.read ?? false,
  rating: b?.rating ?? '',
  tags: (b?.tags ?? []).join(', '),
});

const toBody = (f) => ({
  title: f.title,
  author: f.author,
  year: f.year === '' ? undefined : Number(f.year),
  genre: f.genre,
  read: f.read,
  rating: f.read && f.rating !== '' ? Number(f.rating) : null,
  tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean),
});

export default function BookForm({ initial, authors, onSubmit, onCancel, submitLabel }) {
  const [form, setForm] = useState(() => toForm(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit(toBody(form));
      if (!initial) setForm(toForm(null));
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="grid" onSubmit={handleSubmit}>
      <label>Title <input value={form.title} onChange={(e) => set('title', e.target.value)} /></label>
      <label>Author
        <select value={form.author} onChange={(e) => set('author', e.target.value)}>
          <option value="">— choose an author —</option>
          {authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </label>
      <label>Year <input type="number" value={form.year} onChange={(e) => set('year', e.target.value)} /></label>
      <label>Genre
        <select value={form.genre} onChange={(e) => set('genre', e.target.value)}>
          {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </label>
      <label className="row"><input type="checkbox" checked={form.read} onChange={(e) => set('read', e.target.checked)} /> Read</label>
      <label>Rating
        <select value={form.rating} disabled={!form.read} onChange={(e) => set('rating', e.target.value)}>
          <option value="">No rating</option>
          {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <label>Tags (comma separated) <input value={form.tags} onChange={(e) => set('tags', e.target.value)} /></label>
      <ErrorMessage error={error} />
      <div className="row">
        <button type="submit" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        {onCancel && <button type="button" onClick={onCancel} disabled={busy}>Cancel</button>}
      </div>
    </form>
  );
}
