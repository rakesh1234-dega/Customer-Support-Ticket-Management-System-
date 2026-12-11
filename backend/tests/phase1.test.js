process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_phase1_suite_32';

const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const Comment = require('../models/Comment');
const Ticket = require('../models/Ticket');
const TicketActivity = require('../models/TicketActivity');
const User = require('../models/User');
const { ROLES } = require('../utils/constants');

let mongoServer;
let adminToken;
let adminId;
let customerToken;
let customerId;
let employeeId;
let ticketId;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const admin = await User.create({
    name: 'Phase1 Admin',
    email: 'p1admin@test.local',
    password: 'Password123!',
    role: ROLES.ADMIN,
  });
  adminId = admin._id.toString();

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'p1admin@test.local', password: 'Password123!' });
  adminToken = adminLogin.body.data.token;
});

after(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Phase 1 - Soft-Delete, Strong Password, Rate Limit, Offline Recovery & Admin User Control', () => {
  it('1. Enforces strong password policy on registration and employee creation', async () => {
    const weakReg = await request(app).post('/api/auth/register').send({
      name: 'Weak User',
      email: 'weak@test.local',
      password: 'password123',
    });
    assert.equal(weakReg.status, 400);

    const strongReg = await request(app).post('/api/auth/register').send({
      name: 'Jane Customer',
      email: 'jane@test.local',
      password: 'Password123!',
    });
    assert.equal(strongReg.status, 201);
    customerToken = strongReg.body.data.token;
    customerId = strongReg.body.data.user._id;

    const weakEmp = await request(app)
      .post('/api/users/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Weak Emp',
        email: 'weakemp@test.local',
        password: 'short',
      });
    assert.equal(weakEmp.status, 400);

    const empRes = await request(app)
      .post('/api/users/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Support Emp',
        email: 'emp1@test.local',
        password: 'Password123!',
      });
    assert.equal(empRes.status, 201);
    employeeId = empRes.body.data.employee._id;
  });

  it('2. Allows authenticated user to change own password and enforces current password check', async () => {
    const wrongCurrent = await request(app)
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        currentPassword: 'WrongPassword1!',
        newPassword: 'NewPassword123!',
      });
    assert.equal(wrongCurrent.status, 400);

    const changeOk = await request(app)
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        currentPassword: 'Password123!',
        newPassword: 'NewPassword123!',
      });
    assert.equal(changeOk.status, 200);

    const loginNew = await request(app)
      .post('/api/auth/login')
      .send({ email: 'jane@test.local', password: 'NewPassword123!' });
    assert.equal(loginNew.status, 200);
    customerToken = loginNew.body.data.token;
  });

  it('3. Supports simple email-based forgot password reset and rejects unknown emails', async () => {
    const unknownEmail = await request(app).post('/api/auth/forgot-password').send({
      email: 'unknown@test.local',
      newPassword: 'ResetPassword1!',
    });
    assert.equal(unknownEmail.status, 404);

    const okReset = await request(app).post('/api/auth/forgot-password').send({
      email: 'jane@test.local',
      newPassword: 'ResetPassword1!',
    });
    assert.equal(okReset.status, 200);

    const loginAfterReset = await request(app)
      .post('/api/auth/login')
      .send({ email: 'jane@test.local', password: 'ResetPassword1!' });
    assert.equal(loginAfterReset.status, 200);
    customerToken = loginAfterReset.body.data.token;

    const empReset = await request(app).post('/api/auth/forgot-password').send({
      email: 'emp1@test.local',
      newPassword: 'EmpResetPass1!',
    });
    assert.equal(empReset.status, 200);
  });

  it('4. Locks account after 5 failed login attempts and supports IP rate limiter', async () => {
    for (let i = 0; i < 4; i += 1) {
      const failRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'emp1@test.local', password: 'WrongPassword1!' });
      assert.equal(failRes.status, 401);
    }

    const fifthFail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'emp1@test.local', password: 'WrongPassword1!' });
    assert.equal(fifthFail.status, 429);

    // Even correct password is blocked while locked
    const lockedLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'emp1@test.local', password: 'EmpResetPass1!' });
    assert.equal(lockedLogin.status, 429);

    // Admin password reset clears lockout
    const adminReset = await request(app)
      .put(`/api/users/${employeeId}/reset-password`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ newPassword: 'EmpUnlocked1!' });
    assert.equal(adminReset.status, 200);

    const unlockedLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'emp1@test.local', password: 'EmpUnlocked1!' });
    assert.equal(unlockedLogin.status, 200);

    // Explicit IP rate limiter verification
    let hitRateLimit = false;
    for (let i = 0; i < 12; i += 1) {
      const res = await request(app)
        .post('/api/auth/login')
        .set('x-test-rate-limit', '1')
        .send({ email: 'nobody@test.local', password: 'WrongPassword1!' });
      if (res.status === 429) {
        hitRateLimit = true;
        break;
      }
    }
    assert.equal(hitRateLimit, true);
  });

  it('5. Admin has full user control (edit email/role, soft-delete, restore, and last-admin protection)', async () => {
    const selfDemote = await request(app)
      .put(`/api/users/${adminId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: ROLES.EMPLOYEE });
    assert.equal(selfDemote.status, 400);

    const editUser = await request(app)
      .put(`/api/users/${employeeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Updated Support Emp',
        email: 'emp1.updated@test.local',
        role: ROLES.EMPLOYEE,
      });
    assert.equal(editUser.status, 200);
    assert.equal(editUser.body.data.user.email, 'emp1.updated@test.local');

    // Soft-delete employee
    const softDel = await request(app)
      .delete(`/api/users/${employeeId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(softDel.status, 200);

    const activeEmps = await request(app)
      .get('/api/users/employees')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(activeEmps.body.data.employees.length, 0);

    const deletedEmps = await request(app)
      .get('/api/users/employees?onlyDeleted=true')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(deletedEmps.body.data.employees.length, 1);

    const loginDeleted = await request(app)
      .post('/api/auth/login')
      .send({ email: 'emp1.updated@test.local', password: 'EmpUnlocked1!' });
    assert.equal(loginDeleted.status, 401);

    // Restore employee
    const restoreRes = await request(app)
      .post(`/api/users/${employeeId}/restore`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(restoreRes.status, 200);
    assert.equal(restoreRes.body.data.user.isDeleted, false);
  });

  it('6. Ticket soft-delete preserves comments/audit history and supports restore without ticketNumber collision', async () => {
    const createRes = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        subject: 'Soft delete verification ticket',
        description: 'Testing that soft delete preserves comments and activities safely.',
        category: 'Technical Support',
        priority: 'HIGH',
      });
    assert.equal(createRes.status, 201);
    ticketId = createRes.body.data.ticket._id;
    assert.equal(createRes.body.data.ticket.ticketNumber, 'TKT-1001');

    const commentRes = await request(app)
      .post(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ message: 'Preserved comment before soft delete.' });
    assert.equal(commentRes.status, 201);

    // Customer soft-deletes OPEN ticket
    const delRes = await request(app)
      .delete(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(delRes.status, 200);

    // Hidden from customer and default admin list
    const custView = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(custView.status, 404);

    const adminList = await request(app)
      .get('/api/tickets')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminList.body.data.tickets.length, 0);

    // Admin Trash shows it and preserves child records
    const trashList = await request(app)
      .get('/api/tickets?onlyDeleted=true')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(trashList.body.data.tickets.length, 1);

    const adminInspect = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminInspect.status, 200);
    assert.equal(adminInspect.body.data.ticket.isDeleted, true);

    const commentCount = await Comment.countDocuments({ ticket: ticketId });
    const activityCount = await TicketActivity.countDocuments({ ticket: ticketId });
    assert.equal(commentCount, 1);
    assert.ok(activityCount >= 2);

    // Creating a second ticket skips soft-deleted TKT-1001
    const secondTicket = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        subject: 'Second ticket after soft delete',
        description: 'Should receive TKT-1002 without colliding with TKT-1001.',
        category: 'Billing',
        priority: 'LOW',
      });
    assert.equal(secondTicket.status, 201);
    assert.equal(secondTicket.body.data.ticket.ticketNumber, 'TKT-1002');

    // Admin restores TKT-1001
    const restoreTicket = await request(app)
      .post(`/api/tickets/${ticketId}/restore`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(restoreTicket.status, 200);
    assert.equal(restoreTicket.body.data.ticket.isDeleted, false);

    const activeCount = await Ticket.countDocuments({ isDeleted: { $ne: true } });
    assert.equal(activeCount, 2);
  });
});
