import { EmptyState } from './EmptyState';
import { LoadingSpinner } from './LoadingSpinner';
import { Pagination } from './Pagination';

export function DataTable({
  columns,
  data = [],
  loading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'Items matching your criteria will appear here.',
  emptyAction = null,
  pagination = null,
  onPageChange,
  rowKey = (item) => item._id || item.id,
  selectable = false,
  selectedIds = [],
  onToggleRow,
  onToggleAll,
}) {
  if (loading) {
    return (
      <div className="card">
        <LoadingSpinner label="Loading records..." />
      </div>
    );
  }

  if (!data.length) {
    return (
      <div className="card">
        <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
      </div>
    );
  }

  const rowIds = data.map((item) => rowKey(item));
  const selectedSet = new Set(selectedIds);
  const allSelected = rowIds.length > 0 && rowIds.every((id) => selectedSet.has(id));

  return (
    <div className="card">
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              {selectable ? (
                <th style={{ width: '40px' }}>
                  <input
                    type="checkbox"
                    aria-label="Select all visible rows"
                    checked={allSelected}
                    onChange={(e) => onToggleAll?.(rowIds, e.target.checked)}
                  />
                </th>
              ) : null}
              {columns.map((col) => (
                <th key={col.key}>{col.header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row) => {
              const id = rowKey(row);
              return (
                <tr key={id}>
                  {selectable ? (
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Select row ${id}`}
                        checked={selectedSet.has(id)}
                        onChange={() => onToggleRow?.(id)}
                      />
                    </td>
                  ) : null}
                  {columns.map((col) => (
                    <td key={col.key}>{col.render ? col.render(row) : row[col.key]}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pagination ? (
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          onPageChange={onPageChange}
        />
      ) : null}
    </div>
  );
}
