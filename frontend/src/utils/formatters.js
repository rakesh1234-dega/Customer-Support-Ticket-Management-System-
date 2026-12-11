export function formatDate(dateInput) {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getInitials(name) {
  if (!name || typeof name !== 'string') return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function truncateText(text, maxLength = 70) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trim()}...`;
}

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDurationCompact(ms) {
  const totalMinutes = Math.max(1, Math.round(Math.abs(ms) / 60000));
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours < 48) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function getSlaStatusInfo(ticket) {
  if (!ticket?.slaDueAt) {
    return { state: 'none', isOverdue: false, label: 'No SLA', badgeClass: 'badge-neutral' };
  }
  const due = new Date(ticket.slaDueAt);
  if (Number.isNaN(due.getTime())) {
    return { state: 'none', isOverdue: false, label: 'No SLA', badgeClass: 'badge-neutral' };
  }

  const isCompleted = ticket.status === 'RESOLVED' || ticket.status === 'CLOSED';
  if (isCompleted) {
    const resolvedAt = ticket.resolvedAt ? new Date(ticket.resolvedAt) : new Date(ticket.updatedAt || Date.now());
    const met = resolvedAt <= due;
    return {
      state: met ? 'met' : 'breached',
      isOverdue: false,
      label: met ? 'SLA Met' : 'SLA Breached',
      badgeClass: met ? 'badge-success' : 'badge-warning',
    };
  }

  const diffMs = due.getTime() - Date.now();
  if (diffMs < 0) {
    return {
      state: 'overdue',
      isOverdue: true,
      label: `OVERDUE (${formatDurationCompact(diffMs)} late)`,
      badgeClass: 'badge-danger',
    };
  }
  if (diffMs <= 4 * 60 * 60 * 1000) {
    return {
      state: 'due_soon',
      isOverdue: false,
      label: `Due in ${formatDurationCompact(diffMs)}`,
      badgeClass: 'badge-warning',
    };
  }
  return {
    state: 'on_track',
    isOverdue: false,
    label: `Due in ${formatDurationCompact(diffMs)}`,
    badgeClass: 'badge-info',
  };
}

export function formatRelativeTime(dateInput) {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(dateInput);
}
