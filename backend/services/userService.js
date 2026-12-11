const Ticket = require('../models/Ticket');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { ROLES, TICKET_STATUS } = require('../utils/constants');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildDeletedFilter(query = {}) {
  if (query.onlyDeleted === 'true') {
    return { isDeleted: true };
  }
  if (query.includeDeleted === 'true') {
    return {};
  }
  return { isDeleted: { $ne: true } };
}

async function assertAnotherActiveAdminExists(targetId) {
  const remainingAdmins = await User.countDocuments({
    _id: { $ne: targetId },
    role: ROLES.ADMIN,
    isActive: { $ne: false },
    isDeleted: { $ne: true },
  });
  if (remainingAdmins === 0) {
    throw new ApiError(400, 'At least one active administrator account must remain.');
  }
}

async function listUsers(query = {}) {
  const filter = buildDeletedFilter(query);
  if (query.role) filter.role = query.role;
  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(escapeRegex(String(query.search).trim()), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(Number.parseInt(query.limit, 10) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ]);

  const userIds = users.map((u) => u._id);
  const ticketCounts = await Ticket.aggregate([
    { $match: { createdBy: { $in: userIds }, isDeleted: { $ne: true } } },
    { $group: { _id: '$createdBy', count: { $sum: 1 } } },
  ]);

  const countMap = new Map(ticketCounts.map((row) => [row._id.toString(), row.count]));
  const enrichedUsers = users.map((u) => ({
    ...u,
    ticketCount: countMap.get(u._id.toString()) || 0,
  }));

  return {
    users: enrichedUsers,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    },
  };
}

async function listEmployees(query = {}) {
  const filter = {
    role: ROLES.EMPLOYEE,
    ...buildDeletedFilter(query),
  };
  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(escapeRegex(String(query.search).trim()), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const employees = await User.find(filter).sort({ createdAt: -1 }).lean();
  const employeeIds = employees.map((e) => e._id);

  const workloadAgg = await Ticket.aggregate([
    { $match: { assignedTo: { $in: employeeIds }, isDeleted: { $ne: true } } },
    {
      $group: {
        _id: '$assignedTo',
        activeTickets: {
          $sum: {
            $cond: [
              { $in: ['$status', [TICKET_STATUS.ASSIGNED, TICKET_STATUS.IN_PROGRESS]] },
              1,
              0,
            ],
          },
        },
        resolvedTickets: {
          $sum: {
            $cond: [
              { $in: ['$status', [TICKET_STATUS.RESOLVED, TICKET_STATUS.CLOSED]] },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);

  const workloadMap = new Map(workloadAgg.map((row) => [row._id.toString(), row]));

  const enriched = employees.map((emp) => {
    const metrics = workloadMap.get(emp._id.toString()) || {};
    return {
      ...emp,
      activeTickets: metrics.activeTickets || 0,
      resolvedTickets: metrics.resolvedTickets || 0,
    };
  });

  return { employees: enriched };
}

async function createEmployee({ name, email, password, phone = '' }) {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    if (existing.isDeleted) {
      throw new ApiError(
        409,
        'A soft-deleted account already uses this email. Restore it from Deleted Users instead.'
      );
    }
    throw new ApiError(409, 'A user with this email already exists.');
  }

  const employee = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    phone: phone.trim(),
    role: ROLES.EMPLOYEE,
    isActive: true,
  });

  return { employee: employee.toJSON() };
}

async function getUserById(userId) {
  const user = await User.findById(userId).lean();
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }
  return { user };
}

async function updateUser(userId, updates, actorUser) {
  const target = await User.findById(userId);
  if (!target) {
    throw new ApiError(404, 'User not found.');
  }
  if (target.isDeleted) {
    throw new ApiError(400, 'Cannot edit a deleted user. Restore the account first.');
  }

  const isSelf = target._id.toString() === actorUser._id.toString();
  if (isSelf && updates.isActive === false) {
    throw new ApiError(400, 'You cannot deactivate your own administrator account.');
  }
  if (isSelf && updates.role && updates.role !== ROLES.ADMIN) {
    throw new ApiError(400, 'You cannot change your own administrator role.');
  }

  if (
    target.role === ROLES.ADMIN &&
    (updates.isActive === false || (updates.role && updates.role !== ROLES.ADMIN))
  ) {
    await assertAnotherActiveAdminExists(target._id);
  }

  if (updates.email !== undefined) {
    const normalizedEmail = updates.email.toLowerCase().trim();
    if (normalizedEmail !== target.email) {
      const existing = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: target._id },
      });
      if (existing) {
        throw new ApiError(409, 'Another user with this email already exists.');
      }
      target.email = normalizedEmail;
    }
  }

  if (updates.name !== undefined) target.name = updates.name.trim();
  if (updates.phone !== undefined) target.phone = updates.phone.trim();
  if (updates.role !== undefined) target.role = updates.role;
  if (updates.isActive !== undefined) target.isActive = Boolean(updates.isActive);

  await target.save();
  return { user: target.toJSON() };
}

async function resetUserPassword(userId, newPassword) {
  const target = await User.findById(userId).select('+password');
  if (!target || target.isDeleted) {
    throw new ApiError(404, 'User not found.');
  }

  target.password = newPassword;
  target.failedLoginAttempts = 0;
  target.lockUntil = null;
  await target.save();

  return { user: target.toJSON() };
}

async function deleteUser(userId, actorUser) {
  const target = await User.findById(userId);
  if (!target) {
    throw new ApiError(404, 'User not found.');
  }
  if (target.isDeleted) {
    throw new ApiError(400, 'User account is already deleted.');
  }
  if (target._id.toString() === actorUser._id.toString()) {
    throw new ApiError(400, 'You cannot delete your own administrator account.');
  }
  if (target.role === ROLES.ADMIN) {
    await assertAnotherActiveAdminExists(target._id);
  }

  target.isDeleted = true;
  target.deletedAt = new Date();
  target.deletedBy = actorUser._id;
  target.isActive = false;
  await target.save();

  return { user: target.toJSON() };
}

async function restoreUser(userId) {
  const target = await User.findById(userId);
  if (!target) {
    throw new ApiError(404, 'User not found.');
  }
  if (!target.isDeleted) {
    throw new ApiError(400, 'User account is not deleted.');
  }

  target.isDeleted = false;
  target.deletedAt = null;
  target.deletedBy = null;
  target.isActive = true;
  await target.save();

  return { user: target.toJSON() };
}

async function listMentionableStaff() {
  const users = await User.find({
    role: { $in: [ROLES.EMPLOYEE, ROLES.ADMIN] },
    isActive: { $ne: false },
    isDeleted: { $ne: true },
  })
    .select('_id name email role')
    .sort({ name: 1 })
    .lean();

  return { users };
}

module.exports = {
  listUsers,
  listEmployees,
  listMentionableStaff,
  createEmployee,
  getUserById,
  updateUser,
  resetUserPassword,
  deleteUser,
  restoreUser,
};
