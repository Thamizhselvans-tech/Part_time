import { firebaseAuth, firestore, serverTimestamp } from '../config/firebase';
import { hashPassword } from '../utils/crypto';
import { normalizeLocFields } from '../utils/firestoreHelpers';

const seedAdmin = async () => {
  const email = process.env.ADMIN_EMAIL || 'admin@workconnect.local';
  const password = process.env.ADMIN_PASSWORD || 'ChangeMeAdmin123!';
  const name = process.env.ADMIN_NAME || 'WorkConnect Admin';
  const phone = process.env.ADMIN_PHONE || '+919999999999';

  const existing = await firestore.collection('users').where('email', '==', email.toLowerCase()).limit(1).get();
  if (!existing.empty) {
    console.info(`[SeedAdmin] Admin already exists: ${email}`);
    return;
  }

  let uid: string;
  try {
    const fbUser = await firebaseAuth.getUserByEmail(email);
    uid = fbUser.uid;
  } catch {
    const fbUser = await firebaseAuth.createUser({
      email,
      password,
      displayName: name,
    });
    uid = fbUser.uid;
  }

  await firebaseAuth.setCustomUserClaims(uid, { role: 'admin' });
  const { location: normLoc, flat } = normalizeLocFields({
    country: 'India',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    taluk: 'Bengaluru East',
    city: 'Bengaluru East',
    area: 'Indiranagar',
    locality: 'Indiranagar',
    pincode: '560038',
  });

  await firestore.collection('users').doc(uid).set({
    uid,
    firebaseUid: uid,
    fullName: name,
    name,
    email: email.toLowerCase(),
    phoneNumber: phone,
    phone,
    passwordHash: await hashPassword(password),
    role: 'admin',
    accountStatus: 'active',
    phoneVerified: true,
    isVerified: true,
    isActive: true,
    isDeleted: false,
    location: normLoc,
    ...flat,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  console.info(`[SeedAdmin] Admin user created: ${email} (uid: ${uid})`);
};

seedAdmin().catch((err) => {
  console.error('[SeedAdmin] Error:', err);
  process.exit(1);
});
