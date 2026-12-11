import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/common/AlertBanner';
import { DataTable } from '../../components/common/DataTable';
import {
  BoardIcon,
  ListIcon,
  SearchIcon,
  UserCheckIcon,
} from '../../components/common/Icons';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { Modal } from '../../components/common/Modal';
import { SlaBadge } from '../../components/tickets/SlaBadge';
import { TicketTable } from '../../components/tickets/TicketTable';
import { useToast } from '../../hooks/useToast';
import { dashboardService } from '../../services/dashboardService';
import { ticketService } from '../../services/ticketService';
import { PRIORITY_META, TICKET_STATUS } from '../../utils/constants';
import { getInitials } from '../../utils/formatters';

function getPriorityDotColor(priority) {
  if (priority === 'URGENT') return '#ef4444';
  if (priority === 'HIGH') return '#f97316';
  if (priority === 'MEDIUM') return '#2563eb';
  return '#6b7280';
}

function KanbanTicketCard({ ticket, selected, onToggleSelect }) {
  const priorityLabel = PRIORITY_META[ticket.priority]?.label || ticket.priority;
  const isAssignable =
    ticket.status !== TICKET_STATUS.RESOLVED && ticket.status !== TICKET_STATUS.CLOSED;

  return (
    <div className={`kanban-card ${selected ? 'selected' : ''}`}>
      <div className="kanban-card-top">
        <span className="kanban-card-id-group">
          <span
            className="status-dot"
            style={{ background: getPriorityDotColor(ticket.priority) }}
          />
          <span>Ticket ID:</span>
          <Link to={`/admin/tickets/${ticket._id}`} className="kanban-card-id-link">
            {ticket.ticketNumber}
          </Link>
        </span>
        <SlaBadge ticket={ticket} />
      </div>

      <div className="kanban-card-body">
        {isAssignable ? (
          <input
            type="checkbox"
            className="kanban-checkbox"
            checked={selected}
            onChange={() => onToggleSelect(ticket._id)}
            aria-label={`Select ${ticket.ticketNumber}`}
          />
        ) : null}
        <Link to={`/admin/tickets/${ticket._id}`} className="kanban-card-subject">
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
              ? `Assigned to ${ticket.assignedTo.name}`
              : 'Unassigned'
          }
        >
          {ticket.assignedTo ? getInitials(ticket.assignedTo.name) : '?'}
        </span>
      </div>
    </div>
  );
}

