export default function StatsPanel({ stats }) {
  if (!stats) return <section>Loading statistics…</section>;
  return (
    <section aria-label="Statistics">
      <h2>My statistics</h2>
      <p>
        {stats.total} books · {stats.read} read · {stats.unread} unread · average rating{' '}
        {stats.averageRating ?? 'n/a'}
      </p>
      <p>
        {Object.entries(stats.byGenre).map(([genre, n]) => <span key={genre} className="tag">{genre}: {n}</span>)}
      </p>
    </section>
  );
}
