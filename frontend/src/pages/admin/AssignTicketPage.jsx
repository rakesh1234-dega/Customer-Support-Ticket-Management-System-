import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/common/AlertBanner';
import { DataTable } from '../../components/common/DataTable';
import { PriorityBadge } from '../../components/common/PriorityBadge';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useToast } from '../../hooks/useToast';
import { ticketService } from '../../services/ticketService';
import { userService } from '../../services/userService';
import { TICKET_STATUS } from '../../utils/constants';
import { formatDate, truncateText } from '../../utils/formatters';

export function AssignTicketPage() {
  const { showToast } = useToast();
  const [tickets, setTickets] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selections, setSelections] = useState({});
  const [statusFilter, setStatusFilter] = useState(TICKET_STATUS.OPEN);
  const [loading, setLoading] = useState(true);
  const [assigningId, setAssigningId] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ticketData, employeeData] = await Promise.all([
        ticketService.getTickets({ status: statusFilter, limit: 25 }),
        userService.getEmployees(),
      ]);
      const loadedTickets = ticketData.tickets || [];
      setTickets(loadedTickets);
      setEmployees((employeeData.employees || employeeData || []).filter((e) => e.isActive !== false));

      const initialMap = {};
      loadedTickets.forEach((t) => {
        initialMap[t._id] = t.assignedTo?._id || '';
      });
      setSelections(initialMap);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAssignTicket = async (ticketId) => {
    const employeeId = selections[ticketId];
    if (!employeeId) {
      setError('Select an employee before assigning.');
      return;
    }
    setAssigningId(ticketId);
    setError('');
    try {
      await ticketService.assignTicket(ticketId, employeeId);
      showToast('Ticket assigned successfully.', 'success');
      window.dispatchEvent(new Event('stms:tickets-updated'));
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setAssigningId('');
    }
  };

  const columns = [
    {
      key: 'ticketNumber',
      header: 'Ticket #',
      render: (t) => (
        <Link to={`/admin/tickets/${t._id}`} className="ticket-number-link">
          {t.ticketNumber}
        </Link>
      ),
    },
    {
      key: 'subject',
      header: 'Complaint',
      render: (t) => (
        <div>
          <div style={{ fontWeight: 600 }}>{truncateText(t.subject, 50)}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
            {t.createdBy?.name} • {t.category} • {formatDate(t.createdAt)}
          </div>
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (t) => <PriorityBadge priority={t.priority} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => <StatusBadge status={t.status} />,
    },
    {
      key: 'assign',
      header: 'Assign Employee',
      render: (t) => (
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', minWidth: '250px' }}>
          <select
            className="form-control"
            value={selections[t._id] || ''}
            onChange={(e) => setSelections((prev) => ({ ...prev, [t._id]: e.target.value }))}
            disabled={assigningId === t._id}
          >
            <option value="">Select employee...</option>
            {employees.map((emp) => (
              <option key={emp._id} value={emp._id}>
                {emp.name} ({emp.activeTickets ?? 0} active)
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => handleAssignTicket(t._id)}
            disabled={
              assigningId === t._id ||
              !selections[t._id] ||
              selections[t._id] === (t.assignedTo?._id || '')
            }
          >
            {assigningId === t._id ? 'Saving...' : t.assignedTo ? 'Reassign' : 'Assign'}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Assign Tickets</h1>
          <p className="page-subtitle">
            Review unassigned complaints and distribute work based on employee workload.
          </p>
        </div>
        <div className="header-actions">
          <select
            className="form-control"
            aria-label="Filter queue by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ width: '190px' }}
          >
            <option value={TICKET_STATUS.OPEN}>Open (Unassigned)</option>
            <option value={TICKET_STATUS.ASSIGNED}>Assigned (Reassign)</option>
            <option value={TICKET_STATUS.IN_PROGRESS}>In Progress</option>
          </select>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <DataTable
        columns={columns}
        data={tickets}
        loading={loading}
        emptyTitle="No tickets in this queue"
        emptyDescription="All open complaints have already been assigned or switch status filter to reassign."
      />
    </div>
  );
}
