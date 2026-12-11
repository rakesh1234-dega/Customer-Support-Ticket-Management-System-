import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/common/AlertBanner';
import {
  BoardIcon,
  ListIcon,
  PlusIcon,
  SearchIcon,
} from '../../components/common/Icons';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { SlaBadge } from '../../components/tickets/SlaBadge';
import { TicketTable } from '../../components/tickets/TicketTable';
import { useAuth } from '../../hooks/useAuth';
import { useSystemSettings } from '../../hooks/useSystemSettings';
import { dashboardService } from '../../services/dashboardService';
import { ticketService } from '../../services/ticketService';
import { PRIORITY_META, STATUS_META, TICKET_STATUS } from '../../utils/constants';
import { formatDate, getInitials } from '../../utils/formatters';

const QUICK_TOPICS = [
  {
    category: 'Technical Support',
    desc: 'App errors, bugs, or API failures',
  },
  {
    category: 'Account Issues',
    desc: 'Login, password reset, or 2FA',
  },
  {
    category: 'Billing',
    desc: 'Invoices, refunds, or payments',
  },
  {
    category: 'Product Issues',
    desc: 'Damaged items or missing orders',
  },
  {
    category: 'General Enquiry',
    desc: 'Plans, policies, or feedback',
  },
];

function getPriorityDotColor(priority) {
  if (priority === 'URGENT') return '#ef4444';
  if (priority === 'HIGH') return '#f97316';
  if (priority === 'MEDIUM') return '#2563eb';
  return '#6b7280';
}

function CustomerTicketCard({ ticket }) {
  const priorityLabel = PRIORITY_META[ticket.priority]?.label || ticket.priority;
  const statusMeta = STATUS_META[ticket.status] || { label: ticket.status };

  return (
    <div className="kanban-card">
      <div className="kanban-card-top">
        <span className="kanban-card-id-group">
          <span
            className="status-dot"
            style={{ background: getPriorityDotColor(ticket.priority) }}
          />
          <span>Ticket ID:</span>
          <Link to={`/customer/tickets/${ticket._id}`} className="kanban-card-id-link">
            {ticket.ticketNumber}
          </Link>
        </span>
        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
          <SlaBadge ticket={ticket} />
          <span className={`badge ${statusMeta.badgeClass || 'badge-neutral'}`}>
            {statusMeta.label}
          </span>
        </div>
      </div>

      <div className="kanban-card-body">
        <Link to={`/customer/tickets/${ticket._id}`} className="kanban-card-subject">
          {ticket.subject}
        </Link>
      </div>

      <div className="kanban-card-footer">
        <div className="kanban-meta-cols">
          <div>
            <div className="kanban-meta-label">Category</div>
            <div className="kanban-meta-value">
              <span className="status-dot blue" />
              <span>{ticket.category}</span>
            </div>
          </div>
          <div>
            <div className="kanban-meta-label">Priority</div>
            <div className="kanban-meta-value">{priorityLabel}</div>
          </div>
        </div>

        <span
          className={`kanban-avatar ${ticket.assignedTo ? '' : 'unassigned'}`}
          title={
            ticket.assignedTo
              ? `Handled by ${ticket.assignedTo.name}`
              : `Submitted ${formatDate(ticket.createdAt)}`
          }
        >
          {ticket.assignedTo ? getInitials(ticket.assignedTo.name) : '?'}
        </span>
      </div>
    </div>
  );
}

