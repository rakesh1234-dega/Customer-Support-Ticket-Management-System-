import { InboxIcon } from './Icons';

export function EmptyState({ icon, title = 'No records found', description, action }) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">{icon || <InboxIcon size={22} />}</div>
      <div className="empty-state-title">{title}</div>
      {description ? <p className="empty-state-desc">{description}</p> : null}
      {action ? <div>{action}</div> : null}
    </div>
  );
}
