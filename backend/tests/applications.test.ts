import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { firestore } from '../src/config/firebase';
import {
  clearTestDB,
  defaultLocation,
  registerUserHelper,
  setupTestDB,
  teardownTestDB,
} from './helpers';

const app = createApp();

describe('Applications, Capacity Concurrency & Resume Privacy API (Firestore)', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  it('creates application, prevents duplicates, tracks status history, and enforces resume privacy', async () => {
    const { res: emp1 } = await registerUserHelper(app, {
      email: 'emp1@example.com',
      phone: '+919866666661',
      role: 'employer',
      verified: true,
    });
    const emp1Token = emp1.body.data.accessToken;

    const { res: emp2 } = await registerUserHelper(app, {
      email: 'emp2@example.com',
      phone: '+919866666662',
      role: 'employer',
      verified: true,
    });
    const emp2Token = emp2.body.data.accessToken;

    const { res: wrk } = await registerUserHelper(app, {
      email: 'wrk1@example.com',
      phone: '+919866666663',
      role: 'worker',
      verified: true,
    });
    const wrkToken = wrk.body.data.accessToken;
    const wrkId = wrk.body.data.user.id;

    const uploadRes = await request(app)
      .post('/api/v1/uploads/resume')
      .set('Authorization', `Bearer ${wrkToken}`)
      .attach('file', Buffer.from('%PDF-1.4 dummy resume'), {
        filename: 'resume.pdf',
        contentType: 'application/pdf',
      });
    expect(uploadRes.status).toBe(200);

    const jobRes = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({
        title: 'Cafe Barista',
        description: 'Part-time barista needed for morning shift.',
        category: 'Hospitality',
        salary: { min: 15000, currency: 'INR' },
        salaryType: 'monthly',
        jobType: 'part-time',
        location: defaultLocation,
        deadline: new Date(Date.now() + 7 * 86400_000).toISOString(),
      });
    const jobId = jobRes.body.data.job.id;

    const profileBeforeApply = await request(app)
      .get(`/api/v1/profiles/worker/${wrkId}`)
      .set('Authorization', `Bearer ${emp2Token}`);
    expect(profileBeforeApply.status).toBe(403);

    const applyRes = await request(app)
      .post(`/api/v1/applications/jobs/${jobId}`)
      .set('Authorization', `Bearer ${wrkToken}`)
      .send({ coverMessage: 'I am available mornings.' });
    expect(applyRes.status).toBe(201);
    const appId = applyRes.body.data.application.id;
    expect(applyRes.body.data.application.status).toBe('applied');

    const dupApply = await request(app)
      .post(`/api/v1/applications/jobs/${jobId}`)
      .set('Authorization', `Bearer ${wrkToken}`)
      .send({});
    expect(dupApply.status).toBe(409);

    const profileEmp1 = await request(app)
      .get(`/api/v1/profiles/worker/${wrkId}`)
      .set('Authorization', `Bearer ${emp1Token}`);
    expect(profileEmp1.body.data.profile.resumeUrl).toBeTruthy();

    const profileEmp2 = await request(app)
      .get(`/api/v1/profiles/worker/${wrkId}`)
      .set('Authorization', `Bearer ${emp2Token}`);
    expect(profileEmp2.status).toBe(403);

    const emp2Update = await request(app)
      .patch(`/api/v1/applications/${appId}/status`)
      .set('Authorization', `Bearer ${emp2Token}`)
      .send({ status: 'shortlisted' });
    expect(emp2Update.status).toBe(403);

    const shortlistRes = await request(app)
      .patch(`/api/v1/applications/${appId}/status`)
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({ status: 'shortlisted' });
    expect(shortlistRes.status).toBe(200);
    expect(shortlistRes.body.data.application.statusHistory).toHaveLength(2);

    const acceptRes = await request(app)
      .patch(`/api/v1/applications/${appId}/status`)
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({ status: 'accepted' });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.application.statusHistory).toHaveLength(3);

    const workerNotifs = await firestore
      .collection('notifications')
      .where('userId', '==', wrkId)
      .get();
    expect(workerNotifs.size).toBeGreaterThanOrEqual(2);
  });

  it('enforces job capacity atomically under concurrent acceptance requests', async () => {
    const { res: emp } = await registerUserHelper(app, {
      email: 'capemp@example.com',
      phone: '+919866666670',
      role: 'employer',
      verified: true,
    });
    const empToken = emp.body.data.accessToken;

    const jobRes = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        title: 'Event Helpers',
        description: 'Need 2 helpers for weekend event.',
        category: 'Events',
        requiredWorkers: 2,
        vacancies: 2,
        salary: { min: 700, currency: 'INR' },
        salaryType: 'daily',
        jobType: 'temporary',
        location: defaultLocation,
        deadline: new Date(Date.now() + 5 * 86400_000).toISOString(),
      });
    const jobId = jobRes.body.data.job.id;

    const workers = await Promise.all([
      registerUserHelper(app, { email: 'cw1@example.com', phone: '+919866666671', role: 'worker', verified: true }),
      registerUserHelper(app, { email: 'cw2@example.com', phone: '+919866666672', role: 'worker', verified: true }),
      registerUserHelper(app, { email: 'cw3@example.com', phone: '+919866666673', role: 'worker', verified: true }),
    ]);

    const appIds = await Promise.all(
      workers.map(async (w) => {
        const res = await request(app)
          .post(`/api/v1/applications/jobs/${jobId}`)
          .set('Authorization', `Bearer ${w.res.body.data.accessToken}`)
          .send({});
        return res.body.data.application.id as string;
      })
    );

    const results = await Promise.all(
      appIds.map((id) =>
        request(app)
          .patch(`/api/v1/applications/${id}/status`)
          .set('Authorization', `Bearer ${empToken}`)
          .send({ status: 'accepted' })
      )
    );

    const successes = results.filter((r) => r.status === 200);
    const rejections = results.filter((r) => r.status === 400 || r.status === 409);

    expect(successes).toHaveLength(2);
    expect(rejections).toHaveLength(1);

    const jobSnap = await firestore.collection('jobs').doc(jobId).get();
    expect(jobSnap.data()!.acceptedWorkers).toBe(2);
    expect(jobSnap.data()!.status).toBe('filled');
  });
});
