export function Pagination({ page = 1, totalPages = 1, totalItems = 0, onPageChange }) {
  if (totalPages <= 1 && totalItems <= 10) return null;

  return (
    <div className="pagination">
      <span>
        Page <strong>{page}</strong> of <strong>{Math.max(totalPages, 1)}</strong> ({totalItems} total)
      </span>
      <div className="pagination-controls">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
