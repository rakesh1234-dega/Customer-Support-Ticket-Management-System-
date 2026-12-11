import { formatDateTime, getSlaStatusInfo } from '../../utils/formatters';

export function SlaBadge({ ticket, showDueDate = false }) {
  const info = getSlaStatusInfo(ticket);
  if (info.state === 'none') return null;

  return (
    <span
      className={`badge ${info.badgeClass}`}
      title={ticket?.slaDueAt ? `SLA Due: ${formatDateTime(ticket.slaDueAt)}` : undefined}
      style={
        info.isOverdue
          ? { fontWeight: 700, background: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5' }
          : undefined
      }
    >
      {info.label}
      {showDueDate && ticket?.slaDueAt ? ` • ${formatDateTime(ticket.slaDueAt)}` : ''}
    </span>
  );
}
