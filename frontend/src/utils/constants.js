export const ROLES = {
  CUSTOMER: 'customer',
  EMPLOYEE: 'employee',
  ADMIN: 'admin',
};

export const ROLE_HOME_ROUTES = {
  [ROLES.CUSTOMER]: '/customer/dashboard',
  [ROLES.EMPLOYEE]: '/employee/dashboard',
  [ROLES.ADMIN]: '/admin/dashboard',
};

export const TICKET_STATUS = {
  OPEN: 'OPEN',
  ASSIGNED: 'ASSIGNED',
  IN_PROGRESS: 'IN_PROGRESS',
  RESOLVED: 'RESOLVED',
  CLOSED: 'CLOSED',
};

export const TICKET_STATUSES = [
  TICKET_STATUS.OPEN,
  TICKET_STATUS.ASSIGNED,
  TICKET_STATUS.IN_PROGRESS,
  TICKET_STATUS.RESOLVED,
  TICKET_STATUS.CLOSED,
];

export const STATUS_META = {
  [TICKET_STATUS.OPEN]: { label: 'Open', badgeClass: 'badge-info' },
  [TICKET_STATUS.ASSIGNED]: { label: 'Assigned', badgeClass: 'badge-purple' },
  [TICKET_STATUS.IN_PROGRESS]: { label: 'In Progress', badgeClass: 'badge-warning' },
  [TICKET_STATUS.RESOLVED]: { label: 'Resolved', badgeClass: 'badge-success' },
  [TICKET_STATUS.CLOSED]: { label: 'Closed', badgeClass: 'badge-neutral' },
};

export const STATUS_OPTIONS = TICKET_STATUSES.map((value) => ({
  value,
  label: STATUS_META[value].label,
}));

export const TICKET_PRIORITY = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  URGENT: 'URGENT',
};

export const TICKET_PRIORITIES = [
  TICKET_PRIORITY.LOW,
  TICKET_PRIORITY.MEDIUM,
  TICKET_PRIORITY.HIGH,
  TICKET_PRIORITY.URGENT,
];

export const PRIORITY_META = {
  [TICKET_PRIORITY.LOW]: { label: 'Low', badgeClass: 'badge-neutral' },
  [TICKET_PRIORITY.MEDIUM]: { label: 'Medium', badgeClass: 'badge-info' },
  [TICKET_PRIORITY.HIGH]: { label: 'High', badgeClass: 'badge-warning' },
  [TICKET_PRIORITY.URGENT]: { label: 'Urgent', badgeClass: 'badge-danger' },
};

export const PRIORITY_OPTIONS = TICKET_PRIORITIES.map((value) => ({
  value,
  label: PRIORITY_META[value].label,
}));

export const TICKET_CATEGORIES = [
  'Technical Support',
  'Account Issues',
  'Billing',
  'Product Issues',
  'General Enquiry',
];

export const ACTIVITY_LABELS = {
  TICKET_CREATED: 'Ticket created',
  TICKET_UPDATED: 'Ticket details updated',
  TICKET_ASSIGNED: 'Ticket assigned',
  TICKET_REASSIGNED: 'Ticket reassigned',
  STATUS_CHANGED: 'Status updated',
  COMMENT_ADDED: 'Comment added',
  COMMENT_EDITED: 'Comment edited',
  COMMENT_DELETED: 'Comment removed',
  TICKET_RESOLVED: 'Resolution submitted',
  RESOLUTION_REJECTED: 'Resolution rejected',
  TICKET_CLOSED: 'Ticket confirmed & closed',
  TICKET_REOPENED: 'Ticket reopened',
  TICKET_RATED: 'Customer rated resolution',
  ATTACHMENT_ADDED: 'Attachment uploaded',
  ATTACHMENT_REMOVED: 'Attachment removed',
  TAGS_UPDATED: 'Tags updated',
  WATCHER_ADDED: 'Watcher added',
  WATCHER_REMOVED: 'Watcher removed',
  SLA_UPDATED: 'SLA due date updated',
  TICKET_SOFT_DELETED: 'Moved to trash (soft-deleted)',
  TICKET_RESTORED: 'Ticket restored from trash',
};

export const DEFAULT_SLA_HOURS = {
  LOW: 72,
  MEDIUM: 48,
  HIGH: 24,
  URGENT: 4,
};

export const TICKET_SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Newest First' },
  { value: 'createdAt:asc', label: 'Oldest First' },
  { value: 'priority:desc', label: 'Priority: High to Low' },
  { value: 'priority:asc', label: 'Priority: Low to High' },
  { value: 'slaDueAt:asc', label: 'SLA Due: Soonest' },
  { value: 'slaDueAt:desc', label: 'SLA Due: Latest' },
  { value: 'updatedAt:desc', label: 'Recently Updated' },
];

export const ATTACHMENT_LIMITS = {
  ALLOWED_TYPES: ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf'],
  ACCEPT_ATTR: '.png,.jpg,.jpeg,.webp,.gif,.pdf,image/png,image/jpeg,image/webp,image/gif,application/pdf',
  MAX_SIZE_BYTES: 5 * 1024 * 1024,
  MAX_FILES: 5,
};
