const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];

export default function Filters({ filters, authors, onChange }) {
  return (
    <section className="filters" aria-label="Filters">
      <input type="search" placeholder="Search title…" value={filters.q} onChange={(e) => onChange({ q: e.target.value })} />
      <select value={filters.genre} onChange={(e) => onChange({ genre: e.target.value })} aria-label="Genre">
        <option value="">All genres</option>
        {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
      </select>
      <select value={filters.read} onChange={(e) => onChange({ read: e.target.value })} aria-label="Read status">
        <option value="">Read and unread</option>
        <option value="true">Read</option>
        <option value="false">Unread</option>
      </select>
      <select value={filters.author} onChange={(e) => onChange({ author: e.target.value })} aria-label="Author">
        <option value="">All authors</option>
        {authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      <input placeholder="Tag" value={filters.tag} onChange={(e) => onChange({ tag: e.target.value })} aria-label="Tag" />
      <select value={filters.sort} onChange={(e) => onChange({ sort: e.target.value })} aria-label="Sort by">
        <option value="createdAt">Date added</option>
        <option value="title">Title</option>
        <option value="year">Year</option>
        <option value="rating">Rating</option>
      </select>
      <select value={filters.order} onChange={(e) => onChange({ order: e.target.value })} aria-label="Order">
        <option value="asc">Ascending</option>
        <option value="desc">Descending</option>
      </select>
    </section>
  );
}
