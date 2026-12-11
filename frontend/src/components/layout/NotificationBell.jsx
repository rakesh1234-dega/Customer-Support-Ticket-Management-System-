import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useNotifications } from '../../hooks/useNotifications';
import { formatRelativeTime } from '../../utils/formatters';
import { BellIcon } from '../common/Icons';

export function NotificationBell() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const { notifications, unreadCount, markAsRead, markAllAsRead, refresh } = useNotifications({
    enabled: isAuthenticated,
    pollIntervalMs: 15000,
  });

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) refresh();
      return next;
    });
  };

  const handleItemClick = (item) => {
    if (!item.isRead) {
      markAsRead(item._id);
    }
    setOpen(false);
    if (item.link) {
      navigate(item.link);
    }
  };

  const badgeLabel = unreadCount > 99 ? '99+' : String(unreadCount);

  return (
    <div className="notification-wrapper" ref={containerRef}>
      <button
        type="button"
        className="notification-trigger"
        onClick={handleToggle}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <BellIcon size={18} />
        {unreadCount > 0 ? <span className="notification-badge">{badgeLabel}</span> : null}
      </button>

      {open ? (
        <div className="notification-menu" role="menu" aria-label="Notifications">
          <div className="notification-menu-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Notifications</span>
              {unreadCount > 0 ? (
                <span className="badge badge-info" style={{ fontSize: '0.7rem' }}>
                  {unreadCount} new
                </span>
              ) : null}
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: '0.2rem 0.45rem', fontSize: '0.75rem' }}
              onClick={markAllAsRead}
              disabled={unreadCount === 0}
            >
              Mark all read
            </button>
          </div>

          <div className="notification-list">
            {!notifications.length ? (
              <div className="notification-empty">
                <BellIcon size={22} />
                <div style={{ fontWeight: 600, marginTop: '0.4rem', color: 'var(--color-text-primary)' }}>
                  You&apos;re all caught up
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                  Ticket assignments, replies, and SLA alerts appear here.
                </div>
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  key={item._id}
                  type="button"
                  role="menuitem"
                  className={`notification-item ${!item.isRead ? 'is-unread' : ''}`}
                  onClick={() => handleItemClick(item)}
                >
                  <span
                    className={`notification-dot ${item.isRead ? 'is-read' : ''}`}
                    aria-hidden="true"
                  />
                  <div className="notification-item-body">
                    <div className="notification-item-title">{item.title}</div>
                    <div className="notification-item-msg">{item.message}</div>
                    <div className="notification-item-meta">
                      {item.actor?.name ? `${item.actor.name} • ` : ''}
                      {formatRelativeTime(item.createdAt)}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
