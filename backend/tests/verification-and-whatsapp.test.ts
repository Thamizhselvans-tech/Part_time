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

describe('Verification Access Control, Privacy & WhatsApp Contact (Phase 10)', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  const createAdminToken = async () => {
    const adminUid = 'admin_test_uid';
    const { location: normLoc, flat } = normalizeLocFields(defaultLocation);
    await firestore.collection('users').doc(adminUid).set({
      uid: adminUid,
      firebaseUid: adminUid,
      fullName: 'Test Admin',
      name: 'Test Admin',
      email: 'admin.test@workconnect.local',
      phoneNumber: '+919900000000',
      phone: '+919900000000',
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
    return signAccessToken(adminUid, 'admin');
  };

  it('blocks unverified worker/employer, blocks self-verification, allows admin approval, and authorizes WhatsApp', async () => {
    const adminToken = await createAdminToken();

    // 1. Register unverified worker & unverified employer
    const { res: wrkRes } = await registerUserHelper(app, {
      name: 'Asha Worker',
      email: 'asha.verify@example.com',
      phone: '+919800000101',
      role: 'worker',
    });
    const wrkToken = wrkRes.body.data.accessToken;
    const wrkId = wrkRes.body.data.user.id;

    const { res: empRes } = await registerUserHelper(app, {
      name: 'Meena Owner',
      email: 'meena.verify@example.com',
      phone: '+919800000102',
      role: 'employer',
      companyName: 'Meena Bakery',
    });
    const empToken = empRes.body.data.accessToken;
    const empId = empRes.body.data.user.id;

    // 2. Worker & Employer cannot self-approve verificationStatus
    await request(app)
      .put('/api/v1/profiles/worker/me')
      .set('Authorization', `Bearer ${wrkToken}`)
      .send({ verificationStatus: 'verified', whatsappConsent: true });
    const wrkProfAfterSelf = await firestore.collection('workerProfiles').doc(wrkId).get();
    expect(wrkProfAfterSelf.data()!.verificationStatus).toBe('pending');

    await request(app)
      .put('/api/v1/profiles/employer/me')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ companyName: 'Meena Bakery', verificationStatus: 'verified', whatsappConsent: true });
    const empProfAfterSelf = await firestore.collection('employerProfiles').doc(empId).get();
    expect(empProfAfterSelf.data()!.verificationStatus).toBe('pending');

    // 3. Non-admin cannot access admin verification endpoints
    const nonAdminVerify = await request(app)
      .patch(`/api/v1/admin/workers/${wrkId}/verify`)
      .set('Authorization', `Bearer ${wrkToken}`)
      .send({ verificationStatus: 'verified' });
    expect(nonAdminVerify.status).toBe(403);

    // 4. Unverified employer cannot post a job
    const unverifiedJobPost = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        title: 'Counter Helper',
        description: 'Part-time bakery counter helper.',
        category: 'Hospitality',
        salary: { min: 700, currency: 'INR' },
        salaryType: 'daily',
        jobType: 'part-time',
        location: defaultLocation,
        deadline: new Date(Date.now() + 7 * 86400_000).toISOString(),
      });
    expect(unverifiedJobPost.status).toBe(403);
    expect(unverifiedJobPost.body.error.code).toBe('VERIFICATION_REQUIRED');

    // 5. Admin approves employer; employer posts job
    const approveEmp = await request(app)
      .patch(`/api/v1/admin/employers/${empId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'verified' });
    expect(approveEmp.status).toBe(200);

    const jobPost = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        title: 'Counter Helper',
        description: 'Part-time bakery counter helper.',
        category: 'Hospitality',
        salary: { min: 700, currency: 'INR' },
        salaryType: 'daily',
        jobType: 'part-time',
        location: defaultLocation,
        deadline: new Date(Date.now() + 7 * 86400_000).toISOString(),
      });
    expect(jobPost.status).toBe(201);
    const jobId = jobPost.body.data.job.id;

    // 6. Unverified worker cannot apply
    const unverifiedApply = await request(app)
      .post(`/api/v1/applications/jobs/${jobId}`)
      .set('Authorization', `Bearer ${wrkToken}`)
      .send({});
    expect(unverifiedApply.status).toBe(403);
    expect(unverifiedApply.body.error.code).toBe('VERIFICATION_REQUIRED');

    // 7. Rejection stores rejectionReason & exposes it via /auth/me
    await request(app)
      .patch(`/api/v1/admin/workers/${wrkId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'rejected', reason: 'Blurry ID document' });

    const meRejected = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${wrkToken}`);
    expect(meRejected.body.data.user.verificationStatus).toBe('rejected');
    expect(meRejected.body.data.user.rejectionReason).toBe('Blurry ID document');

    // 8. Admin approves worker; worker views public employer profile (without private phone) & applies
    await request(app)
      .patch(`/api/v1/admin/workers/${wrkId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'verified' });

    const pubEmp = await request(app)
      .get(`/api/v1/profiles/employer/${empId}`)
      .set('Authorization', `Bearer ${wrkToken}`);
    expect(pubEmp.status).toBe(200);
    expect(pubEmp.body.data.profile.whatsappNumber).toBeUndefined();
    expect(pubEmp.body.data.profile.phoneNumber).toBeUndefined();
    expect(pubEmp.body.data.profile.verificationStatus).toBe('verified');

    const applyRes = await request(app)
      .post(`/api/v1/applications/jobs/${jobId}`)
      .set('Authorization', `Bearer ${wrkToken}`)
      .send({});
    expect(applyRes.status).toBe(201);
    const appId = applyRes.body.data.application.id;

    // 9. Before acceptance, worker cannot access WhatsApp contact
    const waBeforeAccept = await request(app)
      .get(`/api/v1/applications/${appId}/whatsapp-contact`)
      .set('Authorization', `Bearer ${wrkToken}`);
    expect(waBeforeAccept.status).toBe(403);

    // 10. Unrelated user cannot view worker profile or WhatsApp contact
    const { res: otherEmp } = await registerUserHelper(app, {
      email: 'other.emp@example.com',
      phone: '+919800000109',
      role: 'employer',
      verified: true,
    });
    const otherProfileAttempt = await request(app)
      .get(`/api/v1/profiles/worker/${wrkId}`)
      .set('Authorization', `Bearer ${otherEmp.body.data.accessToken}`);
    expect(otherProfileAttempt.status).toBe(403);

    const otherWaAttempt = await request(app)
      .get(`/api/v1/applications/${appId}/whatsapp-contact`)
      .set('Authorization', `Bearer ${otherEmp.body.data.accessToken}`);
    expect(otherWaAttempt.status).toBe(403);

    // 11. Employer accepts worker -> both worker & employer get authorized wa.me link (+91)
    await request(app)
      .patch(`/api/v1/applications/${appId}/status`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({ status: 'accepted' });

    const waWorkerRes = await request(app)
      .get(`/api/v1/applications/${appId}/whatsapp-contact`)
      .set('Authorization', `Bearer ${wrkToken}`);
    expect(waWorkerRes.status).toBe(200);
    expect(waWorkerRes.body.data.whatsappUrl).toMatch(/^https:\/\/wa\.me\/919800000102\?text=/);

    const waEmployerRes = await request(app)
      .get(`/api/v1/applications/${appId}/whatsapp-contact`)
      .set('Authorization', `Bearer ${empToken}`);
    expect(waEmployerRes.status).toBe(200);
    expect(waEmployerRes.body.data.whatsappUrl).toMatch(/^https:\/\/wa\.me\/919800000101\?text=/);
  });
});
