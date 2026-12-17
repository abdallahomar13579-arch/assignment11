import { useEffect, useState } from 'react';
import { useAuth } from '../AuthContext.jsx';
import { createBook, deleteBook, getStats, listBooks, patchBook, replaceBook } from '../api/books.js';
import { listAuthors } from '../api/authors.js';
import AuthorsPanel from '../components/AuthorsPanel.jsx';
import BookForm from '../components/BookForm.jsx';
import BookList from '../components/BookList.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import Filters from '../components/Filters.jsx';
import Pager from '../components/Pager.jsx';
import StatsPanel from '../components/StatsPanel.jsx';

const DEFAULT_FILTERS = { q: '', genre: '', read: '', author: '', tag: '', sort: 'createdAt', order: 'desc', page: 1, limit: 10 };

export default function BooksPage() {
  const { user, logout } = useAuth();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [books, setBooks] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState(null);
  const [authors, setAuthors] = useState([]);
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [authorsRefresh, setAuthorsRefresh] = useState(0);
  const reload = () => setRefresh((n) => n + 1);

  // Book list: a new request on every filter / page / refresh change; stale ones are aborted.
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    listBooks(filters, controller.signal)
      .then(({ books: list, total: count }) => { setBooks(list); setTotal(count); setLoading(false); })
      .catch((err) => { if (err.name === 'AbortError') return; setError(err); setLoading(false); });
    return () => controller.abort();
  }, [filters, refresh]);

  useEffect(() => {
    const controller = new AbortController();
    getStats(controller.signal)
      .then(setStats)
      .catch((err) => { if (err.name !== 'AbortError') setActionError(err); });
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    const controller = new AbortController();
    listAuthors(controller.signal)
      .then(setAuthors)
      .catch((err) => { if (err.name !== 'AbortError') setActionError(err); });
    return () => controller.abort();
  }, [authorsRefresh]);

  const changeFilters = (patch) => setFilters((f) => ({ ...f, ...patch, page: 1 }));

  async function act(id, fn) {
    setBusyId(id);
    setActionError(null);
    try {
      await fn();
      reload();
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyId(null);
    }
  }

  const toggleRead = (b) => act(b.id, () => patchBook(b.id, b.read ? { read: false, rating: null } : { read: true }));
  const rate = (b, rating) => act(b.id, () => patchBook(b.id, { rating }));
  const remove = (b) => {
    if (!window.confirm(`Delete "${b.title}"?`)) return;
    act(b.id, async () => {
      await deleteBook(b.id);
      // Deleting the last book of a page: go back one page instead of showing an empty one.
      if (books.length === 1 && filters.page > 1) setFilters((f) => ({ ...f, page: f.page - 1 }));
    });
  };

  const addBook = async (data) => { await createBook(data); reload(); };
  const saveEdit = async (data) => { await replaceBook(editing.id, data); setEditing(null); reload(); };
  const authorsChanged = () => { setAuthorsRefresh((n) => n + 1); reload(); };

  return (
    <>
      <header className="top">
        <h1>Reading List</h1>
        <div className="row">
          <span>{user.email} ({user.role})</span>
          <button onClick={() => logout()}>Log out</button>
        </div>
      </header>

      <StatsPanel stats={stats} />
      <ErrorMessage error={actionError} />

      <section>
        <h2>{editing ? `Edit “${editing.title}”` : 'Add a book'}</h2>
        {editing ? (
          <BookForm key={editing.id} initial={editing} authors={authors} onSubmit={saveEdit}
            onCancel={() => setEditing(null)} submitLabel="Save changes" />
        ) : (
          <BookForm authors={authors} onSubmit={addBook} submitLabel="Add book" />
        )}
      </section>

      <AuthorsPanel authors={authors} isAdmin={user.role === 'admin'} onChanged={authorsChanged} />

      <Filters filters={filters} authors={authors} onChange={changeFilters} />

      <section>
        <h2>My books</h2>
        {loading && <p>Loading…</p>}
        <ErrorMessage error={error} />
        {!loading && !error && books.length === 0 && <p>No books found.</p>}
        {!error && books.length > 0 && (
          <BookList books={books} busyId={busyId} onToggleRead={toggleRead} onRate={rate}
            onEdit={setEditing} onDelete={remove} />
        )}
        <Pager page={filters.page} total={total} limit={filters.limit} disabled={loading}
          onPage={(page) => setFilters((f) => ({ ...f, page }))} />
      </section>
    </>
  );
}
