process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_integration_suite_32';

const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const Comment = require('../models/Comment');
const Resolution = require('../models/Resolution');
const Ticket = require('../models/Ticket');
const TicketActivity = require('../models/TicketActivity');
const User = require('../models/User');
const { ROLES, TICKET_STATUS } = require('../utils/constants');

let mongoServer;
let adminToken;
let employeeToken;
let otherEmployeeToken;
let customerToken;
let otherCustomerToken;

let employeeId;
let otherEmployeeId;
let customerTicketId;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  await User.create({
    name: 'Admin User',
    email: 'admin@test.local',
    password: 'Password123!',
    role: ROLES.ADMIN,
  });

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@test.local', password: 'Password123!' });
  adminToken = adminLogin.body.data.token;
});

after(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Customer Support Ticket Management System - End-to-End API Workflows', () => {
  it('1. Customer registers (role escalation blocked) and logs in', async () => {
    const registerRes = await request(app).post('/api/auth/register').send({
      name: 'Alice Customer',
      email: 'alice@test.local',
      password: 'Password123!',
      phone: '+1 555 200 1000',
      role: 'admin',
    });

    assert.equal(registerRes.status, 201);
    assert.equal(registerRes.body.success, true);
    assert.equal(registerRes.body.data.user.role, ROLES.CUSTOMER);
    assert.equal(registerRes.body.data.user.password, undefined);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'alice@test.local',
      password: 'Password123!',
    });

    assert.equal(loginRes.status, 200);
    customerToken = loginRes.body.data.token;
    assert.ok(customerToken);

    const regOther = await request(app).post('/api/auth/register').send({
      name: 'Bob Customer',
      email: 'bob@test.local',
      password: 'Password123!',
    });
    otherCustomerToken = regOther.body.data.token;
  });

  it('1b. Admin creates two Support Employee accounts and logs them in', async () => {
    const emp1Res = await request(app)
      .post('/api/users/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Sarah Agent',
        email: 'sarah@test.local',
        password: 'Password123!',
      });

    assert.equal(emp1Res.status, 201);
    employeeId = emp1Res.body.data.employee._id;

    const emp2Res = await request(app)
      .post('/api/users/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Mark Agent',
        email: 'mark@test.local',
        password: 'Password123!',
      });
    assert.equal(emp2Res.status, 201);
    otherEmployeeId = emp2Res.body.data.employee._id;

    const emp1Login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'sarah@test.local', password: 'Password123!' });
    employeeToken = emp1Login.body.data.token;

    const emp2Login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'mark@test.local', password: 'Password123!' });
    otherEmployeeToken = emp2Login.body.data.token;
  });

  it('2 & 3. Customer creates ticket, receives unique TKT-1001, and ticket persists in MongoDB', async () => {
    const createRes = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        subject: 'Cannot reset password on portal',
        description: 'Password reset link returns 404 error immediately after clicking.',
        category: 'Account Issues',
        priority: 'HIGH',
      });

    assert.equal(createRes.status, 201);
    const created = createRes.body.data.ticket;
    assert.equal(created.ticketNumber, 'TKT-1001');
    assert.equal(created.status, TICKET_STATUS.OPEN);
    customerTicketId = created._id;

    const dbTicket = await Ticket.findById(customerTicketId);
    assert.ok(dbTicket);
    assert.equal(dbTicket.ticketNumber, 'TKT-1001');
  });

  it('4 & 5. Admin sees all tickets and assigns TKT-1001 to employee -> status becomes ASSIGNED', async () => {
    const listRes = await request(app)
      .get('/api/tickets')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.tickets.length, 1);

    const assignRes = await request(app)
      .put(`/api/tickets/${customerTicketId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedTo: employeeId });

    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.body.data.ticket.status, TICKET_STATUS.ASSIGNED);
    assert.equal(assignRes.body.data.ticket.assignedTo._id, employeeId);

    const sameAssignRes = await request(app)
      .put(`/api/tickets/${customerTicketId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedTo: employeeId });
    assert.equal(sameAssignRes.status, 400);
  });

  it('6 & 7. Assigned employee sees ticket and updates status to IN_PROGRESS; unassigned employee blocked', async () => {
    const empList = await request(app)
      .get('/api/tickets')
      .set('Authorization', `Bearer ${employeeToken}`);
    assert.equal(empList.status, 200);
    assert.equal(empList.body.data.tickets.length, 1);

    const otherList = await request(app)
      .get('/api/tickets')
      .set('Authorization', `Bearer ${otherEmployeeToken}`);
    assert.equal(otherList.status, 200);
    assert.equal(otherList.body.data.tickets.length, 0);

    const forbiddenAccess = await request(app)
      .get(`/api/tickets/${customerTicketId}`)
      .set('Authorization', `Bearer ${otherEmployeeToken}`);
    assert.equal(forbiddenAccess.status, 403);

    const statusRes = await request(app)
      .put(`/api/tickets/${customerTicketId}/status`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ status: TICKET_STATUS.IN_PROGRESS });

    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.data.ticket.status, TICKET_STATUS.IN_PROGRESS);
  });

  it('8. Customer and employee exchange comments', async () => {
    const empComment = await request(app)
      .post(`/api/tickets/${customerTicketId}/comments`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ message: 'Investigating your password reset token issue now.' });
    assert.equal(empComment.status, 201);

    const custComment = await request(app)
      .post(`/api/tickets/${customerTicketId}/comments`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ message: 'Thank you, let me know when to retry.' });
    assert.equal(custComment.status, 201);

    const threadRes = await request(app)
      .get(`/api/tickets/${customerTicketId}/comments`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(threadRes.status, 200);
    assert.equal(threadRes.body.data.comments.length, 2);
  });

  it('9 & 10. Employee submits resolution -> RESOLVED; Customer closes -> CLOSED', async () => {
    const resolveRes = await request(app)
      .post(`/api/tickets/${customerTicketId}/resolve`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        solution: 'Fixed email template link encoding and regenerated token handler.',
      });

    assert.equal(resolveRes.status, 201);
    assert.equal(resolveRes.body.data.ticket.status, TICKET_STATUS.RESOLVED);
    assert.ok(resolveRes.body.data.resolution._id);

    const closeRes = await request(app)
      .post(`/api/tickets/${customerTicketId}/close`)
      .set('Authorization', `Bearer ${customerToken}`);

    assert.equal(closeRes.status, 200);
    assert.equal(closeRes.body.data.ticket.status, TICKET_STATUS.CLOSED);

    const commentAfterClose = await request(app)
      .post(`/api/tickets/${customerTicketId}/comments`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ message: 'Trying to comment after close' });
    assert.equal(commentAfterClose.status, 400);

    const activities = await TicketActivity.find({ ticket: customerTicketId }).lean();
    assert.ok(activities.length >= 6);
    const resolutionDoc = await Resolution.findOne({ ticket: customerTicketId }).lean();
    assert.ok(resolutionDoc);
    const commentsCount = await Comment.countDocuments({ ticket: customerTicketId });
    assert.equal(commentsCount, 2);
  });

  it('11. Unauthorized users cannot access restricted resources', async () => {
    const noToken = await request(app).get('/api/tickets');
    assert.equal(noToken.status, 401);

    const customerAdminDash = await request(app)
      .get('/api/dashboard/admin')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(customerAdminDash.status, 403);

    const customerAssign = await request(app)
      .put(`/api/tickets/${customerTicketId}/assign`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ assignedTo: otherEmployeeId });
    assert.equal(customerAssign.status, 403);

    const otherCustomerView = await request(app)
      .get(`/api/tickets/${customerTicketId}`)
      .set('Authorization', `Bearer ${otherCustomerToken}`);
    assert.equal(otherCustomerView.status, 403);

    const employeeCreateEmp = await request(app)
      .post('/api/users/employees')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        name: 'Rogue',
        email: 'rogue@test.local',
        password: 'Password123!',
      });
    assert.equal(employeeCreateEmp.status, 403);
  });

  it('12. Invalid requests return proper error codes and messages', async () => {
    const badTicket = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        subject: 'Hi',
        description: 'Short',
        category: 'InvalidCategory',
      });
    assert.equal(badTicket.status, 400);
    assert.equal(badTicket.body.success, false);

    const badObjectId = await request(app)
      .get('/api/tickets/not-a-valid-id')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(badObjectId.status, 400);

    const missingTicket = await request(app)
      .get('/api/tickets/507f1f77bcf86cd799439011')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(missingTicket.status, 404);

    const duplicateReg = await request(app).post('/api/auth/register').send({
      name: 'Alice Duplicate',
      email: 'alice@test.local',
      password: 'Password123!',
    });
    assert.equal(duplicateReg.status, 409);

    const dottedEmailReg = await request(app).post('/api/auth/register').send({
      name: 'Dotted Email User',
      email: 'first.last@gmail.com',
      password: 'Password123!',
    });
    assert.equal(dottedEmailReg.status, 201);
    assert.equal(dottedEmailReg.body.data.user.email, 'first.last@gmail.com');

    const badAssigneeFilter = await request(app)
      .get('/api/tickets?assignedTo=invalid-id')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(badAssigneeFilter.status, 400);

    const multiStatusFilter = await request(app)
      .get('/api/tickets?status=RESOLVED,CLOSED')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(multiStatusFilter.status, 200);
    assert.equal(multiStatusFilter.body.data.tickets.length, 1);

    const dashCustomer = await request(app)
      .get('/api/dashboard/customer')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(dashCustomer.status, 200);
    assert.equal(dashCustomer.body.data.stats.closed, 1);

    const dashAdmin = await request(app)
      .get('/api/dashboard/admin')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(dashAdmin.status, 200);
    assert.equal(dashAdmin.body.data.stats.totalTickets, 1);
    assert.equal(dashAdmin.body.data.stats.totalEmployees, 2);
  });
});
