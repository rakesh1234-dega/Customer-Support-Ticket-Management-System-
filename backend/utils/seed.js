const { connectDB, disconnectDB } = require('../config/db');
const { env, validateEnv } = require('../config/env');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const Resolution = require('../models/Resolution');
const Ticket = require('../models/Ticket');
const TicketActivity = require('../models/TicketActivity');
const User = require('../models/User');
const {
  ACTIVITY_ACTIONS,
  NOTIFICATION_TYPES,
  ROLES,
  TICKET_PRIORITY,
  TICKET_STATUS,
} = require('./constants');
const { getSettings } = require('../services/settingsService');

async function seedDatabase({ connect = true } = {}) {
  if (connect) {
    validateEnv();
    await connectDB(env.MONGODB_URI);
  }

  await getSettings();

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@supportdesk.local').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@123456';
  const adminName = process.env.SEED_ADMIN_NAME || 'System Administrator';

  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: adminName,
      email: adminEmail,
      password: adminPassword,
      role: ROLES.ADMIN,
      phone: '+1 555 010 0001',
    });
  }

  let emp1 = await User.findOne({ email: 'alex.support@supportdesk.local' });
  if (!emp1) {
    emp1 = await User.create({
      name: 'Alex Morgan',
      email: 'alex.support@supportdesk.local',
      password: 'Employee@123',
      role: ROLES.EMPLOYEE,
      phone: '+1 555 010 0101',
    });
  }

  let emp2 = await User.findOne({ email: 'priya.support@supportdesk.local' });
  if (!emp2) {
    emp2 = await User.create({
      name: 'Priya Nair',
      email: 'priya.support@supportdesk.local',
      password: 'Employee@123',
      role: ROLES.EMPLOYEE,
      phone: '+1 555 010 0102',
    });
  }

  let cust1 = await User.findOne({ email: 'customer@supportdesk.local' });
  if (!cust1) {
    cust1 = await User.create({
      name: 'Jordan Lee',
      email: 'customer@supportdesk.local',
      password: 'Customer@123',
      role: ROLES.CUSTOMER,
      phone: '+1 555 010 0201',
    });
  }

  const existingTickets = await Ticket.countDocuments();
  if (existingTickets === 0) {
    const nowMs = Date.now();
    const hours = (h) => new Date(nowMs + h * 60 * 60 * 1000);

    const t1 = await Ticket.create({
      ticketNumber: 'TKT-1001',
      subject: 'Unable to export monthly billing invoice as PDF',
      description:
        'When clicking Download Invoice on the Billing page, the browser opens a blank tab and returns a 502 error.',
      category: 'Billing',
      priority: TICKET_PRIORITY.HIGH,
      status: TICKET_STATUS.IN_PROGRESS,
      createdBy: cust1._id,
      assignedTo: emp1._id,
      tags: ['billing', 'pdf-export'],
      slaDueAt: hours(18),
      firstResponseAt: hours(-2),
    });

    await TicketActivity.insertMany([
      {
        ticket: t1._id,
        performedBy: cust1._id,
        action: ACTIVITY_ACTIONS.TICKET_CREATED,
        newValue: TICKET_STATUS.OPEN,
      },
      {
        ticket: t1._id,
        performedBy: admin._id,
        action: ACTIVITY_ACTIONS.TICKET_ASSIGNED,
        previousValue: 'Unassigned',
        newValue: emp1.name,
      },
      {
        ticket: t1._id,
        performedBy: emp1._id,
        action: ACTIVITY_ACTIONS.STATUS_CHANGED,
        previousValue: TICKET_STATUS.ASSIGNED,
        newValue: TICKET_STATUS.IN_PROGRESS,
      },
    ]);

    await Comment.insertMany([
      {
        ticket: t1._id,
        user: cust1._id,
        message: 'Happens on Chrome 129 and Firefox 131 for invoice #INV-2026-09.',
      },
      {
        ticket: t1._id,
        user: emp1._id,
        message: 'Thank you Jordan! I reproduced the PDF timeout and am checking our invoice worker logs.',
      },
      {
        ticket: t1._id,
        user: emp1._id,
        message: 'Internal note: PDF worker memory limit hit 512MB on invoice #INV-2026-09; increasing heap limit.',
        isInternal: true,
      },
    ]);

    const t2 = await Ticket.create({
      ticketNumber: 'TKT-1002',
      subject: 'Two-factor authentication SMS delayed by 15 minutes',
      description:
        'Login verification codes take over 15 minutes to arrive, causing the OTP code to expire before entry.',
      category: 'Account Issues',
      priority: TICKET_PRIORITY.URGENT,
      status: TICKET_STATUS.OPEN,
      createdBy: cust1._id,
      assignedTo: null,
      tags: ['2fa', 'urgent-fix'],
      slaDueAt: hours(-2),
    });

    await TicketActivity.create({
      ticket: t2._id,
      performedBy: cust1._id,
      action: ACTIVITY_ACTIONS.TICKET_CREATED,
      newValue: TICKET_STATUS.OPEN,
    });

    const t3 = await Ticket.create({
      ticketNumber: 'TKT-1003',
      subject: 'API webhook endpoint returns stale payload after profile update',
      description:
        'After updating customer metadata, the webhook payload still includes the previous phone number.',
      category: 'Technical Support',
      priority: TICKET_PRIORITY.MEDIUM,
      status: TICKET_STATUS.RESOLVED,
      createdBy: cust1._id,
      assignedTo: emp2._id,
      tags: ['webhooks', 'api'],
      slaDueAt: hours(24),
      firstResponseAt: hours(-6),
      resolvedAt: hours(-1),
    });

    await TicketActivity.insertMany([
      {
        ticket: t3._id,
        performedBy: cust1._id,
        action: ACTIVITY_ACTIONS.TICKET_CREATED,
        newValue: TICKET_STATUS.OPEN,
      },
      {
        ticket: t3._id,
        performedBy: admin._id,
        action: ACTIVITY_ACTIONS.TICKET_ASSIGNED,
        previousValue: 'Unassigned',
        newValue: emp2.name,
      },
      {
        ticket: t3._id,
        performedBy: emp2._id,
        action: ACTIVITY_ACTIONS.STATUS_CHANGED,
        previousValue: TICKET_STATUS.ASSIGNED,
        newValue: TICKET_STATUS.IN_PROGRESS,
      },
      {
        ticket: t3._id,
        performedBy: emp2._id,
        action: ACTIVITY_ACTIONS.TICKET_RESOLVED,
        previousValue: TICKET_STATUS.IN_PROGRESS,
        newValue: TICKET_STATUS.RESOLVED,
      },
    ]);

    await Resolution.create({
      ticket: t3._id,
      resolvedBy: emp2._id,
      solution:
        'Cleared the Redis profile cache invalidation hook so webhook events now read fresh user records immediately after updates.',
      resolvedAt: new Date(),
    });

    const t4 = await Ticket.create({
      ticketNumber: 'TKT-1004',
      subject: 'Product defect complaint for order #123456, requesting replacement',
      description:
        'Received hardware unit with a damaged power adapter and missing serial verification sticker.',
      category: 'Product Issues',
      priority: TICKET_PRIORITY.HIGH,
      status: TICKET_STATUS.OPEN,
      createdBy: cust1._id,
      assignedTo: null,
      tags: ['hardware', 'replacement'],
      slaDueAt: hours(20),
    });

    await TicketActivity.create({
      ticket: t4._id,
      performedBy: cust1._id,
      action: ACTIVITY_ACTIONS.TICKET_CREATED,
      newValue: TICKET_STATUS.OPEN,
    });

    const t5 = await Ticket.create({
      ticketNumber: 'TKT-1005',
      subject: 'Single sign-on SAML metadata URL throws certificate warning',
      description:
        'Uploading our Okta IdP XML metadata fails with an expired intermediate certificate error.',
      category: 'Technical Support',
      priority: TICKET_PRIORITY.MEDIUM,
      status: TICKET_STATUS.ASSIGNED,
      createdBy: cust1._id,
      assignedTo: emp1._id,
      tags: ['sso', 'saml'],
      slaDueAt: hours(36),
    });

    await TicketActivity.insertMany([
      {
        ticket: t5._id,
        performedBy: cust1._id,
        action: ACTIVITY_ACTIONS.TICKET_CREATED,
        newValue: TICKET_STATUS.OPEN,
      },
      {
        ticket: t5._id,
        performedBy: admin._id,
        action: ACTIVITY_ACTIONS.TICKET_ASSIGNED,
        previousValue: 'Unassigned',
        newValue: emp1.name,
      },
    ]);

    const t6 = await Ticket.create({
      ticketNumber: 'TKT-1006',
      subject: 'Question on annual subscription renewal & seat upgrade pricing',
      description:
        'We want to add 15 more team seats mid-cycle and confirm prorated billing terms.',
      category: 'General Enquiry',
      priority: TICKET_PRIORITY.LOW,
      status: TICKET_STATUS.CLOSED,
      createdBy: cust1._id,
      assignedTo: emp2._id,
      tags: ['renewal', 'pricing'],
      slaDueAt: hours(48),
      firstResponseAt: hours(-10),
      resolvedAt: hours(-4),
    });

    await TicketActivity.insertMany([
      {
        ticket: t6._id,
        performedBy: cust1._id,
        action: ACTIVITY_ACTIONS.TICKET_CREATED,
        newValue: TICKET_STATUS.OPEN,
      },
      {
        ticket: t6._id,
        performedBy: admin._id,
        action: ACTIVITY_ACTIONS.TICKET_ASSIGNED,
        previousValue: 'Unassigned',
        newValue: emp2.name,
      },
      {
        ticket: t6._id,
        performedBy: emp2._id,
        action: ACTIVITY_ACTIONS.TICKET_RESOLVED,
        previousValue: TICKET_STATUS.ASSIGNED,
        newValue: TICKET_STATUS.RESOLVED,
      },
      {
        ticket: t6._id,
        performedBy: cust1._id,
        action: ACTIVITY_ACTIONS.TICKET_CLOSED,
        previousValue: TICKET_STATUS.RESOLVED,
        newValue: TICKET_STATUS.CLOSED,
      },
    ]);

    await Resolution.create({
      ticket: t6._id,
      resolvedBy: emp2._id,
      solution:
        'Provided prorated seat upgrade quote and enabled self-serve seat adjustment on the customer billing portal.',
      resolvedAt: new Date(),
      status: 'ACCEPTED',
      rating: 5,
      feedback: 'Clear explanation and quick billing update!',
      ratedAt: new Date(),
    });

    await Notification.insertMany([
      {
        recipient: admin._id,
        actor: cust1._id,
        ticket: t2._id,
        type: NOTIFICATION_TYPES.TICKET_CREATED,
        title: `New ticket ${t2.ticketNumber}`,
        message: `${cust1.name} submitted "${t2.subject}" (${t2.priority}).`,
        link: `/admin/tickets/${t2._id}`,
      },
      {
        recipient: emp1._id,
        actor: admin._id,
        ticket: t1._id,
        type: NOTIFICATION_TYPES.TICKET_ASSIGNED,
        title: `Assigned: ${t1.ticketNumber}`,
        message: `${admin.name} assigned "${t1.subject}" to you.`,
        link: `/employee/tickets/${t1._id}`,
      },
      {
        recipient: cust1._id,
        actor: emp2._id,
        ticket: t3._id,
        type: NOTIFICATION_TYPES.TICKET_RESOLVED,
        title: `Resolution submitted: ${t3.ticketNumber}`,
        message: `${emp2.name} marked "${t3.subject}" as resolved.`,
        link: `/customer/tickets/${t3._id}`,
      },
    ]);
  }

  return { admin, emp1, emp2, cust1 };
}

if (require.main === module) {
  seedDatabase({ connect: true })
    .then(async () => {
      console.log('Database seeded successfully.');
      await disconnectDB();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Seeding failed:', err);
      await disconnectDB();
      process.exit(1);
    });
}

module.exports = { seedDatabase };
