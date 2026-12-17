export default function Pager({ page, total, limit, disabled, onPage }) {
  const lastPage = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="row">
      <button onClick={() => onPage(page - 1)} disabled={disabled || page <= 1}>Previous</button>
      <span>Page {page} of {lastPage} ({total} books)</span>
      <button onClick={() => onPage(page + 1)} disabled={disabled || page >= lastPage}>Next</button>
    </div>
  );
}
