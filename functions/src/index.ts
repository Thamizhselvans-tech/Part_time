import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();
const auth = admin.auth();

const requireAuth = (request: { auth?: { uid: string; token: admin.auth.DecodedIdToken } }) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication is required.');
  }
  return request.auth;
};

const requireAdmin = (request: { auth?: { uid: string; token: admin.auth.DecodedIdToken } }) => {
  const caller = requireAuth(request);
  if (caller.token.role !== 'admin') {
    throw new HttpsError('permission-denied', 'Admin privileges required.');
  }
  return caller;
};

export const provisionUserRole = onCall(async (request) => {
  const caller = requireAuth(request);
  const { role, fullName, phoneNumber, email, location, businessName, businessType } = request.data as {
    role: string;
    fullName: string;
    phoneNumber?: string;
    email?: string;
    location: {
      state: string;
      district: string;
      taluk: string;
      area: string;
      pincode: string;
    };
    businessName?: string;
    businessType?: string;
  };

  if (role !== 'worker' && role !== 'employer') {
    throw new HttpsError('invalid-argument', 'Role must be worker or employer.');
  }

  const uid = caller.uid;
  const userRef = db.collection('users').doc(uid);
  const existing = await userRef.get();
  if (existing.exists) {
    throw new HttpsError('already-exists', 'User profile already provisioned.');
  }

  const now = admin.firestore.FieldValue.serverTimestamp();
  await auth.setCustomUserClaims(uid, { role });

  await userRef.set({
    uid,
    firebaseUid: uid,
    fullName: (fullName || '').trim(),
    phoneNumber: phoneNumber || caller.token.phone_number || '',
    email: (email || caller.token.email || '').trim().toLowerCase(),
    role,
    accountStatus: 'active',
    phoneVerified: Boolean(caller.token.phone_number),
    profileImageUrl: '',
    createdAt: now,
    updatedAt: now,
  });

  if (role === 'worker') {
    await db.collection('workerProfiles').doc(uid).set({
      userId: uid,
      skills: [],
      jobCategories: [],
      experience: '',
      preferredSalary: 0,
      isAvailable: true,
      state: location.state.trim(),
      district: location.district.trim(),
      taluk: location.taluk.trim(),
      area: location.area.trim(),
      pincode: location.pincode.trim(),
      preferredLocations: [],
      preferredDays: [],
      verifiedPhoneNumber: phoneNumber || caller.token.phone_number || '',
      whatsappConsent: true,
      verificationStatus: 'pending',
      createdAt: now,
      updatedAt: now,
    });
  } else {
    await db.collection('employerProfiles').doc(uid).set({
      userId: uid,
      businessName: (businessName || fullName || '').trim(),
      ownerName: (fullName || '').trim(),
      businessType: businessType || 'small-business',
      phoneNumber: phoneNumber || caller.token.phone_number || '',
      businessPhone: phoneNumber || caller.token.phone_number || '',
      whatsappNumber: phoneNumber || caller.token.phone_number || '',
      whatsappConsent: true,
      email: (email || caller.token.email || '').trim().toLowerCase(),
      state: location.state.trim(),
      district: location.district.trim(),
      taluk: location.taluk.trim(),
      area: location.area.trim(),
      pincode: location.pincode.trim(),
      businessAddress: '',
      verificationDocuments: [],
      verificationStatus: 'pending',
      createdAt: now,
      updatedAt: now,
    });
  }

  return { success: true, uid, role };
});

