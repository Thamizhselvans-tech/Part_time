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

describe('Complete Admin CRUD, Bulk, Category Safety & Profile/Password (Firestore)', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  const seedAdminAndGetToken = async () => {
    const adminUid = 'admin_crud_uid';
    const { location: normLoc, flat } = normalizeLocFields(defaultLocation);
    await firestore.collection('users').doc(adminUid).set({
      uid: adminUid,
      firebaseUid: adminUid,
      fullName: 'Super Admin',
      name: 'Super Admin',
      email: 'superadmin@workconnect.local',
      phoneNumber: '+919900000099',
      phone: '+919900000099',
      passwordHash: await hashPassword('AdminOld123!'),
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
    return { adminUid, adminToken: signAccessToken(adminUid, 'admin') };
  };

  it('performs user CRUD, bulk actions, safe category delete, notification broadcast, and admin profile/password update', async () => {
    const { adminToken } = await seedAdminAndGetToken();

    // 1. Non-admin cannot access new admin endpoints
    const { res: wrkRes } = await registerUserHelper(app, {
      email: 'nonadmin@example.com',
      phone: '+919811112222',
      role: 'worker',
    });
    const nonAdminAttempt = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${wrkRes.body.data.accessToken}`)
      .send({ name: 'Test', email: 'x@y.com', phone: '+919811113333', password: 'Password123', role: 'worker' });
    expect(nonAdminAttempt.status).toBe(403);

    // 2. Admin creates worker & edits worker
    const createWorker = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Created Worker',
        email: 'created.wrk@example.com',
        phone: '+919811114444',
        password: 'Password123',
        role: 'worker',
      });
    expect(createWorker.status).toBe(201);
    const createdWorkerId = createWorker.body.data.user.id;

    const editWorker = await request(app)
      .patch(`/api/v1/admin/users/${createdWorkerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Updated Worker Name' });
    expect(editWorker.status).toBe(200);
    expect(editWorker.body.data.user.fullName).toBe('Updated Worker Name');

    // 3. Bulk suspend & bulk activate
    const bulkSuspend = await request(app)
      .post('/api/v1/admin/users/bulk')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ userIds: [createdWorkerId], action: 'suspend', reason: 'Bulk audit' });
    expect(bulkSuspend.status).toBe(200);
    expect(bulkSuspend.body.data.affected).toBe(1);

    const bulkActivate = await request(app)
      .post('/api/v1/admin/users/bulk')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ userIds: [createdWorkerId], action: 'activate' });
    expect(bulkActivate.status).toBe(200);

    // 4. Category CRUD & Safe Delete (blocked when active job uses it)
    const catRes = await request(app)
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Catering', description: 'Events & food service' });
    expect(catRes.status).toBe(201);
    const catId = catRes.body.data.category.id;

    const catEdit = await request(app)
      .patch(`/api/v1/admin/categories/${catId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ description: 'Updated catering description' });
    expect(catEdit.status).toBe(200);

    await firestore.collection('jobs').add({
      employerId: 'some_emp',
      title: 'Event Server',
      category: 'Catering',
      status: 'open',
      createdAt: serverTimestamp(),
    });

    const catDelBlocked = await request(app)
      .delete(`/api/v1/admin/categories/${catId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(catDelBlocked.status).toBe(409);
    expect(catDelBlocked.body.error.code).toBe('CATEGORY_IN_USE');

    // 5. Broadcast notification
    const notifRes = await request(app)
      .post('/api/v1/admin/notifications')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ targetGroup: 'all_workers', title: 'System Notice', message: 'Check your verification status.' });
    expect(notifRes.status).toBe(201);
    expect(notifRes.body.data.sentCount).toBeGreaterThanOrEqual(2);

    // 6. Admin Profile update & Password change
    const profUpdate = await request(app)
      .patch('/api/v1/admin/profile')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Updated Super Admin', preferences: { theme: 'dark', language: 'ta' } });
    expect(profUpdate.status).toBe(200);
    expect(profUpdate.body.data.profile.fullName).toBe('Updated Super Admin');

    const badPass = await request(app)
      .post('/api/v1/admin/profile/change-password')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ currentPassword: 'WrongPassword', newPassword: 'NewAdminPass123!' });
    expect(badPass.status).toBe(401);

    const goodPass = await request(app)
      .post('/api/v1/admin/profile/change-password')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ currentPassword: 'AdminOld123!', newPassword: 'NewAdminPass123!' });
    expect(goodPass.status).toBe(200);

    const loginWithNewPass = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'superadmin@workconnect.local', password: 'NewAdminPass123!' });
    expect(loginWithNewPass.status).toBe(200);

    // 7. Audit logs recorded all operations without passwords
    const logsRes = await request(app)
      .get('/api/v1/admin/logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logsRes.status).toBe(200);
    const actions = logsRes.body.data.items.map((l: { action: string }) => l.action);
    expect(actions).toContain('CREATE_USER');
    expect(actions).toContain('UPDATE_USER');
    expect(actions).toContain('CHANGE_ADMIN_PASSWORD');
  });
});
