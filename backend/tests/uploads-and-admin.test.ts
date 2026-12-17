import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { firestore, serverTimestamp } from '../src/config/firebase';
import { hashPassword, signAccessToken } from '../src/utils/crypto';
import { normalizeLocFields } from '../src/utils/firestoreHelpers';
import {
  clearTestDB,
  defaultLocation,
  registerUserHelper,
  setupTestDB,
  teardownTestDB,
} from './helpers';

const app = createApp();

describe('Uploads, Reports & Admin Moderation API (Firestore)', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  it('validates upload MIME types and enforces admin-only moderation with audit logs', async () => {
    const { res: empRes } = await registerUserHelper(app, {
      email: 'scamemp@example.com',
      phone: '+919888888881',
      role: 'employer',
      verified: true,
    });
    const empToken = empRes.body.data.accessToken;
    const empId = empRes.body.data.user.id;

    const { res: wrkRes } = await registerUserHelper(app, {
      email: 'repwrk@example.com',
      phone: '+919888888882',
      role: 'worker',
    });
    const wrkToken = wrkRes.body.data.accessToken;

    const badUpload = await request(app)
      .post('/api/v1/uploads/profile-photo')
      .set('Authorization', `Bearer ${wrkToken}`)
      .attach('file', Buffer.from('not an image'), {
        filename: 'script.js',
        contentType: 'application/javascript',
      });
    expect(badUpload.status).toBe(400);

    const jobRes = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        title: 'Suspicious Job',
        description: 'Pay registration fee to apply.',
        category: 'Sales',
        salary: { min: 50000, currency: 'INR' },
        salaryType: 'monthly',
        jobType: 'full-time',
        location: defaultLocation,
        deadline: new Date(Date.now() + 7 * 86400_000).toISOString(),
      });
    const jobId = jobRes.body.data.job.id;

    const reportRes = await request(app)
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${wrkToken}`)
      .send({
        jobId,
        reportedUserId: empId,
        reason: 'scam_or_fee',
        description: 'Asking workers to pay a fee.',
      });
    expect(reportRes.status).toBe(201);

    const workerAdminAttempt = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${wrkToken}`);
    expect(workerAdminAttempt.status).toBe(403);

    const adminUid = 'admin_seed_uid';
    const { location: normLoc, flat } = normalizeLocFields(defaultLocation);
    await firestore.collection('users').doc(adminUid).set({
      uid: adminUid,
      firebaseUid: adminUid,
      fullName: 'Platform Admin',
      name: 'Platform Admin',
      email: 'admin@workconnect.local',
      phoneNumber: '+919888888880',
      phone: '+919888888880',
      passwordHash: await hashPassword('AdminPass123!'),
      role: 'admin',
      accountStatus: 'active',
      isVerified: true,
      isActive: true,
      isDeleted: false,
      location: normLoc,
      ...flat,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const adminToken = signAccessToken(adminUid, 'admin');

    const analyticsRes = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.analytics.totalJobs).toBe(1);
    expect(analyticsRes.body.data.analytics.openReports).toBe(1);

    const suspendRes = await request(app)
      .patch(`/api/v1/admin/users/${empId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false, reason: 'Fee scam confirmed' });
    expect(suspendRes.status).toBe(200);

    const empLoginAttempt = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'scamemp@example.com', password: 'Password123' });
    expect(empLoginAttempt.status).toBe(403);

    const logsRes = await request(app)
      .get('/api/v1/admin/logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.items.length).toBeGreaterThanOrEqual(1);
    expect(logsRes.body.data.items[0].action).toBe('SUSPEND_USER');
  });
});
