import { Link } from 'react-router-dom';
import { formatDate, truncateText } from '../../utils/formatters';
import { DataTable } from '../common/DataTable';
import { PriorityBadge } from '../common/PriorityBadge';
import { StatusBadge } from '../common/StatusBadge';
import { SlaBadge } from './SlaBadge';

export function TicketTable({
  tickets = [],
  loading = false,
  baseDetailPath,
  showCustomer = false,
  showAssignee = true,
  pagination = null,
  onPageChange,
  emptyTitle = 'No tickets found',
  emptyDescription = 'No tickets match your current filters.',
  emptyAction = null,
  renderActions = null,
  selectable = false,
  selectedIds = [],
  onToggleRow,
  onToggleAll,
}) {
  const columns = [
    {
      key: 'ticketNumber',
      header: 'Ticket #',
      render: (ticket) => (
        <Link to={`${baseDetailPath}/${ticket._id}`} className="ticket-number-link">
          {ticket.ticketNumber}
        </Link>
      ),
    },
    {
      key: 'subject',
      header: 'Subject',
      render: (ticket) => (
        <div>
          <Link
            to={`${baseDetailPath}/${ticket._id}`}
            style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}
          >
            {truncateText(ticket.subject, 55)}
          </Link>
          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginTop: '0.15rem', alignItems: 'center' }}>
            <span>{ticket.category}</span>
            {(ticket.tags || []).slice(0, 3).map((tag) => (
              <span key={tag} className="badge badge-info" style={{ fontSize: '0.68rem', padding: '0.05rem 0.35rem', textTransform: 'none' }}>
                #{tag}
              </span>
            ))}
          </div>
        </div>
      ),
    },
  ];

  if (showCustomer) {
    columns.push({
      key: 'createdBy',
      header: 'Customer',
      render: (ticket) => ticket.createdBy?.name || '—',
    });
  }

  if (showAssignee) {
    columns.push({
      key: 'assignedTo',
      header: 'Assigned To',
      render: (ticket) =>
        ticket.assignedTo?.name || (
          <span style={{ color: 'var(--color-text-muted)' }}>Unassigned</span>
        ),
    });
  }

  columns.push(
    {
      key: 'priority',
      header: 'Priority',
      render: (ticket) => <PriorityBadge priority={ticket.priority} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (ticket) => <StatusBadge status={ticket.status} />,
    },
    {
      key: 'slaDueAt',
      header: 'SLA',
      render: (ticket) => <SlaBadge ticket={ticket} />,
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (ticket) => formatDate(ticket.createdAt),
    }
  );

  if (renderActions) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      render: renderActions,
    });
  }

  return (
    <DataTable
      columns={columns}
      data={tickets}
      loading={loading}
      pagination={pagination}
      onPageChange={onPageChange}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
      emptyAction={emptyAction}
      selectable={selectable}
      selectedIds={selectedIds}
      onToggleRow={onToggleRow}
      onToggleAll={onToggleAll}
    />
  );
}