export function CustomerDashboardPage() {
  const { user } = useAuth();
  const { categories } = useSystemSettings();
  const [dashboard, setDashboard] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [viewMode, setViewMode] = useState('board');
  const [searchQuery, setSearchQuery] = useState('');

  const loadCustomerView = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dashRes, ticketsRes] = await Promise.all([
        dashboardService.getCustomerDashboard(),
        ticketService.getTickets({ limit: 25 }),
      ]);
      setDashboard(dashRes);
      setTickets(ticketsRes.tickets || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomerView();
  }, [loadCustomerView]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tickets;
    return tickets.filter(
      (t) =>
        t.ticketNumber?.toLowerCase().includes(q) ||
        t.subject?.toLowerCase().includes(q) ||
        t.category?.toLowerCase().includes(q)
    );
  }, [tickets, searchQuery]);

  const groupedBoard = useMemo(() => {
    const active = filteredTickets.filter(
      (t) =>
        t.status === TICKET_STATUS.OPEN ||
        t.status === TICKET_STATUS.ASSIGNED ||
        t.status === TICKET_STATUS.IN_PROGRESS
    );
    const needsConfirmation = filteredTickets.filter(
      (t) => t.status === TICKET_STATUS.RESOLVED
    );
    const closed = filteredTickets.filter((t) => t.status === TICKET_STATUS.CLOSED);
    return { active, needsConfirmation, closed };
  }, [filteredTickets]);

  if (loading) return <LoadingSpinner label="Loading your support overview..." />;

  const stats = dashboard?.stats || {};
  const inProgressCount = (stats.assigned || 0) + (stats.inProgress || 0);

  return (
    <div>
      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {(stats.resolved || 0) > 0 ? (
        <div className="alert alert-success">
          <span>
            You have <strong>{stats.resolved}</strong> resolved ticket
            {stats.resolved > 1 ? 's' : ''} ready for your review and closure.
          </span>
          <Link
            to="/customer/tickets?status=RESOLVED"
            style={{ fontWeight: 600, color: 'inherit', whiteSpace: 'nowrap' }}
          >
            Review & Confirm →
          </Link>
        </div>
      ) : null}

      {/* Classic 5-Column Segmented Metric Strip */}
      <div className="classic-stats-strip">
        <div className="classic-stat-cell">
          <div>
            <div className="classic-stat-title">Total Submitted</div>
            <div className="classic-stat-sub">your requests</div>
          </div>
          <div className="classic-stat-bottom">
            <span className="classic-stat-value">{stats.total || 0}</span>
          </div>
        </div>

        <div className="classic-stat-cell">
          <div>
            <div className="classic-stat-title">Open & Queued</div>
            <div className="classic-stat-sub">awaiting agent</div>
          </div>
          <div className="classic-stat-bottom">
            <span className="classic-stat-value">{stats.open || 0}</span>
          </div>
        </div>

        <div className="classic-stat-cell">
          <div>
            <div className="classic-stat-title">In Progress</div>
            <div className="classic-stat-sub">being investigated</div>
          </div>
          <div className="classic-stat-bottom">
            <span className="classic-stat-value">{inProgressCount}</span>
            {inProgressCount > 0 ? (
              <span className="metric-pill warning">active</span>
            ) : null}
          </div>
        </div>

        <div className="classic-stat-cell">
          <div>
            <div className="classic-stat-title">Needs Confirmation</div>
            <div className="classic-stat-sub">solution provided</div>
          </div>
          <div className="classic-stat-bottom">
            <span className="classic-stat-value">{stats.resolved || 0}</span>
            {(stats.resolved || 0) > 0 ? (
              <span className="metric-pill positive">action needed</span>
            ) : null}
          </div>
        </div>

        <div className="classic-stat-cell">
          <div>
            <div className="classic-stat-title">Closed Tickets</div>
            <div className="classic-stat-sub">confirmed & solved</div>
          </div>
          <div className="classic-stat-bottom">
            <span className="classic-stat-value">{stats.closed || 0}</span>
          </div>
        </div>
      </div>

      {/* Easy Guided Raise-a-Ticket Launcher */}
      <div className="topic-launcher-card">
        <div className="topic-launcher-header">
          <div>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700 }}>
              Hi {user?.name?.split(' ')[0] || 'there'}, what can we help you with?
            </h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--color-text-secondary)', marginTop: '0.15rem' }}>
              Pick a topic below to pre-fill your support ticket in one click.
            </p>
          </div>
          <Link to="/customer/tickets/new" className="btn btn-primary">
            <PlusIcon size={16} />
            Raise a Ticket
          </Link>
        </div>

        <div className="topic-grid">
          {categories.map((cat) => {
            const match = QUICK_TOPICS.find((t) => t.category === cat);
            return (
              <Link
                key={cat}
                to={`/customer/tickets/new?category=${encodeURIComponent(cat)}`}
                className="topic-pill-card"
              >
                <span className="topic-pill-title">{cat}</span>
                <span className="topic-pill-desc">{match?.desc || 'Create a support ticket'}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Recent Tickets Toolbar */}
      <div className="kanban-toolbar">
        <div className="kanban-toolbar-left">
          <h2 className="kanban-toolbar-title">My Recent Tickets</h2>
          <span className="count-chip">{filteredTickets.length}</span>
        </div>

        <div className="kanban-toolbar-right">
          <div className="view-toggle" role="group" aria-label="Ticket layout mode">
            <button
              type="button"
              className={`view-toggle-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
              title="List view"
              aria-label="List view"
            >
              <ListIcon size={16} />
            </button>
            <button
              type="button"
              className={`view-toggle-btn ${viewMode === 'board' ? 'active' : ''}`}
              onClick={() => setViewMode('board')}
              title="Board view"
              aria-label="Board view"
            >
              <BoardIcon size={16} />
            </button>
          </div>

          <div className="kanban-search">
            <SearchIcon size={15} className="filter-search-icon" />
            <input
              type="search"
              className="form-control"
              placeholder="Search your tickets..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <Link
            to="/customer/tickets"
            style={{ fontSize: '0.84rem', fontWeight: 600, whiteSpace: 'nowrap' }}
          >
            See All →
          </Link>
        </div>
      </div>

      {/* 3-Column Customer Status Board or Table List */}
      {viewMode === 'board' ? (
        <div className="kanban-board">
          <div className="kanban-col">
            <div className="kanban-col-header">
              <span>Open & Active</span>
              <span className="count-chip">{groupedBoard.active.length}</span>
            </div>
            {groupedBoard.active.length ? (
              groupedBoard.active.map((ticket) => (
                <CustomerTicketCard key={ticket._id} ticket={ticket} />
              ))
            ) : (
              <div className="kanban-empty">No open or active tickets</div>
            )}
          </div>

          <div className="kanban-col">
            <div className="kanban-col-header">
              <span>Needs Confirmation</span>
              <span className="count-chip">{groupedBoard.needsConfirmation.length}</span>
            </div>
            {groupedBoard.needsConfirmation.length ? (
              groupedBoard.needsConfirmation.map((ticket) => (
                <CustomerTicketCard key={ticket._id} ticket={ticket} />
              ))
            ) : (
              <div className="kanban-empty">No resolved tickets awaiting confirmation</div>
            )}
          </div>

          <div className="kanban-col">
            <div className="kanban-col-header">
              <span>Closed</span>
              <span className="count-chip">{groupedBoard.closed.length}</span>
            </div>
            {groupedBoard.closed.length ? (
              groupedBoard.closed.map((ticket) => (
                <CustomerTicketCard key={ticket._id} ticket={ticket} />
              ))
            ) : (
              <div className="kanban-empty">No closed tickets yet</div>
            )}
          </div>
        </div>
      ) : (
        <TicketTable
          tickets={filteredTickets}
          baseDetailPath="/customer/tickets"
          emptyTitle="No support tickets yet"
          emptyDescription="Raise a new support ticket above and our team will assist you promptly."
          emptyAction={
            <Link to="/customer/tickets/new" className="btn btn-primary">
              Raise Your First Ticket
            </Link>
          }
          renderActions={(ticket) => (
            <Link to={`/customer/tickets/${ticket._id}`} className="btn btn-secondary btn-sm">
              {ticket.status === TICKET_STATUS.RESOLVED ? 'Review & Close' : 'View'}
            </Link>
          )}
        />
      )}
    </div>
  );
}
