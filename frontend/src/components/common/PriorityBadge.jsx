import { PRIORITY_META } from '../../utils/constants';

export function PriorityBadge({ priority }) {
  const meta = PRIORITY_META[priority] || { label: priority || 'Unknown', badgeClass: 'badge-neutral' };
  return <span className={`badge ${meta.badgeClass}`}>{meta.label}</span>;
}
