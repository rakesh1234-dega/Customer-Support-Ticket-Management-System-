process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_phase4_suite_32';

const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const Notification = require('../models/Notification');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const { NOTIFICATION_TYPES, ROLES } = require('../utils/constants');

let mongoServer;
let adminToken;
let emp1Token;
let emp2Token;
let customerToken;

let emp1Id;
let emp2Id;
let ticketId;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  await User.create({
    name: 'Phase4 Admin',
    email: 'p4admin@test.local',
    password: 'Password123!',
    role: ROLES.ADMIN,
  });

  adminToken = (
    await request(app)
      .post('/api/auth/login')
      .send({ email: 'p4admin@test.local', password: 'Password123!' })
  ).body.data.token;

  emp1Id = (
    await request(app)
      .post('/api/users/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Agent One', email: 'emp1@p4.local', password: 'Password123!' })
  ).body.data.employee._id;

  emp2Id = (
    await request(app)
      .post('/api/users/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Agent Two', email: 'emp2@p4.local', password: 'Password123!' })
  ).body.data.employee._id;

  emp1Token = (
    await request(app).post('/api/auth/login').send({ email: 'emp1@p4.local', password: 'Password123!' })
  ).body.data.token;
  emp2Token = (
    await request(app).post('/api/auth/login').send({ email: 'emp2@p4.local', password: 'Password123!' })
  ).body.data.token;

  customerToken = (
    await request(app).post('/api/auth/register').send({
      name: 'Sam Customer',
      email: 'cust@p4.local',
      password: 'Password123!',
    })
  ).body.data.token;
});