export const acceptJobApplication = onCall(async (request) => {
  const caller = requireAuth(request);
  const { jobId, workerId } = request.data as { jobId: string; workerId: string };

  if (!jobId || !workerId) {
    throw new HttpsError('invalid-argument', 'jobId and workerId are required.');
  }

  const targetWorkerId = caller.token.role === 'worker' ? caller.uid : workerId;
  const applicationId = `${jobId}_${targetWorkerId}`;

  const result = await db.runTransaction(async (tx) => {
    const jobRef = db.collection('jobs').doc(jobId);
    const appRef = db.collection('applications').doc(applicationId);

    const [jobSnap, appSnap] = await Promise.all([tx.get(jobRef), tx.get(appRef)]);

    if (!jobSnap.exists) {
      throw new HttpsError('not-found', 'Job not found.');
    }

    const jobData = jobSnap.data()!;
    if (caller.token.role === 'employer' && jobData.employerId !== caller.uid) {
      throw new HttpsError('permission-denied', 'Only the owning employer can confirm workers.');
    }

    if (jobData.status !== 'open') {
      throw new HttpsError('failed-precondition', 'Job is no longer open.');
    }

    if (jobData.acceptedWorkers >= jobData.requiredWorkers) {
      throw new HttpsError('failed-precondition', 'Job capacity has already been reached.');
    }

    if (appSnap.exists && appSnap.data()!.status === 'confirmed') {
      throw new HttpsError('already-exists', 'Worker is already confirmed for this job.');
    }

    const newAcceptedCount = (jobData.acceptedWorkers || 0) + 1;
    const isNowFilled = newAcceptedCount >= jobData.requiredWorkers;
    const now = admin.firestore.FieldValue.serverTimestamp();

    tx.set(
      appRef,
      {
        jobId,
        workerId: targetWorkerId,
        employerId: jobData.employerId,
        status: 'confirmed',
        notifiedAt: appSnap.exists ? appSnap.data()!.notifiedAt : now,
        respondedAt: now,
        confirmedAt: now,
      },
      { merge: true }
    );

    tx.update(jobRef, {
      acceptedWorkers: newAcceptedCount,
      status: isNowFilled ? 'filled' : 'open',
      updatedAt: now,
    });

    const notifRef = db.collection('notifications').doc();
    tx.set(notifRef, {
      userId: targetWorkerId,
      title: 'Job Confirmed',
      message: `You have been confirmed for ${jobData.title}.`,
      type: 'application_accepted',
      relatedId: applicationId,
      isRead: false,
      createdAt: now,
    });

    return { acceptedWorkers: newAcceptedCount, filled: isNowFilled, applicationId };
  });

  if (result.filled) {
    const pendingApps = await db
      .collection('applications')
      .where('jobId', '==', jobId)
      .where('status', 'in', ['notified', 'accepted'])
      .get();

    const batch = db.batch();
    pendingApps.docs.forEach((doc) => {
      batch.update(doc.ref, { status: 'expired' });
    });
    await batch.commit();
  }

  return { success: true, ...result };
});

export const verifyEmployer = onCall(async (request) => {
  const adminCaller = requireAdmin(request);
  const { employerId, verificationStatus, reason } = request.data as {
    employerId: string;
    verificationStatus: 'verified' | 'rejected' | 'additional_docs_required';
    reason?: string;
  };

  if (!employerId || !['verified', 'rejected', 'additional_docs_required'].includes(verificationStatus)) {
    throw new HttpsError('invalid-argument', 'Valid employerId and verificationStatus required.');
  }

  const now = admin.firestore.FieldValue.serverTimestamp();
  await db.collection('employerProfiles').doc(employerId).update({
    verificationStatus,
    verifiedBy: adminCaller.uid,
    verifiedAt: now,
    rejectionReason: verificationStatus === 'rejected' || verificationStatus === 'additional_docs_required' ? (reason || '') : '',
    updatedAt: now,
  });

  await db.collection('notifications').add({
    userId: employerId,
    title: `Business Verification ${verificationStatus}`,
    message: reason ? `Status: ${verificationStatus}. Note: ${reason}` : `Your employer profile is now ${verificationStatus}.`,
    type: 'system',
    relatedId: employerId,
    isRead: false,
    createdAt: now,
  });

  await db.collection('adminLogs').add({
    adminId: adminCaller.uid,
    action: 'VERIFY_EMPLOYER',
    targetId: employerId,
    targetType: 'employerProfile',
    details: { verificationStatus, reason: reason || '' },
    createdAt: now,
  });

  return { success: true };
});

