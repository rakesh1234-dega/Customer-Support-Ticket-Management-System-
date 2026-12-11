process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_phase2_suite_32';

const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const Comment = require('../models/Comment');
const Resolution = require('../models/Resolution');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const { ROLES, TICKET_STATUS } = require('../utils/constants');

let mongoServer;
let adminToken;
let employeeToken;
let otherEmployeeToken;
let customerToken;
let otherCustomerToken;

let employeeId;
let ticketId;
let reopenedTicketId;

const PNG_SAMPLE = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);
const PDF_SAMPLE = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n', 'utf8');

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  await User.create({
    name: 'Phase2 Admin',
    email: 'p2admin@test.local',
    password: 'Password123!',
    role: ROLES.ADMIN,
  });

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'p2admin@test.local', password: 'Password123!' });
  adminToken = adminLogin.body.data.token;

  const emp1 = await request(app)
    .post('/api/users/employees')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Emp One', email: 'emp1@p2.local', password: 'Password123!' });
  employeeId = emp1.body.data.employee._id;

  const emp2 = await request(app)
    .post('/api/users/employees')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Emp Two', email: 'emp2@p2.local', password: 'Password123!' });
  assert.equal(emp2.status, 201);

  employeeToken = (
    await request(app).post('/api/auth/login').send({ email: 'emp1@p2.local', password: 'Password123!' })
  ).body.data.token;
  otherEmployeeToken = (
    await request(app).post('/api/auth/login').send({ email: 'emp2@p2.local', password: 'Password123!' })
  ).body.data.token;

  const cust1 = await request(app).post('/api/auth/register').send({
    name: 'Cust One',
    email: 'cust1@p2.local',
    password: 'Password123!',
  });
  customerToken = cust1.body.data.token;

  const cust2 = await request(app).post('/api/auth/register').send({
    name: 'Cust Two',
    email: 'cust2@p2.local',
    password: 'Password123!',
  });
  otherCustomerToken = cust2.body.data.token;
});

