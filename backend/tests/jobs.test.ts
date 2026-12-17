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

describe('Jobs & Hyperlocal Location Ranking API (Firestore)', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  it('allows employers to post jobs, blocks workers from posting, and enforces deadline expiry', async () => {
    const { res: empRes } = await registerUserHelper(app, {
      email: 'emp@example.com',
      phone: '+919855555551',
      role: 'employer',
      verified: true,
    });
    const empToken = empRes.body.data.accessToken;

    const { res: workerRes } = await registerUserHelper(app, {
      email: 'wrk@example.com',
      phone: '+919855555552',
      role: 'worker',
    });
    const workerToken = workerRes.body.data.accessToken;

    const workerPost = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${workerToken}`)
      .send({
        title: 'Unauthorized Job',
        description: 'Workers should not be able to post jobs.',
        category: 'General',
        salary: { min: 500, currency: 'INR' },
        salaryType: 'daily',
        jobType: 'daily-wage',
        location: defaultLocation,
        deadline: new Date(Date.now() + 86400_000).toISOString(),
      });
    expect(workerPost.status).toBe(403);

    const pastDeadlinePost = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        title: 'Expired Job',
        description: 'Deadline in the past should fail.',
        category: 'General',
        salary: { min: 500, currency: 'INR' },
        salaryType: 'daily',
        jobType: 'daily-wage',
        location: defaultLocation,
        deadline: new Date(Date.now() - 86400_000).toISOString(),
      });
    expect(pastDeadlinePost.status).toBe(400);

    const validPost = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        title: 'Electrician Needed',
        description: 'Experienced electrician for shop wiring work.',
        category: 'Trades',
        skills: ['Wiring', 'Repair'],
        salary: { min: 800, max: 1000, currency: 'INR' },
        salaryType: 'daily',
        jobType: 'daily-wage',
        location: defaultLocation,
        deadline: new Date(Date.now() + 5 * 86400_000).toISOString(),
      });
    expect(validPost.status).toBe(201);
    const jobId = validPost.body.data.job.id;

    await firestore.collection('jobs').doc(jobId).update({
      deadline: new Date(Date.now() - 1000),
    });
    const searchAfterExpiry = await request(app).get('/api/v1/jobs');
    expect(searchAfterExpiry.status).toBe(200);
    expect(searchAfterExpiry.body.data.items).toHaveLength(0);
  });

  it('ranks jobs by exact area, then taluk, then district, then state without GPS/distance', async () => {
    const { res: empRes } = await registerUserHelper(app, {
      email: 'rankemp@example.com',
      phone: '+919855555553',
      role: 'employer',
      verified: true,
    });
    const empToken = empRes.body.data.accessToken;
    const future = new Date(Date.now() + 10 * 86400_000).toISOString();

    const makeJob = (title: string, loc: typeof defaultLocation) =>
      request(app)
        .post('/api/v1/jobs')
        .set('Authorization', `Bearer ${empToken}`)
        .send({
          title,
          description: 'Helper needed for local business operations.',
          category: 'Operations',
          salary: { min: 12000, currency: 'INR' },
          salaryType: 'monthly',
          jobType: 'local',
          location: loc,
          deadline: future,
        });

    await makeJob('State Match Job', {
      country: 'India',
      state: 'Karnataka',
      district: 'Mysuru',
      taluk: 'Mysuru North',
      city: 'Mysuru North',
      area: 'Gokulam',
      locality: 'Gokulam',
      pincode: '570002',
    });

    await makeJob('District Match Job', {
      country: 'India',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      taluk: 'Yelahanka',
      city: 'Yelahanka',
      area: 'New Town',
      locality: 'New Town',
      pincode: '560064',
    });

    await makeJob('Taluk Match Job', {
      country: 'India',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      taluk: 'Bengaluru South',
      city: 'Bengaluru South',
      area: 'Jayanagar',
      locality: 'Jayanagar',
      pincode: '560041',
    });

    await makeJob('Area Match Job', defaultLocation);

    const searchRes = await request(app)
      .get('/api/v1/jobs')
      .query({
        state: 'Karnataka',
        district: 'Bengaluru Urban',
        taluk: 'Bengaluru South',
        area: 'Koramangala',
      });

    expect(searchRes.status).toBe(200);
    const titles = searchRes.body.data.items.map((j: { title: string }) => j.title);
    expect(titles).toEqual([
      'Area Match Job',
      'Taluk Match Job',
      'District Match Job',
      'State Match Job',
    ]);
    expect(searchRes.body.data.items[0].distanceKm).toBeUndefined();
  });
});
