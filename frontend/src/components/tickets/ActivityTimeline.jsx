import { ACTIVITY_LABELS } from '../../utils/constants';
import { formatDateTime } from '../../utils/formatters';
import { EmptyState } from '../common/EmptyState';
import { ClockIcon } from '../common/Icons';

export function ActivityTimeline({ activities = [] }) {
  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title">Activity Timeline</h3>
      </div>
      <div className="card-body">
        {!activities.length ? (
          <EmptyState
            icon={<ClockIcon size={20} />}
            title="No activity logged yet"
            description="Status updates, assignments, and comments will appear here chronologically."
          />
        ) : (
          <div className="timeline">
            {activities.map((item) => {
              const label = ACTIVITY_LABELS[item.action] || item.action;
              const transitionText =
                item.previousValue && item.newValue
                  ? `${item.previousValue} → ${item.newValue}`
                  : item.newValue || item.previousValue || '';

              return (
                <div key={item._id} className="timeline-item">
                  <span className="timeline-marker" />
                  <div className="timeline-content">
                    <div>
                      <strong>{label}</strong>
                      {transitionText ? (
                        <span style={{ color: 'var(--color-text-secondary)' }}>
                          {' '}
                          ({transitionText})
                        </span>
                      ) : null}
                    </div>
                    <div className="timeline-meta">
                      By {item.performedBy?.name || 'System'}
                      {item.performedBy?.role ? ` (${item.performedBy.role})` : ''} •{' '}
                      {formatDateTime(item.createdAt)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
