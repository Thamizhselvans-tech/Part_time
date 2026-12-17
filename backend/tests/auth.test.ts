import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { firestore } from '../src/config/firebase';
import { generateRandomToken, hashToken } from '../src/utils/crypto';
import {
  clearTestDB,
  defaultLocation,
  registerUserHelper,
  setupTestDB,
  teardownTestDB,
} from './helpers';

const app = createApp();

describe('Auth & Account Lifecycle API (Firestore + Firebase Auth)', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  it('registers a worker and an employer, but rejects admin public registration', async () => {
    const { res: workerRes } = await registerUserHelper(app, {
      name: 'Asha Worker',
      email: 'asha@example.com',
      phone: '+919876543210',
      role: 'worker',
    });
    expect(workerRes.status).toBe(201);
    expect(workerRes.body.data.user.role).toBe('worker');
    expect(workerRes.body.data.accessToken).toBeTruthy();
    expect(workerRes.body.data.refreshToken).toBeTruthy();

    const { res: employerRes } = await registerUserHelper(app, {
      name: 'Meena Employer',
      email: 'meena@example.com',
      phone: '+919876543211',
      role: 'employer',
      companyName: 'Meena Bistro',
    });
    expect(employerRes.status).toBe(201);
    expect(employerRes.body.data.user.role).toBe('employer');

    const adminAttempt = await request(app).post('/api/v1/auth/register').send({
      name: 'Fake Admin',
      email: 'fakeadmin@example.com',
      phone: '+919876543212',
      password: 'Password123',
      role: 'admin',
      location: defaultLocation,
    });
    expect(adminAttempt.status).toBe(400);
  });

  it('prevents duplicate email or phone registration', async () => {
    await registerUserHelper(app, {
      email: 'dup@example.com',
      phone: '+919811111111',
    });

    const dupEmail = await registerUserHelper(app, {
      email: 'dup@example.com',
      phone: '+919822222222',
    });
    expect(dupEmail.res.status).toBe(409);

    const dupPhone = await registerUserHelper(app, {
      email: 'other@example.com',
      phone: '+919811111111',
    });
    expect(dupPhone.res.status).toBe(409);
  });

  it('verifies email, rotates refresh tokens, detects token reuse, and revokes on logout', async () => {
    const { res: regRes } = await registerUserHelper(app, {
      email: 'rotate@example.com',
      phone: '+919833333333',
    });
    const oldRefresh = regRes.body.data.refreshToken;
    const uid = regRes.body.data.user.id;

    const rawVerify = generateRandomToken(32);
    await firestore.collection('users').doc(uid).update({
      emailVerificationTokenHash: hashToken(rawVerify),
      emailVerificationExpiresAt: new Date(Date.now() + 60_000),
    });

    const verifyRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: rawVerify });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.user.isVerified).toBe(true);

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('x-client-platform', 'mobile')
      .send({ refreshToken: oldRefresh });
    expect(refreshRes.status).toBe(200);
    const newRefresh = refreshRes.body.data.refreshToken;
    expect(newRefresh).toBeTruthy();
    expect(newRefresh).not.toBe(oldRefresh);

    const reuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: oldRefresh });
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.error.code).toBe('TOKEN_REUSE_DETECTED');

    const afterReuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: newRefresh });
    expect(afterReuseRes.status).toBe(401);

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('x-client-platform', 'mobile')
      .send({ email: 'rotate@example.com', password: 'Password123' });
    expect(loginRes.status).toBe(200);
    const freshRefresh = loginRes.body.data.refreshToken;

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .send({ refreshToken: freshRefresh });
    expect(logoutRes.status).toBe(200);

    const afterLogoutRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: freshRefresh });
    expect(afterLogoutRefresh.status).toBe(401);
  });

  it('soft-deletes user account and closes active employer jobs', async () => {
    const { res: empRes } = await registerUserHelper(app, {
      email: 'del@example.com',
      phone: '+919844444444',
      role: 'employer',
      verified: true,
    });
    const token = empRes.body.data.accessToken;
    const empId = empRes.body.data.user.id;

    await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Store Helper',
        description: 'Need a store helper for evening shift.',
        category: 'Retail',
        salary: { min: 10000, currency: 'INR' },
        salaryType: 'monthly',
        jobType: 'part-time',
        location: defaultLocation,
        deadline: new Date(Date.now() + 7 * 86400_000).toISOString(),
      });

    const delRes = await request(app)
      .delete('/api/v1/auth/account')
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(401);

    const jobsSnap = await firestore.collection('jobs').where('employerId', '==', empId).get();
    expect(jobsSnap.docs[0].data().status).toBe('closed');
  });
});
