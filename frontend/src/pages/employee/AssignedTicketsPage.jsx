import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/common/AlertBanner';
import { SearchFilterBar } from '../../components/common/SearchFilterBar';
import { TicketTable } from '../../components/tickets/TicketTable';
import { useDebounce } from '../../hooks/useDebounce';
import { ticketService } from '../../services/ticketService';
import {
  PRIORITY_OPTIONS,
  STATUS_META,
  TICKET_SORT_OPTIONS,
  TICKET_STATUS,
} from '../../utils/constants';

const EMPLOYEE_STATUS_OPTIONS = [
  TICKET_STATUS.ASSIGNED,
  TICKET_STATUS.IN_PROGRESS,
  TICKET_STATUS.RESOLVED,
  TICKET_STATUS.CLOSED,
].map((value) => ({ value, label: STATUS_META[value].label }));

export function AssignedTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [tag, setTag] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [sortOption, setSortOption] = useState(TICKET_SORT_OPTIONS[0].value);
  const [page, setPage] = useState(1);

  const requestCounter = useRef(0);
  const debouncedSearch = useDebounce(search, 300);
  const debouncedTag = useDebounce(tag, 300);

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
        tag: debouncedTag,
        dateFrom,
        dateTo,
        overdue: overdueOnly ? 'true' : undefined,
        sortBy,
        sortOrder,
        page,
        limit: 10,
      });
      if (requestId !== requestCounter.current) return;
      setTickets(res.tickets || []);
      setPagination(res.pagination || null);
    } catch (err) {
      if (requestId !== requestCounter.current) return;
      setError(err.message);
    } finally {
      if (requestId === requestCounter.current) {
        setLoading(false);
      }
    }
  }, [debouncedSearch, status, priority, debouncedTag, dateFrom, dateTo, overdueOnly, sortOption, page]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const handleReset = () => {
    setSearch('');
    setStatus('');
    setPriority('');
    setTag('');
    setDateFrom('');
    setDateTo('');
    setOverdueOnly(false);
    setSortOption(TICKET_SORT_OPTIONS[0].value);
    setPage(1);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Assigned & Watched Tickets</h1>
          <p className="page-subtitle">
            Filter by priority, date range, tags, overdue SLA, and sort your active queue.
          </p>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search assigned ticket #, subject, tag..."
        hasActiveFilters={Boolean(
          search ||
            status ||
            priority ||
            tag ||
            dateFrom ||
            dateTo ||
            overdueOnly ||
            sortOption !== TICKET_SORT_OPTIONS[0].value
        )}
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
            name: 'status',
            label: 'Statuses',
            value: status,
            options: EMPLOYEE_STATUS_OPTIONS,
            onChange: (val) => {
              setStatus(val);
              setPage(1);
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
        ]}
      />

      <TicketTable
        tickets={tickets}
        loading={loading}
        baseDetailPath="/employee/tickets"
        showCustomer
        showAssignee={false}
        pagination={pagination}
        onPageChange={setPage}
        emptyTitle="No assigned tickets found"
        emptyDescription="You currently have no tickets matching the selected filters."
        renderActions={(ticket) => (
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <Link to={`/employee/tickets/${ticket._id}`} className="btn btn-secondary btn-sm">
              Open
            </Link>
            {(ticket.status === TICKET_STATUS.ASSIGNED ||
              ticket.status === TICKET_STATUS.IN_PROGRESS) && (
              <Link
                to={`/employee/tickets/${ticket._id}/resolve`}
                className="btn btn-primary btn-sm"
              >
                Resolve
              </Link>
            )}
          </div>
        )}
      />
    </div>
  );
}