export const verifyWorker = onCall(async (request) => {
  const adminCaller = requireAdmin(request);
  const { workerId, verificationStatus, reason } = request.data as {
    workerId: string;
    verificationStatus: 'verified' | 'rejected' | 'additional_docs_required';
    reason?: string;
  };

  if (!workerId || !['verified', 'rejected', 'additional_docs_required'].includes(verificationStatus)) {
    throw new HttpsError('invalid-argument', 'Valid workerId and verificationStatus required.');
  }

  const now = admin.firestore.FieldValue.serverTimestamp();
  await db.collection('workerProfiles').doc(workerId).update({
    verificationStatus,
    verifiedBy: adminCaller.uid,
    verifiedAt: now,
    rejectionReason: verificationStatus === 'rejected' || verificationStatus === 'additional_docs_required' ? (reason || '') : '',
    updatedAt: now,
  });

  await db.collection('notifications').add({
    userId: workerId,
    title: `Worker Verification ${verificationStatus}`,
    message: reason ? `Status: ${verificationStatus}. Note: ${reason}` : `Your worker profile is now ${verificationStatus}.`,
    type: 'system',
    relatedId: workerId,
    isRead: false,
    createdAt: now,
  });

  await db.collection('adminLogs').add({
    adminId: adminCaller.uid,
    action: 'VERIFY_WORKER',
    targetId: workerId,
    targetType: 'workerProfile',
    details: { verificationStatus, reason: reason || '' },
    createdAt: now,
  });

  return { success: true };
});

export const adminSuspendUser = onCall(async (request) => {
  const adminCaller = requireAdmin(request);
  const { uid, accountStatus, reason } = request.data as {
    uid: string;
    accountStatus: 'active' | 'suspended' | 'blocked';
    reason: string;
  };

  if (!uid || !['active', 'suspended', 'blocked'].includes(accountStatus)) {
    throw new HttpsError('invalid-argument', 'Valid uid and accountStatus required.');
  }

  const now = admin.firestore.FieldValue.serverTimestamp();
  await db.collection('users').doc(uid).update({
    accountStatus,
    updatedAt: now,
  });

  if (accountStatus !== 'active') {
    await auth.revokeRefreshTokens(uid);
    const openJobs = await db
      .collection('jobs')
      .where('employerId', '==', uid)
      .where('status', '==', 'open')
      .get();

    const batch = db.batch();
    openJobs.docs.forEach((doc) => {
      batch.update(doc.ref, { status: 'cancelled', updatedAt: now });
    });
    await batch.commit();
  }

  await db.collection('adminLogs').add({
    adminId: adminCaller.uid,
    action: accountStatus === 'active' ? 'REACTIVATE_USER' : 'SUSPEND_USER',
    targetId: uid,
    targetType: 'user',
    details: { accountStatus, reason: reason || '' },
    createdAt: now,
  });

  return { success: true };
});

export const updatePaymentStatus = onCall(async (request) => {
  const caller = requireAuth(request);
  const { transactionId, paymentStatus } = request.data as {
    transactionId: string;
    paymentStatus: 'pending' | 'paid' | 'disputed' | 'cancelled';
  };

  const txRef = db.collection('transactions').doc(transactionId);
  const txSnap = await txRef.get();
  if (!txSnap.exists) {
    throw new HttpsError('not-found', 'Transaction not found.');
  }

  const txData = txSnap.data()!;
  if (caller.token.role !== 'admin' && txData.employerId !== caller.uid) {
    throw new HttpsError('permission-denied', 'Unauthorized to modify payment status.');
  }

  await txRef.update({
    paymentStatus,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return { success: true };
});

export const manageReport = onCall(async (request) => {
  const adminCaller = requireAdmin(request);
  const { reportId, status, resolution } = request.data as {
    reportId: string;
    status: 'under_review' | 'resolved' | 'dismissed';
    resolution?: string;
  };

  const now = admin.firestore.FieldValue.serverTimestamp();
  const reportRef = db.collection('reports').doc(reportId);
  await reportRef.update({
    status,
    resolution: resolution || '',
    resolvedBy: adminCaller.uid,
    resolvedAt: now,
  });

  await db.collection('adminLogs').add({
    adminId: adminCaller.uid,
    action: 'MANAGE_REPORT',
    targetId: reportId,
    targetType: 'report',
    details: { status, resolution: resolution || '' },
    createdAt: now,
  });

  return { success: true };
});
