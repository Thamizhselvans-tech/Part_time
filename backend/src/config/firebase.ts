import * as admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';
import { env } from './env';

const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'partime-3d639';

if ((env.isDev || env.isTest) && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  }
  if (!process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  }
  process.env.NO_PROXY = process.env.NO_PROXY
    ? `${process.env.NO_PROXY},127.0.0.1,localhost`
    : '127.0.0.1,localhost';
  process.env.no_proxy = process.env.NO_PROXY;
}

if (!admin.apps.length) {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const credential = serviceAccountJson
    ? admin.credential.cert(JSON.parse(serviceAccountJson))
    : undefined;

  admin.initializeApp({
    ...(credential ? { credential } : {}),
    projectId: FIREBASE_PROJECT_ID,
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || `${FIREBASE_PROJECT_ID}.firebasestorage.app`,
  });
}

const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID ||
  (process.env.FIRESTORE_EMULATOR_HOST ? '(default)' : 'default');

export const firebaseAdmin = admin;
export const firestore = getFirestore(admin.app(), FIRESTORE_DATABASE_ID);
export const firebaseAuth = admin.auth();
export const firebaseStorage = admin.storage();

firestore.settings({ ignoreUndefinedProperties: true });

export const serverTimestamp = () => admin.firestore.FieldValue.serverTimestamp();
export const Timestamp = admin.firestore.Timestamp;
