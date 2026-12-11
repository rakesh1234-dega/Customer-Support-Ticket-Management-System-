import { STATUS_META } from '../../utils/constants';

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || { label: status || 'Unknown', badgeClass: 'badge-neutral' };
  return (
    <span className={`badge ${meta.badgeClass}`}>
      <span className="badge-dot" />
      {meta.label}
    </span>
  );
}