export function AdminDashboardPage() {
  const { showToast } = useToast();
  const [dashboard, setDashboard] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [viewMode, setViewMode] = useState('board');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [targetEmployeeId, setTargetEmployeeId] = useState('');
  const [assigning, setAssigning] = useState(false);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dashData, ticketsData] = await Promise.all([
        dashboardService.getAdminDashboard(),
        ticketService.getTickets({ limit: 30 }),
      ]);
      setDashboard(dashData);
      setTickets(ticketsData.tickets || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tickets;
    return tickets.filter(
      (t) =>
        t.ticketNumber?.toLowerCase().includes(q) ||
        t.subject?.toLowerCase().includes(q) ||
        t.category?.toLowerCase().includes(q) ||
        t.createdBy?.name?.toLowerCase().includes(q)
    );
  }, [tickets, searchQuery]);

  const columnsData = useMemo(() => {
    const open = filteredTickets.filter((t) => t.status === TICKET_STATUS.OPEN);
    const inProgress = filteredTickets.filter(
      (t) => t.status === TICKET_STATUS.ASSIGNED || t.status === TICKET_STATUS.IN_PROGRESS
    );
    const closed = filteredTickets.filter(
      (t) => t.status === TICKET_STATUS.RESOLVED || t.status === TICKET_STATUS.CLOSED
    );
    return { open, inProgress, closed };
  }, [filteredTickets]);

  const toggleSelect = (ticketId) => {
    setSelectedIds((prev) =>
      prev.includes(ticketId) ? prev.filter((id) => id !== ticketId) : [...prev, ticketId]
    );
  };

  const handleOpenAssignModal = () => {
    if (!selectedIds.length) {
      const firstOpen = columnsData.open[0] || columnsData.inProgress[0];
      if (!firstOpen) {
        showToast('No assignable open or active tickets found.', 'info');
        return;
      }
      setSelectedIds([firstOpen._id]);
    }
    setTargetEmployeeId('');
    setAssignModalOpen(true);
  };

  const handleConfirmAssign = async (e) => {
    e.preventDefault();
    if (!targetEmployeeId) {
      showToast('Please choose an employee to assign.', 'error');
      return;
    }
    setAssigning(true);
    try {
      await Promise.all(
        selectedIds.map((ticketId) => ticketService.assignTicket(ticketId, targetEmployeeId))
      );
      showToast(
        `Assigned ${selectedIds.length} ticket${selectedIds.length > 1 ? 's' : ''} successfully.`,
        'success'
      );
      setSelectedIds([]);
      setAssignModalOpen(false);
      window.dispatchEvent(new Event('stms:tickets-updated'));
      await loadDashboardData();
    } catch (err) {
      setError(err.message);
    } finally {
      setAssigning(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading ticket statistics..." />;

  const stats = dashboard?.stats || {};
  const workloads = dashboard?.employeeWorkloads || [];
  const activeEmployees = workloads.filter((e) => e.isActive !== false);

  const totalTickets = stats.totalTickets || 0;
  const solvedCount = (stats.resolved || 0) + (stats.closed || 0);
  const activeCount = (stats.assigned || 0) + (stats.inProgress || 0);
  const resolutionRate = totalTickets > 0 ? Math.round((solvedCount / totalTickets) * 100) : 0;

  const workloadColumns = [
    { key: 'name', header: 'Employee' },
    { key: 'email', header: 'Email' },
    {
      key: 'activeTickets',
      header: 'Active',
      render: (emp) => (
        <span className="badge badge-warning">{emp.activeTickets ?? 0} active</span>
      ),
    },
    {
      key: 'resolvedTickets',
      header: 'Resolved',
      render: (emp) => emp.resolvedTickets ?? 0,
    },
  ];

  return (
    <div>
      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      {(stats.overdueCount || 0) > 0 ? (
        <AlertBanner
          type="error"
          message={`${stats.overdueCount} active ticket(s) have breached their SLA due date. Filter Overdue Only in All Tickets to prioritize.`}
        />
      ) : null}

      {/* Classic 5-Column Segmented Metric Strip */}
      <div className="classic-stats-strip">
        <div className="classic-stat-cell">
          <div>
            <div className="classic-stat-title">Total Tickets</div>
            <div className="classic-stat-sub">all submitted</div>
          </div>
          <div className="classic-stat-bottom">
            <span className="classic-stat-value">{totalTickets}</span>
            <span className="metric-pill neutral">
              {stats.totalCustomers || 0}{' '}
              {(stats.totalCustomers || 0) === 1 ? 'customer' : 'customers'}
            </span>
          </div>
        </div>

        <div className="classic-stat-cell">
          <div>
            <div className="classic-stat-title">Issues Solved</div>
            <div className="classic-stat-sub">resolved & closed</div>
          </div>
          <div className="classic-stat-bottom">
            <span className="classic-stat-value">{solvedCount}</span>
          </div>
        </div>

        <div className="classic-stat-cell">
          <div>
            <div className="classic-stat-title">Resolution Rate</div>
            <div className="classic-stat-sub">overall completion</div>
          </div>
          <div className="classic-stat-bottom">
            <span className="classic-stat-value">{resolutionRate}%</span>
            <span className={`metric-pill ${resolutionRate >= 50 ? 'positive' : 'warning'}`}>
              {stats.closed || 0} closed
            </span>
          </div>
        </div>

        <div className="classic-stat-cell">
          <div>
            <div className="classic-stat-title">Active Workload</div>
            <div className="classic-stat-sub">assigned & working</div>
          </div>
          <div className="classic-stat-bottom">
            <span className="classic-stat-value">{activeCount}</span>
            <span className="metric-pill positive">
              {stats.totalEmployees || 0}{' '}
              {(stats.totalEmployees || 0) === 1 ? 'agent' : 'agents'}
            </span>
          </div>
        </div>

        <div className="classic-stat-cell">
          <div>
            <div className="classic-stat-title">Open Tickets</div>
            <div className="classic-stat-sub">awaiting assignment</div>
          </div>
          <div className="classic-stat-bottom">
            <span className="classic-stat-value">{stats.open || 0}</span>
          </div>
        </div>
      </div>

      {/* Recent Tickets Toolbar */}
      <div className="kanban-toolbar">
        <div className="kanban-toolbar-left">
          <h2 className="kanban-toolbar-title">Recent Tickets</h2>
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
              placeholder="Search for a ticket..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleOpenAssignModal}
          >
            <UserCheckIcon size={15} />
            <span>Assign to{selectedIds.length ? ` (${selectedIds.length})` : ''}</span>
          </button>

          <Link
            to="/admin/tickets"
            style={{ fontSize: '0.84rem', fontWeight: 600, whiteSpace: 'nowrap' }}
          >
            See All →
          </Link>
        </div>
      </div>

      {/* Classic 3-Column Kanban Board or List View */}
      {viewMode === 'board' ? (
        <div className="kanban-board">
          <div className="kanban-col">
            <div className="kanban-col-header">
              <span>Open</span>
              <span className="count-chip">{columnsData.open.length}</span>
            </div>
            {columnsData.open.length ? (
              columnsData.open.map((ticket) => (
                <KanbanTicketCard
                  key={ticket._id}
                  ticket={ticket}
                  selected={selectedIds.includes(ticket._id)}
                  onToggleSelect={toggleSelect}
                />
              ))
            ) : (
              <div className="kanban-empty">No open tickets awaiting assignment</div>
            )}
          </div>

          <div className="kanban-col">
            <div className="kanban-col-header">
              <span>In Progress</span>
              <span className="count-chip">{columnsData.inProgress.length}</span>
            </div>
            {columnsData.inProgress.length ? (
              columnsData.inProgress.map((ticket) => (
                <KanbanTicketCard
                  key={ticket._id}
                  ticket={ticket}
                  selected={selectedIds.includes(ticket._id)}
                  onToggleSelect={toggleSelect}
                />
              ))
            ) : (
              <div className="kanban-empty">No assigned or active investigations</div>
            )}
          </div>

          <div className="kanban-col">
            <div className="kanban-col-header">
              <span>Closed</span>
              <span className="count-chip">{columnsData.closed.length}</span>
            </div>
            {columnsData.closed.length ? (
              columnsData.closed.map((ticket) => (
                <KanbanTicketCard
                  key={ticket._id}
                  ticket={ticket}
                  selected={false}
                  onToggleSelect={() => {}}
                />
              ))
            ) : (
              <div className="kanban-empty">No resolved or closed tickets yet</div>
            )}
          </div>
        </div>
      ) : (
        <div style={{ marginBottom: '1.5rem' }}>
          <TicketTable
            tickets={filteredTickets}
            baseDetailPath="/admin/tickets"
            showCustomer
            emptyTitle="No matching tickets"
            emptyDescription="Try clearing the search query or inspect All Tickets."
          />
        </div>
      )}

      {/* Employee Workload Summary */}
      <div>
        <div
          style={{
            marginBottom: '0.75rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <h2 style={{ fontSize: '1rem', fontWeight: 600 }}>Employee Workload</h2>
          <Link to="/admin/employees" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
            Manage employees →
          </Link>
        </div>
        <DataTable
          columns={workloadColumns}
          data={workloads}
          emptyTitle="No employees found"
          emptyDescription="Create support employee accounts to begin assigning tickets."
        />
      </div>

      {/* Quick Assign Modal */}
      <Modal
        isOpen={assignModalOpen}
        title={`Assign ${selectedIds.length} Selected Ticket${selectedIds.length > 1 ? 's' : ''}`}
        onClose={() => !assigning && setAssignModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setAssignModalOpen(false)}
              disabled={assigning}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="quick-assign-form"
              className="btn btn-primary"
              disabled={assigning || !targetEmployeeId}
            >
              {assigning ? 'Assigning...' : 'Confirm Assignment'}
            </button>
          </>
        }
      >
        <form id="quick-assign-form" onSubmit={handleConfirmAssign} className="form-stack">
          <div className="form-group">
            <label htmlFor="quick-assign-emp" className="form-label">
              Select Support Employee
            </label>
            <select
              id="quick-assign-emp"
              className="form-control"
              value={targetEmployeeId}
              onChange={(e) => setTargetEmployeeId(e.target.value)}
              disabled={assigning}
            >
              <option value="">Choose an employee...</option>
              {activeEmployees.map((emp) => (
                <option key={emp._id} value={emp._id}>
                  {emp.name} ({emp.activeTickets ?? 0} active)
                </option>
              ))}
            </select>
          </div>
        </form>
      </Modal>
    </div>
  );
}
