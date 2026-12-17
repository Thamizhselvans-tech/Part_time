import { firebaseAuth, firestore, serverTimestamp } from '../config/firebase';
import { hashPassword } from '../utils/crypto';
import { normalizeLocFields } from '../utils/firestoreHelpers';
import { env } from '../config/env';

const seedDemo = async () => {
  if (env.isProd) {
    throw new Error('Demo seed data MUST NEVER be run in production');
  }

  const demoEmployerEmail = 'demo.employer@workconnect.local';
  const demoWorkerEmail = 'demo.worker@workconnect.local';

  const { location: normLoc, flat } = normalizeLocFields({
    country: 'India',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    taluk: 'Bengaluru South',
    city: 'Bengaluru South',
    area: 'Koramangala',
    locality: 'Koramangala',
    pincode: '560034',
  });

  const ensureUser = async (email: string, name: string, phone: string, role: 'worker' | 'employer') => {
    const snap = await firestore.collection('users').where('email', '==', email).limit(1).get();
    if (!snap.empty) return snap.docs[0].id;

    let uid: string;
    try {
      uid = (await firebaseAuth.getUserByEmail(email)).uid;
    } catch {
      uid = (await firebaseAuth.createUser({ email, password: 'DemoPass123!', displayName: name })).uid;
    }
    await firebaseAuth.setCustomUserClaims(uid, { role });

    await firestore.collection('users').doc(uid).set({
      uid,
      firebaseUid: uid,
      fullName: name,
      name,
      email,
      phoneNumber: phone,
      phone,
      passwordHash: await hashPassword('DemoPass123!'),
      role,
      accountStatus: 'active',
      phoneVerified: true,
      isVerified: true,
      isActive: true,
      isDeleted: false,
      isDemo: true,
      location: normLoc,
      ...flat,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return uid;
  };

  const employerId = await ensureUser(demoEmployerEmail, '[DEMO] Meena Restaurant', '+919800000001', 'employer');
  await firestore.collection('employerProfiles').doc(employerId).set({
    userId: employerId,
    companyName: '[DEMO] Meena Spice Kitchen',
    businessName: '[DEMO] Meena Spice Kitchen',
    ownerName: '[DEMO] Meena Restaurant',
    employerType: 'restaurant',
    businessType: 'restaurant',
    industry: 'Food & Hospitality',
    location: normLoc,
    ...flat,
    verificationStatus: 'verified',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const workerId = await ensureUser(demoWorkerEmail, '[DEMO] Asha Student', '+919800000002', 'worker');
  await firestore.collection('workerProfiles').doc(workerId).set({
    userId: workerId,
    headline: '[DEMO] Part-time Evening Helper',
    skills: ['Customer Service', 'Billing', 'English', 'Kannada'],
    preferredJobTypes: ['part-time', 'local'],
    isAvailable: true,
    ...flat,
    verificationStatus: 'unverified',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const existingJobs = await firestore.collection('jobs').where('isDemo', '==', true).get();
  if (existingJobs.empty) {
    const deadline = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await firestore.collection('jobs').add({
      employerId,
      title: '[DEMO] Evening Waiter / Server',
      description: 'Demo listing: Looking for part-time evening waiters in Koramangala.',
      category: 'Hospitality',
      skills: ['Customer Service', 'Food Service'],
      salary: { min: 10000, max: 14000, currency: 'INR' },
      salaryType: 'monthly',
      jobType: 'part-time',
      vacancies: 3,
      requiredWorkers: 3,
      acceptedWorkers: 0,
      matchingMode: 'area',
      experienceRequired: '0-1 years',
      educationRequired: '10th Pass',
      location: normLoc,
      ...flat,
      workMode: 'on-site',
      deadline,
      expiresAt: deadline,
      status: 'open',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  console.info('[SeedDemo] Demo data seeded in Firestore (marked isDemo: true).');
};

seedDemo().catch((err) => {
  console.error('[SeedDemo] Error:', err);
  process.exit(1);
});