after(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Phase 2 - Reject Resolution, Reopen, Rating, Internal Notes, Edit/Delete Comments & GridFS Attachments', () => {
  it('1. Creates ticket with GridFS attachment, enforces MIME validation, and controls download RBAC', async () => {
    const badMime = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${customerToken}`)
      .field('subject', 'Invalid attachment test')
      .field('description', 'Uploading a disallowed text file should fail cleanly.')
      .field('category', 'Technical Support')
      .attach('attachments', Buffer.from('hello'), {
        filename: 'script.txt',
        contentType: 'text/plain',
      });
    assert.equal(badMime.status, 400);

    const createRes = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${customerToken}`)
      .field('subject', 'Checkout screenshot & invoice PDF issue')
      .field('description', 'Attached screenshot PNG of the error and invoice PDF.')
      .field('category', 'Billing')
      .field('priority', 'HIGH')
      .attach('attachments', PNG_SAMPLE, { filename: 'error.png', contentType: 'image/png' })
      .attach('attachments', PDF_SAMPLE, { filename: 'invoice.pdf', contentType: 'application/pdf' });

    assert.equal(createRes.status, 201);
    const created = createRes.body.data.ticket;
    ticketId = created._id;
    assert.equal(created.attachments.length, 2);

    const pngFileId = created.attachments[0].fileId;
    const pdfFileId = created.attachments[1].fileId;

    // Owner can download PNG
    const ownerDl = await request(app)
      .get(`/api/attachments/${pngFileId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(ownerDl.status, 200);
    assert.equal(ownerDl.headers['content-type'], 'image/png');
    assert.equal(Buffer.compare(ownerDl.body, PNG_SAMPLE), 0);

    // Other customer blocked
    const otherCustDl = await request(app)
      .get(`/api/attachments/${pdfFileId}`)
      .set('Authorization', `Bearer ${otherCustomerToken}`);
    assert.equal(otherCustDl.status, 403);

    // Assign ticket to Emp One
    await request(app)
      .put(`/api/tickets/${ticketId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedTo: employeeId });

    // Assigned employee can download PDF
    const empDl = await request(app)
      .get(`/api/attachments/${pdfFileId}`)
      .set('Authorization', `Bearer ${employeeToken}`);
    assert.equal(empDl.status, 200);
    assert.equal(empDl.headers['content-type'], 'application/pdf');

    // Unassigned employee blocked
    const otherEmpDl = await request(app)
      .get(`/api/attachments/${pdfFileId}`)
      .set('Authorization', `Bearer ${otherEmployeeToken}`);
    assert.equal(otherEmpDl.status, 403);

    // Standalone attachment upload & removal
    const extraUpload = await request(app)
      .post(`/api/tickets/${ticketId}/attachments`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .attach('attachments', PNG_SAMPLE, { filename: 'agent-diag.png', contentType: 'image/png' });
    assert.equal(extraUpload.status, 201);
    const extraFileId = extraUpload.body.data.attachments[0].fileId;

    const custRemoveEmpFile = await request(app)
      .delete(`/api/tickets/${ticketId}/attachments/${extraFileId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(custRemoveEmpFile.status, 403);

    const empRemoveOwn = await request(app)
      .delete(`/api/tickets/${ticketId}/attachments/${extraFileId}`)
      .set('Authorization', `Bearer ${employeeToken}`);
    assert.equal(empRemoveOwn.status, 200);

    const deletedDownload = await request(app)
      .get(`/api/attachments/${extraFileId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(deletedDownload.status, 404);
  });

  it('2. Supports internal team notes (hidden from customer + internal attachment RBAC) and comment edit/soft-delete', async () => {
    const custInternalAttempt = await request(app)
      .post(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ message: 'Trying internal note', isInternal: true });
    assert.equal(custInternalAttempt.status, 403);

    const publicReply = await request(app)
      .post(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ message: 'Initial customer comment' });
    assert.equal(publicReply.status, 201);
    const custCommentId = publicReply.body.data.comment._id;

    // Internal team note with attachment
    const internalNote = await request(app)
      .post(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .field('message', 'Internal debug findings from server logs.')
      .field('isInternal', 'true')
      .attach('attachments', PNG_SAMPLE, { filename: 'internal-trace.png', contentType: 'image/png' });
    assert.equal(internalNote.status, 201);
    const internalFileId = internalNote.body.data.comment.attachments[0].fileId;

    // Customer cannot see internal note or download its internal attachment
    const custComments = await request(app)
      .get(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(custComments.body.data.comments.length, 1);

    const custInternalFile = await request(app)
      .get(`/api/attachments/${internalFileId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(custInternalFile.status, 403);

    // Employee & Admin see both comments and can download internal attachment
    const empComments = await request(app)
      .get(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${employeeToken}`);
    assert.equal(empComments.body.data.comments.length, 2);

    const empInternalFile = await request(app)
      .get(`/api/attachments/${internalFileId}`)
      .set('Authorization', `Bearer ${employeeToken}`);
    assert.equal(empInternalFile.status, 200);

    // Customer activity timeline excludes internal comment activity
    const custDetail = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    const hasInternalActivity = custDetail.body.data.activities.some((a) => a.isInternal);
    assert.equal(hasInternalActivity, false);

    // Edit comment: other user blocked, author succeeds
    const empEditCust = await request(app)
      .put(`/api/tickets/${ticketId}/comments/${custCommentId}`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ message: 'Tampered' });
    assert.equal(empEditCust.status, 403);

    const custEditOwn = await request(app)
      .put(`/api/tickets/${ticketId}/comments/${custCommentId}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ message: 'Updated customer comment with extra details' });
    assert.equal(custEditOwn.status, 200);
    assert.ok(custEditOwn.body.data.comment.editedAt);

    // Soft-delete comment preserves DB record
    const custDeleteOwn = await request(app)
      .delete(`/api/tickets/${ticketId}/comments/${custCommentId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(custDeleteOwn.status, 200);

    const afterDelete = await request(app)
      .get(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(afterDelete.body.data.comments.length, 0);

    const dbComment = await Comment.findById(custCommentId).lean();
    assert.equal(dbComment.isDeleted, true);
  });

  it('3. Supports resolution rejection, revised resolution, close with 1-5 rating, and ticket reopen', async () => {
    const firstResolve = await request(app)
      .post(`/api/tickets/${ticketId}/resolve`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ solution: 'Attempted first fix by clearing billing cache.' });
    assert.equal(firstResolve.status, 201);
    assert.equal(firstResolve.body.data.ticket.status, TICKET_STATUS.RESOLVED);

    // Customer rejects resolution -> IN_PROGRESS + archived in history
    const rejectRes = await request(app)
      .post(`/api/tickets/${ticketId}/reject-resolution`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'PDF invoice download still returns 502 gateway error.' });
    assert.equal(rejectRes.status, 200);
    assert.equal(rejectRes.body.data.ticket.status, TICKET_STATUS.IN_PROGRESS);
    assert.equal(rejectRes.body.data.resolution.status, 'REJECTED');
    assert.equal(rejectRes.body.data.resolution.history.length, 1);

    // Employee submits revised resolution -> RESOLVED
    const secondResolve = await request(app)
      .post(`/api/tickets/${ticketId}/resolve`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ solution: 'Increased PDF worker timeout and verified download succeeds.' });
    assert.equal(secondResolve.status, 201);
    assert.equal(secondResolve.body.data.ticket.status, TICKET_STATUS.RESOLVED);
    assert.equal(secondResolve.body.data.resolution.status, 'SUBMITTED');
    assert.equal(secondResolve.body.data.resolution.history.length, 1);

    // Customer closes with 5-star rating & feedback
    const closeRes = await request(app)
      .post(`/api/tickets/${ticketId}/close`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ rating: 5, feedback: 'Resolved cleanly after the worker timeout fix!' });
    assert.equal(closeRes.status, 200);
    assert.equal(closeRes.body.data.ticket.status, TICKET_STATUS.CLOSED);
    assert.equal(closeRes.body.data.resolution.status, 'ACCEPTED');
    assert.equal(closeRes.body.data.resolution.rating, 5);
    assert.equal(
      closeRes.body.data.resolution.feedback,
      'Resolved cleanly after the worker timeout fix!'
    );

    // Customer reopens closed ticket -> IN_PROGRESS, reopenCount incremented
    const reopenRes = await request(app)
      .post(`/api/tickets/${ticketId}/reopen`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Issue reappeared on multi-page invoices.' });
    assert.equal(reopenRes.status, 200);
    assert.equal(reopenRes.body.data.ticket.status, TICKET_STATUS.IN_PROGRESS);
    assert.equal(reopenRes.body.data.ticket.reopenCount, 1);
    assert.equal(reopenRes.body.data.resolution.history.length, 2);

    // Re-resolve, close without rating, then submit standalone rating
    const thirdResolve = await request(app)
      .post(`/api/tickets/${ticketId}/resolve`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ solution: 'Updated streaming buffer for multi-page PDF exports.' });
    assert.equal(thirdResolve.status, 201);

    const closePlain = await request(app)
      .post(`/api/tickets/${ticketId}/close`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(closePlain.status, 200);

    const standaloneRate = await request(app)
      .post(`/api/tickets/${ticketId}/rating`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ rating: 4, feedback: 'Fixed reliably now.' });
    assert.equal(standaloneRate.status, 200);
    assert.equal(standaloneRate.body.data.resolution.rating, 4);

    // Standalone reopen on unassigned/deactivated assignee falls back to OPEN
    const t2Res = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        subject: 'Reopen fallback test ticket',
        description: 'Testing reopening when assigned employee is no longer active.',
        category: 'General Enquiry',
      });
    reopenedTicketId = t2Res.body.data.ticket._id;
    await request(app)
      .put(`/api/tickets/${reopenedTicketId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedTo: employeeId });
    await request(app)
      .post(`/api/tickets/${reopenedTicketId}/resolve`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ solution: 'Initial answer provided for reopen fallback test.' });
    await request(app)
      .post(`/api/tickets/${reopenedTicketId}/close`)
      .set('Authorization', `Bearer ${customerToken}`);

    // Deactivate assigned employee, then Admin reopens -> status becomes OPEN
    await request(app)
      .put(`/api/users/${employeeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });

    const reopenUnassigned = await request(app)
      .post(`/api/tickets/${reopenedTicketId}/reopen`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Reassigning to an active agent.' });
    assert.equal(reopenUnassigned.status, 200);
    assert.equal(reopenUnassigned.body.data.ticket.status, TICKET_STATUS.OPEN);
    assert.equal(reopenUnassigned.body.data.ticket.assignedTo, null);

    const finalRes = await Resolution.findOne({ ticket: ticketId }).lean();
    assert.equal(finalRes.rating, 4);
    const finalTicket = await Ticket.findById(ticketId).lean();
    assert.equal(finalTicket.reopenCount, 1);
  });
});
