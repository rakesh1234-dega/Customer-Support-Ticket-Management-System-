const Ticket = require('../models/Ticket');
const User = require('../models/User');
const {
  ROLES,
  TICKET_PRIORITIES,
  TICKET_STATUS,
} = require('../utils/constants');
const { getSettings } = require('./settingsService');
const { listEmployees } = require('./userService');

function mapStatusCounts(grouped) {
  const map = new Map(grouped.map((row) => [row._id, row.count]));
  const open = map.get(TICKET_STATUS.OPEN) || 0;
  const assigned = map.get(TICKET_STATUS.ASSIGNED) || 0;
  const inProgress = map.get(TICKET_STATUS.IN_PROGRESS) || 0;
  const resolved = map.get(TICKET_STATUS.RESOLVED) || 0;
  const closed = map.get(TICKET_STATUS.CLOSED) || 0;

  return {
    total: open + assigned + inProgress + resolved + closed,
    open,
    assigned,
    inProgress,
    resolved,
    closed,
  };
}

function buildOverdueMatch(baseMatch) {
  return {
    ...baseMatch,
    slaDueAt: { $lt: new Date() },
    status: { $nin: [TICKET_STATUS.RESOLVED, TICKET_STATUS.CLOSED] },
  };
}

async function getCustomerDashboard(customerId) {
  const baseMatch = { createdBy: customerId, isDeleted: { $ne: true } };
  const [statusAgg, overdueCount, recentTickets] = await Promise.all([
    Ticket.aggregate([
      { $match: baseMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Ticket.countDocuments(buildOverdueMatch(baseMatch)),
    Ticket.find(baseMatch)
      .populate('assignedTo', 'name email')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  return {
    stats: {
      ...mapStatusCounts(statusAgg),
      overdueCount,
    },
    recentTickets,
  };
}

async function getEmployeeDashboard(employeeId) {
  const baseMatch = {
    $or: [{ assignedTo: employeeId }, { watchers: employeeId }],
    isDeleted: { $ne: true },
  };
  const [statusAgg, overdueCount, recentTickets] = await Promise.all([
    Ticket.aggregate([
      { $match: baseMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Ticket.countDocuments(buildOverdueMatch(baseMatch)),
    Ticket.find(baseMatch)
      .populate('createdBy', 'name email')
      .sort({ updatedAt: -1 })
      .limit(5)
      .lean(),
  ]);

  return {
    stats: {
      ...mapStatusCounts(statusAgg),
      overdueCount,
    },
    recentTickets,
  };
}

async function getAdminDashboard() {
  const activeTicketMatch = { isDeleted: { $ne: true } };
  const [
    totalCustomers,
    totalEmployees,
    overdueCount,
    statusAgg,
    priorityAgg,
    categoryAgg,
    recentTickets,
    employeeData,
    settingsData,
  ] = await Promise.all([
    User.countDocuments({ role: ROLES.CUSTOMER, isDeleted: { $ne: true } }),
    User.countDocuments({ role: ROLES.EMPLOYEE, isDeleted: { $ne: true } }),
    Ticket.countDocuments(buildOverdueMatch(activeTicketMatch)),
    Ticket.aggregate([
      { $match: activeTicketMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Ticket.aggregate([
      { $match: activeTicketMatch },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]),
    Ticket.aggregate([
      { $match: activeTicketMatch },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
    Ticket.find(activeTicketMatch)
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    listEmployees(),
    getSettings(),
  ]);

  const statusStats = mapStatusCounts(statusAgg);
  const priorityMap = new Map(priorityAgg.map((r) => [r._id, r.count]));
  const categoryMap = new Map(categoryAgg.map((r) => [r._id, r.count]));
  const configuredCategories = settingsData.settings?.categories || [];
  const allCategoryNames = [
    ...new Set([...configuredCategories, ...categoryAgg.map((r) => r._id).filter(Boolean)]),
  ];

  return {
    stats: {
      totalCustomers,
      totalEmployees,
      totalTickets: statusStats.total,
      open: statusStats.open,
      assigned: statusStats.assigned,
      inProgress: statusStats.inProgress,
      resolved: statusStats.resolved,
      closed: statusStats.closed,
      overdueCount,
    },
    priorityBreakdown: TICKET_PRIORITIES.map((label) => ({
      label,
      count: priorityMap.get(label) || 0,
    })),
    categoryBreakdown: allCategoryNames.map((label) => ({
      label,
      count: categoryMap.get(label) || 0,
    })),
    employeeWorkloads: employeeData.employees,
    recentTickets,
  };
}

module.exports = {
  getCustomerDashboard,
  getEmployeeDashboard,
  getAdminDashboard,
};