after(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Phase 4 - Role-Based In-App Notifications & Polling', () => {
  it('1. Ticket creation notifies Admins with /admin/tickets/:id link', async () => {
    const createRes = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        subject: 'Invoice tax calculation incorrect',
        description: 'Need correction for monthly subscription invoice tax rate.',
        category: 'Billing',
        priority: 'HIGH',
      });
    assert.equal(createRes.status, 201);
    ticketId = createRes.body.data.ticket._id;

    const adminNotifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminNotifs.status, 200);
    assert.equal(adminNotifs.body.data.unreadCount, 1);
    assert.equal(adminNotifs.body.data.notifications[0].type, NOTIFICATION_TYPES.TICKET_CREATED);
    assert.equal(adminNotifs.body.data.notifications[0].link, `/admin/tickets/${ticketId}`);

    const custNotifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(custNotifs.body.data.unreadCount, 0);
  });

  it('2. Assignment & SLA update notify assigned Employee and Customer with role links', async () => {
    const assignRes = await request(app)
      .put(`/api/tickets/${ticketId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedTo: emp1Id });
    assert.equal(assignRes.status, 200);

    const empNotifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${emp1Token}`);
    assert.equal(empNotifs.body.data.unreadCount, 1);
    assert.equal(empNotifs.body.data.notifications[0].type, NOTIFICATION_TYPES.TICKET_ASSIGNED);
    assert.equal(empNotifs.body.data.notifications[0].link, `/employee/tickets/${ticketId}`);

    const custNotifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(custNotifs.body.data.unreadCount, 1);
    assert.equal(custNotifs.body.data.notifications[0].link, `/customer/tickets/${ticketId}`);

    const pastIso = new Date(Date.now() - 3600 * 1000).toISOString();
    const slaRes = await request(app)
      .put(`/api/tickets/${ticketId}/sla`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ slaDueAt: pastIso });
    assert.equal(slaRes.status, 200);

    // Polling employee notifications generates overdue alert once + includes SLA_UPDATED
    const empAfterSla = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${emp1Token}`);
    const overdueMatches = empAfterSla.body.data.notifications.filter(
      (n) => n.type === NOTIFICATION_TYPES.SLA_OVERDUE
    );
    assert.equal(overdueMatches.length, 1);
    assert.ok(
      empAfterSla.body.data.notifications.some((n) => n.type === NOTIFICATION_TYPES.SLA_UPDATED)
    );

    // Re-polling does not duplicate SLA_OVERDUE
    const empPollAgain = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${emp1Token}`);
    assert.equal(
      empPollAgain.body.data.notifications.filter((n) => n.type === NOTIFICATION_TYPES.SLA_OVERDUE).length,
      1
    );

    // Customer does NOT receive SLA_OVERDUE alerts
    const custAfterSla = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(
      custAfterSla.body.data.notifications.some((n) => n.type === NOTIFICATION_TYPES.SLA_OVERDUE),
      false
    );
  });

  it('3. Comments & internal @mentions never notify customers about internal notes', async () => {
    const custUnreadBefore = (
      await request(app).get('/api/notifications').set('Authorization', `Bearer ${customerToken}`)
    ).body.data.unreadCount;

    // Internal note with @emp2 mention
    const internalRes = await request(app)
      .post(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({
        message: 'Internal review @Agent Two please check gateway logs.',
        isInternal: true,
        mentions: [emp2Id],
      });
    assert.equal(internalRes.status, 201);

    // Customer unread count MUST NOT change
    const custAfterInternal = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(custAfterInternal.body.data.unreadCount, custUnreadBefore);

    // Mentioned emp2 receives MENTION notification
    const emp2Notifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${emp2Token}`);
    assert.equal(emp2Notifs.body.data.notifications[0].type, NOTIFICATION_TYPES.MENTION);

    // Admin receives INTERNAL_NOTE_ADDED
    const adminNotifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.ok(
      adminNotifs.body.data.notifications.some(
        (n) => n.type === NOTIFICATION_TYPES.INTERNAL_NOTE_ADDED
      )
    );

    // Public reply notifies Customer
    const publicReply = await request(app)
      .post(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({ message: 'We have located the billing tax rate issue.', isInternal: false });
    assert.equal(publicReply.status, 201);

    const custAfterPublic = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(custAfterPublic.body.data.unreadCount, custUnreadBefore + 1);
  });

  it('4. Resolution, rejection, close, reopen & read-state API work with recipient isolation', async () => {
    // Resolve
    await request(app)
      .put(`/api/tickets/${ticketId}/status`)
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({ status: 'IN_PROGRESS' });

    await request(app)
      .post(`/api/tickets/${ticketId}/resolve`)
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({ solution: 'Updated tax calculation rule and issued adjusted invoice.' });

    // Customer rejects, then employee resolves again, customer closes, then reopens
    await request(app)
      .post(`/api/tickets/${ticketId}/reject-resolution`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Revised invoice amount still shows old VAT.' });

    await request(app)
      .post(`/api/tickets/${ticketId}/resolve`)
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({ solution: 'Recalculated VAT and regenerated invoice PDF.' });

    await request(app)
      .post(`/api/tickets/${ticketId}/close`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ rating: 5, feedback: 'Fixed quickly!' });

    await request(app)
      .post(`/api/tickets/${ticketId}/reopen`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Need copy for April too.' });

    const empList = await request(app)
      .get('/api/notifications?limit=30')
      .set('Authorization', `Bearer ${emp1Token}`);
    const empTypes = new Set(empList.body.data.notifications.map((n) => n.type));
    assert.ok(empTypes.has(NOTIFICATION_TYPES.RESOLUTION_REJECTED));
    assert.ok(empTypes.has(NOTIFICATION_TYPES.TICKET_CLOSED));
    assert.ok(empTypes.has(NOTIFICATION_TYPES.TICKET_REOPENED));

    // Customer cannot mark employee's notification as read
    const empNotifId = empList.body.data.notifications[0]._id;
    const crossRead = await request(app)
      .patch(`/api/notifications/${empNotifId}/read`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(crossRead.status, 404);

    // Employee marks one read, then marks all read
    const singleRead = await request(app)
      .patch(`/api/notifications/${empNotifId}/read`)
      .set('Authorization', `Bearer ${emp1Token}`);
    assert.equal(singleRead.status, 200);
    assert.equal(singleRead.body.data.notification.isRead, true);

    const markAll = await request(app)
      .patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${emp1Token}`);
    assert.equal(markAll.status, 200);
    assert.equal(markAll.body.data.unreadCount, 0);

    const unreadCountAfter = await Notification.countDocuments({ recipient: emp1Id, isRead: false });
    assert.equal(unreadCountAfter, 0);
  });
});
