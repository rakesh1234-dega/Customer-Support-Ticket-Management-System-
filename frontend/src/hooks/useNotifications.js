import { useCallback, useEffect, useRef, useState } from 'react';
import { notificationService } from '../services/notificationService';

export function useNotifications({ enabled = false, pollIntervalMs = 15000 } = {}) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const mountedRef = useRef(true);
  const inFlightRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchNotifications = useCallback(
    async ({ showSpinner = false } = {}) => {
      if (!enabled || inFlightRef.current) return;
      inFlightRef.current = true;
      if (showSpinner && mountedRef.current) setLoading(true);
      try {
        const data = await notificationService.list({ limit: 25 });
        if (!mountedRef.current) return;
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
        setError('');
      } catch (err) {
        if (!mountedRef.current) return;
        setError(err.message || 'Unable to load notifications.');
      } finally {
        inFlightRef.current = false;
        if (showSpinner && mountedRef.current) setLoading(false);
      }
    },
    [enabled]
  );

  useEffect(() => {
    if (!enabled) {
      setNotifications([]);
      setUnreadCount(0);
      return undefined;
    }

    fetchNotifications({ showSpinner: true });

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchNotifications();
      }
    }, pollIntervalMs);

    const handleVisibleOrUpdated = () => {
      if (document.visibilityState === 'visible') {
        fetchNotifications();
      }
    };

    window.addEventListener('focus', handleVisibleOrUpdated);
    document.addEventListener('visibilitychange', handleVisibleOrUpdated);
    window.addEventListener('stms:tickets-updated', handleVisibleOrUpdated);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibleOrUpdated);
      document.removeEventListener('visibilitychange', handleVisibleOrUpdated);
      window.removeEventListener('stms:tickets-updated', handleVisibleOrUpdated);
    };
  }, [enabled, pollIntervalMs, fetchNotifications]);

  const markAsRead = useCallback(async (notificationId) => {
    setNotifications((prev) =>
      prev.map((item) => (item._id === notificationId ? { ...item, isRead: true } : item))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));

    try {
      const data = await notificationService.markRead(notificationId);
      if (mountedRef.current && typeof data.unreadCount === 'number') {
        setUnreadCount(data.unreadCount);
      }
    } catch {
      fetchNotifications();
    }
  }, [fetchNotifications]);

  const markAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
    setUnreadCount(0);

    try {
      await notificationService.markAllRead();
    } catch {
      fetchNotifications();
    }
  }, [fetchNotifications]);

  return {
    notifications,
    unreadCount,
    loading,
    error,
    refresh: () => fetchNotifications({ showSpinner: true }),
    markAsRead,
    markAllAsRead,
  };
}
