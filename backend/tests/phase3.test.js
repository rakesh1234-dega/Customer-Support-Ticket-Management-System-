process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_phase3_suite_32';

const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const { backfillMissingSlaDates } = require('../services/ticketService');
const { ROLES, TICKET_STATUS } = require('../utils/constants');

let mongoServer;
let adminToken;
let emp1Token;
let emp2Token;
let customerToken;

let emp1Id;
let emp2Id;
let tUrgentId;
let tLowId;
let tHighId;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  await User.create({
    name: 'Phase3 Admin',
    email: 'p3admin@test.local',
    password: 'Password123!',
    role: ROLES.ADMIN,
  });

  adminToken = (
    await request(app)
      .post('/api/auth/login')
      .send({ email: 'p3admin@test.local', password: 'Password123!' })
  ).body.data.token;

  emp1Id = (
    await request(app)
      .post('/api/users/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Alice Agent', email: 'emp1@p3.local', password: 'Password123!' })
  ).body.data.employee._id;

  emp2Id = (
    await request(app)
      .post('/api/users/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Bob Specialist', email: 'emp2@p3.local', password: 'Password123!' })
  ).body.data.employee._id;

  emp1Token = (
    await request(app).post('/api/auth/login').send({ email: 'emp1@p3.local', password: 'Password123!' })
  ).body.data.token;
  emp2Token = (
    await request(app).post('/api/auth/login').send({ email: 'emp2@p3.local', password: 'Password123!' })
  ).body.data.token;

  customerToken = (
    await request(app).post('/api/auth/register').send({
      name: 'Charlie Customer',
      email: 'cust@p3.local',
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

describe('Phase 3 - Dynamic Settings, SLA, Tags, Watchers, @Mentions, Date Filter, Sorting & Bulk Actions', () => {
  it('1. Admin manages dynamic categories & SLA hours; non-admins blocked from updating', async () => {
    const custRead = await request(app)
      .get('/api/settings')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(custRead.status, 200);
    assert.ok(custRead.body.data.settings.categories.includes('Billing'));

    const custWrite = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ categories: ['Hacked'] });
    assert.equal(custWrite.status, 403);

    const adminUpdate = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        categories: ['Billing', 'Technical Support', 'Security'],
        slaHoursByPriority: { URGENT: 2, HIGH: 12, MEDIUM: 24, LOW: 48 },
      });
    assert.equal(adminUpdate.status, 200);
    assert.equal(adminUpdate.body.data.settings.categories.includes('Security'), true);
    assert.equal(adminUpdate.body.data.settings.slaHoursByPriority.URGENT, 2);
  });

  it('2. Creates tickets with dynamic categories, normalized tags, and priority-based SLA due dates', async () => {
    const invalidCat = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        subject: 'Old removed category check',
        description: 'Categories removed by admin should be rejected cleanly.',
        category: 'General Enquiry',
      });
    assert.equal(invalidCat.status, 400);

    const r1 = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        subject: 'Security token leak report',
        description: 'Testing dynamic category, tags normalization, and 2h SLA for Urgent.',
        category: 'Security',
        priority: 'URGENT',
        tags: ['#Security', 'Urgent Fix', 'api'],
      });
    assert.equal(r1.status, 201);
    tUrgentId = r1.body.data.ticket._id;
    assert.deepEqual(r1.body.data.ticket.tags, ['security', 'urgent-fix', 'api']);
    const urgentDiffHours =
      (new Date(r1.body.data.ticket.slaDueAt) - new Date(r1.body.data.ticket.createdAt)) / 3600000;
    assert.ok(Math.abs(urgentDiffHours - 2) < 0.1);

    const r2 = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        subject: 'Low priority billing enquiry',
        description: 'Testing low priority SLA and sorting order.',
        category: 'Billing',
        priority: 'LOW',
        tags: 'billing, invoice',
      });
    assert.equal(r2.status, 201);
    tLowId = r2.body.data.ticket._id;

    const r3 = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        subject: 'High priority app crash',
        description: 'Testing high priority SLA and manual SLA override.',
        category: 'Technical Support',
        priority: 'HIGH',
        tags: ['crash'],
      });
    assert.equal(r3.status, 201);
    tHighId = r3.body.data.ticket._id;
  });

  it('3. Supports SLA manual override, overdue filtering, and priority/SLA sorting + date range filtering', async () => {
    // Assign tHighId to emp1 and override SLA into the past -> overdue!
    await request(app)
      .put(`/api/tickets/${tHighId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedTo: emp1Id });

    const pastIso = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
    const empSlaAttempt = await request(app)
      .put(`/api/tickets/${tHighId}/sla`)
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({ slaDueAt: pastIso });
    assert.equal(empSlaAttempt.status, 403);

    const slaOverride = await request(app)
      .put(`/api/tickets/${tHighId}/sla`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ slaDueAt: pastIso });
    assert.equal(slaOverride.status, 200);
    assert.equal(slaOverride.body.data.ticket.slaOverridden, true);

    // Activity timeline is restricted to Admin only
    const [empDetail, custDetail, adminDetail] = await Promise.all([
      request(app).get(`/api/tickets/${tHighId}`).set('Authorization', `Bearer ${emp1Token}`),
      request(app).get(`/api/tickets/${tHighId}`).set('Authorization', `Bearer ${customerToken}`),
      request(app).get(`/api/tickets/${tHighId}`).set('Authorization', `Bearer ${adminToken}`),
    ]);
    assert.equal(empDetail.body.data.activities.length, 0);
    assert.equal(custDetail.body.data.activities.length, 0);
    assert.ok(adminDetail.body.data.activities.length > 0);

    const overdueRes = await request(app)
      .get('/api/tickets?overdue=true')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(overdueRes.status, 200);
    assert.equal(overdueRes.body.data.tickets.length, 1);
    assert.equal(overdueRes.body.data.tickets[0]._id, tHighId);

    const adminDash = await request(app)
      .get('/api/dashboard/admin')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminDash.body.data.stats.overdueCount, 1);

    // Sort by priority desc -> URGENT (4), HIGH (3), LOW (1)
    const prioDesc = await request(app)
      .get('/api/tickets?sortBy=priority&sortOrder=desc')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(prioDesc.status, 200);
    assert.deepEqual(
      prioDesc.body.data.tickets.map((t) => t.priority),
      ['URGENT', 'HIGH', 'LOW']
    );

    // Tag filter
    const tagRes = await request(app)
      .get('/api/tickets?tag=billing')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(tagRes.body.data.tickets.length, 1);
    assert.equal(tagRes.body.data.tickets[0]._id, tLowId);

    // Date filter (today includes all 3, future dateFrom returns 0)
    const todayStr = new Date().toISOString().slice(0, 10);
    const dateMatch = await request(app)
      .get(`/api/tickets?dateFrom=${todayStr}&dateTo=${todayStr}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(dateMatch.body.data.tickets.length, 3);

    const futureMatch = await request(app)
      .get('/api/tickets?dateFrom=2099-01-01')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(futureMatch.body.data.tickets.length, 0);

    // Reset SLA back to auto
    const resetSla = await request(app)
      .put(`/api/tickets/${tHighId}/sla`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ resetToAuto: true });
    assert.equal(resetSla.status, 200);
    assert.equal(resetSla.body.data.ticket.slaOverridden, false);

    // Backfill fills missing SLA deadlines on legacy tickets
    await Ticket.updateOne({ _id: tLowId }, { $set: { slaDueAt: null } });
    const backfilled = await backfillMissingSlaDates();
    assert.equal(backfilled, 1);
    const lowAfterBackfill = await Ticket.findById(tLowId).lean();
    assert.ok(lowAfterBackfill.slaDueAt);
  });

  it('4. Grants access via watchers & @mentions and updates firstResponseAt on staff comment', async () => {
    const mentionList = await request(app)
      .get('/api/users/mentionable')
      .set('Authorization', `Bearer ${emp1Token}`);
    assert.equal(mentionList.status, 200);
    assert.ok(mentionList.body.data.users.some((u) => u._id === emp2Id));

    // emp2 cannot access tHighId yet
    const blockedBefore = await request(app)
      .get(`/api/tickets/${tHighId}`)
      .set('Authorization', `Bearer ${emp2Token}`);
    assert.equal(blockedBefore.status, 403);

    // emp1 posts a comment mentioning emp2 -> auto-adds emp2 as watcher & records firstResponseAt
    const mentionComment = await request(app)
      .post(`/api/tickets/${tHighId}/comments`)
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({
        message: 'Looping in @Bob Specialist for database review.',
        mentions: [emp2Id],
      });
    assert.equal(mentionComment.status, 201);
    assert.equal(mentionComment.body.data.comment.mentions.length, 1);

    const updatedTicket = await Ticket.findById(tHighId).lean();
    assert.ok(updatedTicket.firstResponseAt);

    // Now emp2 CAN read tHighId and sees it in GET /api/tickets
    const allowedAfter = await request(app)
      .get(`/api/tickets/${tHighId}`)
      .set('Authorization', `Bearer ${emp2Token}`);
    assert.equal(allowedAfter.status, 200);

    const emp2Queue = await request(app)
      .get('/api/tickets')
      .set('Authorization', `Bearer ${emp2Token}`);
    assert.equal(emp2Queue.body.data.tickets.length, 1);

    // emp2 unfollows
    const unfollow = await request(app)
      .delete(`/api/tickets/${tHighId}/watchers`)
      .set('Authorization', `Bearer ${emp2Token}`);
    assert.equal(unfollow.status, 200);

    const blockedAfterUnfollow = await request(app)
      .get(`/api/tickets/${tHighId}`)
      .set('Authorization', `Bearer ${emp2Token}`);
    assert.equal(blockedAfterUnfollow.status, 403);
  });

  it('5. Admin runs bulk actions (assign, priority, addTags, softDelete) and non-admins are blocked', async () => {
    const custBulk = await request(app)
      .post('/api/tickets/bulk')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ ticketIds: [tUrgentId, tLowId], action: 'priority', value: 'HIGH' });
    assert.equal(custBulk.status, 403);

    const bulkAssign = await request(app)
      .post('/api/tickets/bulk')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketIds: [tUrgentId, tLowId], action: 'assign', value: emp2Id });
    assert.equal(bulkAssign.status, 200);
    assert.equal(bulkAssign.body.data.updatedCount, 2);

    const bulkTags = await request(app)
      .post('/api/tickets/bulk')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketIds: [tUrgentId, tLowId], action: 'addTags', value: 'q4-review, escalated' });
    assert.equal(bulkTags.status, 200);
    assert.equal(bulkTags.body.data.updatedCount, 2);

    const tLowAfter = await Ticket.findById(tLowId).lean();
    assert.equal(tLowAfter.status, TICKET_STATUS.ASSIGNED);
    assert.ok(tLowAfter.tags.includes('q4-review'));
    assert.ok(tLowAfter.tags.includes('escalated'));

    const bulkDelete = await request(app)
      .post('/api/tickets/bulk')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketIds: [tLowId], action: 'softDelete' });
    assert.equal(bulkDelete.status, 200);
    assert.equal(bulkDelete.body.data.updatedCount, 1);

    const activeRemaining = await Ticket.countDocuments({ isDeleted: { $ne: true } });
    assert.equal(activeRemaining, 2);
  });
});
