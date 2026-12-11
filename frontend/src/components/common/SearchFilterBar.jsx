import { SearchIcon } from './Icons';

export function SearchFilterBar({
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Search...',
  filters = [],
  onReset,
  hasActiveFilters = false,
  tagValue,
  onTagChange,
  dateFrom,
  onDateFromChange,
  dateTo,
  onDateToChange,
  sortValue,
  onSortChange,
  sortOptions = [],
  overdueOnly = false,
  onOverdueChange,
}) {
  return (
    <div className="filter-bar">
      <div className="filter-search">
        <SearchIcon size={16} className="filter-search-icon" />
        <input
          type="search"
          className="form-control"
          placeholder={searchPlaceholder}
          value={searchValue}
          onChange={(e) => onSearchChange?.(e.target.value)}
        />
      </div>

      {filters.map((filter) => (
        <div key={filter.name} className="filter-select">
          <select
            className="form-control"
            aria-label={filter.label}
            value={filter.value}
            onChange={(e) => filter.onChange(e.target.value)}
          >
            <option value="">{filter.placeholder || `All ${filter.label}`}</option>
            {filter.options.map((opt) => {
              const optionValue = typeof opt === 'string' ? opt : opt.value;
              const optionLabel = typeof opt === 'string' ? opt : opt.label;
              return (
                <option key={optionValue} value={optionValue}>
                  {optionLabel}
                </option>
              );
            })}
          </select>
        </div>
      ))}

      {onTagChange ? (
        <div style={{ minWidth: '130px' }}>
          <input
            type="text"
            className="form-control"
            aria-label="Filter by tag"
            placeholder="Tag (e.g. billing)"
            value={tagValue || ''}
            onChange={(e) => onTagChange(e.target.value)}
          />
        </div>
      ) : null}

      {onDateFromChange ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <input
            type="date"
            className="form-control"
            aria-label="Created from date"
            title="From date"
            value={dateFrom || ''}
            onChange={(e) => onDateFromChange(e.target.value)}
          />
          <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>to</span>
          <input
            type="date"
            className="form-control"
            aria-label="Created to date"
            title="To date"
            value={dateTo || ''}
            onChange={(e) => onDateToChange?.(e.target.value)}
          />
        </div>
      ) : null}

      {onSortChange && sortOptions.length > 0 ? (
        <div className="filter-select">
          <select
            className="form-control"
            aria-label="Sort tickets"
            value={sortValue || sortOptions[0].value}
            onChange={(e) => onSortChange(e.target.value)}
          >
            {sortOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {onOverdueChange ? (
        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            fontSize: '0.84rem',
            fontWeight: 600,
            color: overdueOnly ? '#b91c1c' : 'var(--color-text-secondary)',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          <input
            type="checkbox"
            checked={Boolean(overdueOnly)}
            onChange={(e) => onOverdueChange(e.target.checked)}
          />
          <span>Overdue Only</span>
        </label>
      ) : null}

      {hasActiveFilters && onReset ? (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>
          Clear filters
        </button>
      ) : null}
    </div>
  );
}
