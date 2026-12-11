import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../../components/common/AlertBanner';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { SearchFilterBar } from '../../components/common/SearchFilterBar';
import { TicketTable } from '../../components/tickets/TicketTable';
import { useDebounce } from '../../hooks/useDebounce';
import { useSystemSettings } from '../../hooks/useSystemSettings';
import { useToast } from '../../hooks/useToast';
import { ticketService } from '../../services/ticketService';
import { userService } from '../../services/userService';
import {
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
  TICKET_SORT_OPTIONS,
  TICKET_STATUS,
} from '../../utils/constants';

const EXTRA_STATUS_FILTERS = [
  ...STATUS_OPTIONS,
  { value: 'ASSIGNED,IN_PROGRESS', label: 'Active (Assigned & In Progress)' },
  { value: 'RESOLVED,CLOSED', label: 'Completed (Resolved & Closed)' },
];

export function AllTicketsPage() {
  const { showToast } = useToast();
  const { categories } = useSystemSettings();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = searchParams.get('status') || '';
  const initialTrash = searchParams.get('onlyDeleted') === 'true';

  const [tickets, setTickets] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [priority, setPriority] = useState('');
  const [category, setCategory] = useState('');
  const [tag, setTag] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [sortOption, setSortOption] = useState(TICKET_SORT_OPTIONS[0].value);
  const [viewMode, setViewMode] = useState(initialTrash ? 'deleted' : 'active');
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkAction, setBulkAction] = useState('assign');
  const [bulkValue, setBulkValue] = useState('');
  const [runningBulk, setRunningBulk] = useState(false);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);

  const requestCounter = useRef(0);
  const debouncedSearch = useDebounce(search, 300);
  const debouncedTag = useDebounce(tag, 300);

  useEffect(() => {
    userService
      .getEmployees()
      .then((res) => setEmployees((res.employees || res || []).filter((e) => e.isActive !== false)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const paramStatus = searchParams.get('status') || '';
    const paramTrash = searchParams.get('onlyDeleted') === 'true' ? 'deleted' : 'active';
    if (paramStatus !== status) {
      setStatus(paramStatus);
      setPage(1);
    }
    if (paramTrash !== viewMode) {
      setViewMode(paramTrash);
      setPage(1);
    }
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchTickets = useCallback(async () => {
    const requestId = ++requestCounter.current;
    setLoading(true);
    setError('');
    const [sortBy, sortOrder] = sortOption.split(':');
    try {
      const res = await ticketService.getTickets({
        search: debouncedSearch,
        status,
        priority,
        category,
        tag: debouncedTag,
        dateFrom,
        dateTo,
        overdue: overdueOnly ? 'true' : undefined,
        sortBy,
        sortOrder,
        onlyDeleted: viewMode === 'deleted' ? 'true' : undefined,
        page,
        limit: 10,
      });
      if (requestId !== requestCounter.current) return;
      setTickets(res.tickets || []);
      setPagination(res.pagination || null);
      setSelectedIds([]);
    } catch (err) {
      if (requestId !== requestCounter.current) return;
      setError(err.message);
    } finally {
      if (requestId === requestCounter.current) {
        setLoading(false);
      }
    }
  }, [
    debouncedSearch,
    status,
    priority,
    category,
    debouncedTag,
    dateFrom,
    dateTo,
    overdueOnly,
    sortOption,
    viewMode,
    page,
  ]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const syncParams = (nextStatus, nextViewMode) => {
    const next = {};
    if (nextStatus) next.status = nextStatus;
    if (nextViewMode === 'deleted') next.onlyDeleted = 'true';
    setSearchParams(next);
  };

  const handleReset = () => {
    setSearch('');
    setStatus('');
    setPriority('');
    setCategory('');
    setTag('');
    setDateFrom('');
    setDateTo('');
    setOverdueOnly(false);
    setSortOption(TICKET_SORT_OPTIONS[0].value);
    setViewMode('active');
    setPage(1);
    setSearchParams({});
  };

  const handleRestore = async (ticket) => {
    try {
      await ticketService.restoreTicket(ticket._id);
      showToast(`${ticket.ticketNumber} restored from trash.`, 'success');
      window.dispatchEvent(new Event('stms:tickets-updated'));
      await fetchTickets();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleAll = (rowIds, checked) => {
    setSelectedIds(checked ? rowIds : []);
  };

  const executeBulkAction = async () => {
    if (!selectedIds.length) return;
    setRunningBulk(true);
    setError('');
    try {
      const res = await ticketService.bulkAction({
        ticketIds: selectedIds,
        action: bulkAction,
        value: bulkAction === 'softDelete' ? undefined : bulkValue,
      });
      const skipNote = res.skippedCount ? ` (${res.skippedCount} skipped)` : '';
      showToast(`Updated ${res.updatedCount} ticket(s)${skipNote}.`, 'success');
      window.dispatchEvent(new Event('stms:tickets-updated'));
      setSelectedIds([]);
      setBulkDeleteConfirm(false);
      await fetchTickets();
    } catch (err) {
      setError(err.message);
      setBulkDeleteConfirm(false);
    } finally {
      setRunningBulk(false);
    }
  };

  const handleBulkSubmit = (e) => {
    e.preventDefault();
    if (bulkAction === 'softDelete') {
      setBulkDeleteConfirm(true);
      return;
    }
    executeBulkAction();
  };

  const hasFilters = Boolean(
    search ||
      status ||
      priority ||
      category ||
      tag ||
      dateFrom ||
      dateTo ||
      overdueOnly ||
      sortOption !== TICKET_SORT_OPTIONS[0].value ||
      viewMode !== 'active'
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {viewMode === 'deleted' ? 'Deleted Tickets (Trash)' : 'All Support Tickets'}
          </h1>
          <p className="page-subtitle">
            {viewMode === 'deleted'
              ? 'Soft-deleted tickets preserve full audit history and can be restored anytime.'
              : 'Filter by date, tags, overdue SLA, sort queues, and run bulk actions.'}
          </p>
        </div>
        <Link to="/admin/assign" className="btn btn-primary">
          Go to Assignment Queue
        </Link>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search ticket #, subject, tags..."
        hasActiveFilters={hasFilters}
        onReset={handleReset}
        tagValue={tag}
        onTagChange={(val) => {
          setTag(val);
          setPage(1);
        }}
        dateFrom={dateFrom}
        onDateFromChange={(val) => {
          setDateFrom(val);
          setPage(1);
        }}
        dateTo={dateTo}
        onDateToChange={(val) => {
          setDateTo(val);
          setPage(1);
        }}
        sortValue={sortOption}
        onSortChange={(val) => {
          setSortOption(val);
          setPage(1);
        }}
        sortOptions={TICKET_SORT_OPTIONS}
        overdueOnly={overdueOnly}
        onOverdueChange={(val) => {
          setOverdueOnly(val);
          setPage(1);
        }}
        filters={[
          {
            name: 'viewMode',
            label: 'Tickets',
            value: viewMode,
            options: [
              { value: 'active', label: 'Active Tickets' },
              { value: 'deleted', label: 'Deleted (Trash)' },
            ],
            onChange: (val) => {
              setViewMode(val);
              setPage(1);
              syncParams(status, val);
            },
          },
          {
            name: 'status',
            label: 'Statuses',
            value: status,
            options: EXTRA_STATUS_FILTERS,
            onChange: (val) => {
              setStatus(val);
              setPage(1);
              syncParams(val, viewMode);
            },
          },
          {
            name: 'priority',
            label: 'Priorities',
            value: priority,
            options: PRIORITY_OPTIONS,
            onChange: (val) => {
              setPriority(val);
              setPage(1);
            },
          },
          {
            name: 'category',
            label: 'Categories',
            value: category,
            options: categories,
            onChange: (val) => {
              setCategory(val);
              setPage(1);
            },
          },
        ]}
      />

      {viewMode === 'active' && selectedIds.length > 0 ? (
        <div
          className="card"
          style={{
            marginBottom: '1rem',
            borderColor: 'var(--color-primary)',
            background: 'var(--color-primary-soft)',
          }}
        >
          <div className="card-body">
            <form
              onSubmit={handleBulkSubmit}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <strong>{selectedIds.length} ticket(s) selected</strong>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <select
                  className="form-control"
                  value={bulkAction}
                  onChange={(e) => {
                    setBulkAction(e.target.value);
                    setBulkValue('');
                  }}
                  disabled={runningBulk}
                  style={{ width: '175px' }}
                >
                  <option value="assign">Assign Employee</option>
                  <option value="priority">Change Priority</option>
                  <option value="status">Change Status</option>
                  <option value="addTags">Add Tags</option>
                  <option value="softDelete">Move to Trash</option>
                </select>

                {bulkAction === 'assign' ? (
                  <select
                    className="form-control"
                    value={bulkValue}
                    onChange={(e) => setBulkValue(e.target.value)}
                    disabled={runningBulk}
                    style={{ width: '210px' }}
                  >
                    <option value="">Select employee...</option>
                    {employees.map((emp) => (
                      <option key={emp._id} value={emp._id}>
                        {emp.name} ({emp.activeTickets ?? 0} active)
                      </option>
                    ))}
                  </select>
                ) : null}

                {bulkAction === 'priority' ? (
                  <select
                    className="form-control"
                    value={bulkValue}
                    onChange={(e) => setBulkValue(e.target.value)}
                    disabled={runningBulk}
                    style={{ width: '160px' }}
                  >
                    <option value="">Select priority...</option>
                    {PRIORITY_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                ) : null}

                {bulkAction === 'status' ? (
                  <select
                    className="form-control"
                    value={bulkValue}
                    onChange={(e) => setBulkValue(e.target.value)}
                    disabled={runningBulk}
                    style={{ width: '170px' }}
                  >
                    <option value="">Select status...</option>
                    <option value={TICKET_STATUS.OPEN}>Open</option>
                    <option value={TICKET_STATUS.ASSIGNED}>Assigned</option>
                    <option value={TICKET_STATUS.IN_PROGRESS}>In Progress</option>
                  </select>
                ) : null}

                {bulkAction === 'addTags' ? (
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. urgent-fix, q4"
                    value={bulkValue}
                    onChange={(e) => setBulkValue(e.target.value)}
                    disabled={runningBulk}
                    style={{ width: '190px' }}
                  />
                ) : null}

                <button
                  type="submit"
                  className={`btn btn-sm ${bulkAction === 'softDelete' ? 'btn-danger' : 'btn-primary'}`}
                  disabled={runningBulk || (bulkAction !== 'softDelete' && !bulkValue)}
                >
                  {runningBulk ? 'Applying...' : 'Apply Bulk Action'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSelectedIds([])}
                  disabled={runningBulk}
                >
                  Clear
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <TicketTable
        tickets={tickets}
        loading={loading}
        baseDetailPath="/admin/tickets"
        showCustomer
        showAssignee
        pagination={pagination}
        onPageChange={setPage}
        selectable={viewMode === 'active'}
        selectedIds={selectedIds}
        onToggleRow={handleToggleRow}
        onToggleAll={handleToggleAll}
        emptyTitle={viewMode === 'deleted' ? 'Trash is empty' : 'No tickets found'}
        emptyDescription={
          viewMode === 'deleted'
            ? 'Soft-deleted tickets will appear here with full preserved history.'
            : 'No tickets match your current filters.'
        }
        renderActions={(ticket) =>
          ticket.isDeleted ? (
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <Link to={`/admin/tickets/${ticket._id}`} className="btn btn-secondary btn-sm">
                Inspect
              </Link>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => handleRestore(ticket)}
              >
                Restore
              </button>
            </div>
          ) : (
            <Link to={`/admin/tickets/${ticket._id}`} className="btn btn-secondary btn-sm">
              Manage
            </Link>
          )
        }
      />

      <ConfirmDialog
        isOpen={bulkDeleteConfirm}
        title="Bulk Move Tickets to Trash"
        message={`Move ${selectedIds.length} selected ticket(s) to Trash? Comments, resolutions, and audit trails remain preserved.`}
        confirmLabel="Move to Trash"
        confirmVariant="danger"
        isSubmitting={runningBulk}
        onConfirm={executeBulkAction}
        onCancel={() => setBulkDeleteConfirm(false)}
      />
    </div>
  );
}
