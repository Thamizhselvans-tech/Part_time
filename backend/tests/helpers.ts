import request from 'supertest';
import { Express } from 'express';
import { firestore } from '../src/config/firebase';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'partime-3d639';

export const setupTestDB = async (): Promise<void> => {
  process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
  process.env.FIREBASE_AUTH_EMULATOR_HOST =
    process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
};

export const clearTestDB = async (): Promise<void> => {
  const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';

  await Promise.all([
    fetch(
      `http://${firestoreHost}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
      { method: 'DELETE' }
    ),
    fetch(`http://${authHost}/emulator/v1/projects/${PROJECT_ID}/accounts`, {
      method: 'DELETE',
    }),
  ]);
};

export const teardownTestDB = async (): Promise<void> => {
  await clearTestDB();
};

export const defaultLocation = {
  country: 'India',
  state: 'Karnataka',
  district: 'Bengaluru Urban',
  taluk: 'Bengaluru South',
  city: 'Bengaluru South',
  area: 'Koramangala',
  locality: 'Koramangala',
  pincode: '560034',
};

export const registerUserHelper = async (
  app: Express,
  overrides: Partial<{
    name: string;
    email: string;
    phone: string;
    password: string;
    role: 'worker' | 'employer';
    location: typeof defaultLocation;
    companyName: string;
    verified: boolean;
  }> = {}
) => {
  const role = overrides.role || 'worker';
  const payload = {
    name: overrides.name || 'Test User',
    email: overrides.email || `user_${Date.now()}_${Math.floor(Math.random() * 10000)}@example.com`,
    phone: overrides.phone || `+9198${Math.floor(10000000 + Math.random() * 89999999)}`,
    password: overrides.password || 'Password123',
    role,
    location: overrides.location || defaultLocation,
    ...(overrides.companyName ? { companyName: overrides.companyName } : {}),
  };

  const res = await request(app)
    .post('/api/v1/auth/register')
    .set('x-client-platform', 'mobile')
    .send(payload);

  if (overrides.verified && res.status === 201 && res.body?.data?.user?.id) {
    const col = role === 'employer' ? 'employerProfiles' : 'workerProfiles';
    await firestore.collection(col).doc(res.body.data.user.id).update({
      verificationStatus: 'verified',
    });
  }

  return { res, payload };
};
