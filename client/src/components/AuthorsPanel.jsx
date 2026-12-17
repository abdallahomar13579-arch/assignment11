import { useState } from 'react';
import { createAuthor, deleteAuthor, updateAuthor } from '../api/authors.js';
import ErrorMessage from './ErrorMessage.jsx';

export default function AuthorsPanel({ authors, isAdmin, onChanged }) {
  const [name, setName] = useState('');
  const [born, setBorn] = useState('');
  const [editId, setEditId] = useState(null);
  const [editName, setEditName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function run(fn) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onChanged();
    } catch (err) {
      setError(err); // includes the server's 403 / 409 message
    } finally {
      setBusy(false);
    }
  }

  const add = (e) => {
    e.preventDefault();
    run(async () => {
      await createAuthor({ name, born: born === '' ? undefined : Number(born) });
      setName('');
      setBorn('');
    });
  };

  return (
    <section>
      <h2>Authors</h2>
      <form className="row" onSubmit={add}>
        <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Author name" />
        <input type="number" placeholder="Born" value={born} onChange={(e) => setBorn(e.target.value)} aria-label="Year born" />
        <button type="submit" disabled={busy}>Add author</button>
      </form>
      <ErrorMessage error={error} />
      <ul className="plain">
        {authors.map((a) => (
          <li key={a.id} className="row">
            {editId === a.id ? (
              <>
                <input value={editName} onChange={(e) => setEditName(e.target.value)} aria-label="New name" />
                <button disabled={busy} onClick={() => run(async () => { await updateAuthor(a.id, { name: editName }); setEditId(null); })}>Save</button>
                <button disabled={busy} onClick={() => setEditId(null)}>Cancel</button>
              </>
            ) : (
              <>
                <span>{a.name}{a.born ? ` (b. ${a.born})` : ''}</span>
                {isAdmin && (
                  <>
                    <button disabled={busy} onClick={() => { setEditId(a.id); setEditName(a.name); }}>Edit</button>
                    <button disabled={busy} onClick={() => window.confirm(`Delete ${a.name}?`) && run(() => deleteAuthor(a.id))}>Delete</button>
                  </>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
