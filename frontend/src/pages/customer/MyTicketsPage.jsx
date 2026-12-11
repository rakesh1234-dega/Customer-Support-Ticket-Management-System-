import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../../components/common/AlertBanner';
import { PlusIcon } from '../../components/common/Icons';
import { SearchFilterBar } from '../../components/common/SearchFilterBar';
import { TicketTable } from '../../components/tickets/TicketTable';
import { useDebounce } from '../../hooks/useDebounce';
import { ticketService } from '../../services/ticketService';
import {
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
  TICKET_SORT_OPTIONS,
  TICKET_STATUS,
} from '../../utils/constants';

const CUSTOMER_STATUS_OPTIONS = [
  ...STATUS_OPTIONS,
  { value: 'ASSIGNED,IN_PROGRESS', label: 'Active (Assigned & In Progress)' },
];

export function MyTicketsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = searchParams.get('status') || '';

  const [tickets, setTickets] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [priority, setPriority] = useState('');
  const [tag, setTag] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOption, setSortOption] = useState(TICKET_SORT_OPTIONS[0].value);
  const [page, setPage] = useState(1);

  const requestCounter = useRef(0);
  const debouncedSearch = useDebounce(search, 300);
  const debouncedTag = useDebounce(tag, 300);

  useEffect(() => {
    const paramStatus = searchParams.get('status') || '';
    if (paramStatus !== status) {
      setStatus(paramStatus);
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
        tag: debouncedTag,
        dateFrom,
        dateTo,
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
  }, [debouncedSearch, status, priority, debouncedTag, dateFrom, dateTo, sortOption, page]);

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
    setSortOption(TICKET_SORT_OPTIONS[0].value);
    setPage(1);
    setSearchParams({});
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Support Tickets</h1>
          <p className="page-subtitle">Search, filter by date or tag, sort, and monitor your complaints.</p>
        </div>
        <Link to="/customer/tickets/new" className="btn btn-primary">
          <PlusIcon size={16} />
          Raise a Ticket
        </Link>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search ticket #, subject, or tag..."
        hasActiveFilters={Boolean(
          search ||
            status ||
            priority ||
            tag ||
            dateFrom ||
            dateTo ||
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
        filters={[
          {
            name: 'status',
            label: 'Statuses',
            value: status,
            options: CUSTOMER_STATUS_OPTIONS,
            onChange: (val) => {
              setStatus(val);
              setPage(1);
              setSearchParams(val ? { status: val } : {});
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
        baseDetailPath="/customer/tickets"
        pagination={pagination}
        onPageChange={setPage}
        emptyTitle="No matching tickets"
        emptyDescription="Create a new support ticket or clear your active search filters."
        renderActions={(ticket) => (
          <Link to={`/customer/tickets/${ticket._id}`} className="btn btn-secondary btn-sm">
            {ticket.status === TICKET_STATUS.RESOLVED ? 'Confirm & Close' : 'View'}
          </Link>
        )}
      />
    </div>
  );
}
