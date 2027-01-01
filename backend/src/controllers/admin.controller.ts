import { Response, NextFunction } from 'express';
import { AccountStatus, paginationQuerySchema } from '@workconnect/shared';
import { firebaseAuth, firestore, serverTimestamp } from '../config/firebase';
import { AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../utils/AppError';
import { comparePassword, hashPassword } from '../utils/crypto';
import { normalizeLocFields, serializeDoc, toIso, generateUniqueRegistrationId } from '../utils/firestoreHelpers';
import { buildPaginatedResult } from '../utils/pagination';
import { createAndDispatchNotification } from '../services/notification.service';
import { deleteStorageObject } from '../services/storage.service';

const logAdminAction = async (params: {
  adminId: string;
  action: string;
  module: string;
  targetId: string;
  targetType: string;
  previousValues?: unknown;
  updatedValues?: unknown;
  details?: Record<string, unknown>;
  result?: 'success' | 'failure';
}) => {
  await firestore.collection('adminLogs').add({
    adminId: params.adminId,
    action: params.action,
    module: params.module,
    targetId: params.targetId,
    targetType: params.targetType,
    previousValues: params.previousValues ?? null,
    updatedValues: params.updatedValues ?? null,
    details: params.details ?? {},
    result: params.result || 'success',
    createdAt: serverTimestamp(),
  });
};

export const getAnalytics = async (
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const [usersSnap, workerProfSnap, employerProfSnap, jobsSnap, appsSnap, reportsSnap] =
      await Promise.all([
        firestore.collection('users').get(),
        firestore.collection('workerProfiles').get(),
        firestore.collection('employerProfiles').get(),
        firestore.collection('jobs').get(),
        firestore.collection('applications').get(),
        firestore.collection('reports').get(),
      ]);

    const users = usersSnap.docs.map((d) => d.data()).filter((u) => !u.isDeleted);
    const totalUsers = users.length;
    const totalWorkers = users.filter((u) => u.role === 'worker').length;
    const totalEmployers = users.filter((u) => u.role === 'employer').length;
    const activeUsers = users.filter((u) => (u.accountStatus || 'active') === 'active').length;

    const workerProfs = workerProfSnap.docs.map((d) => d.data());
    const verifiedWorkers = workerProfs.filter((p) => p.verificationStatus === 'verified').length;
    const pendingWorkerVerifications = workerProfs.filter((p) =>
      ['pending', 'unverified', 'additional_docs_required'].includes(p.verificationStatus || 'pending')
    ).length;

    const employerProfs = employerProfSnap.docs.map((d) => d.data());
    const verifiedEmployers = employerProfs.filter((p) => p.verificationStatus === 'verified').length;
    const pendingEmployerVerifications = employerProfs.filter((p) =>
      ['pending', 'unverified', 'additional_docs_required'].includes(p.verificationStatus || 'pending')
    ).length;

    const now = new Date();
    const jobs = jobsSnap.docs.map((d) => d.data());
    const totalJobs = jobs.length;
    const activeJobs = jobs.filter((j) => {
      const dl = toIso(j.deadline);
      return ['open', 'active'].includes(j.status) && (!dl || new Date(dl) >= now);
    }).length;
    const completedJobs = jobs.filter((j) => j.status === 'completed').length;
    const confirmedWorkers = jobs.reduce((sum, j) => sum + Number(j.acceptedWorkers || 0), 0);

    const applicationsByStatus: Record<string, number> = {};
    appsSnap.docs.forEach((d) => {
      const st = String(d.data().status || 'applied');
      applicationsByStatus[st] = (applicationsByStatus[st] || 0) + 1;
    });

    const jobsByType: Record<string, number> = {};
    jobs.forEach((j) => {
      const jt = String(j.jobType || 'other');
      jobsByType[jt] = (jobsByType[jt] || 0) + 1;
    });

    const reports = reportsSnap.docs.map((d) => d.data());
    const openReports = reports.filter((r) => ['open', 'under_review'].includes(r.status)).length;
    const resolvedReports = reports.filter((r) => ['resolved', 'dismissed'].includes(r.status)).length;

    res.status(200).json({
      success: true,
      data: {
        analytics: {
          totalUsers,
          totalWorkers,
          verifiedWorkers,
          pendingWorkerVerifications,
          totalEmployers,
          verifiedEmployers,
          pendingEmployerVerifications,
          activeUsers,
          totalJobs,
          activeJobs,
          completedJobs,
          confirmedWorkers,
          totalApplications: appsSnap.size,
          openReports,
          resolvedReports,
          applicationsByStatus,
          jobsByType,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

export const listUsers = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const snap = await firestore.collection('users').get();
    let items = snap.docs
      .map((d) => serializeDoc<Record<string, unknown>>(d)!)
      .filter((u) => !u.isDeleted);

    // Lazily assign unique registrationId to any legacy users that don't have one yet
    const missingReg = items.filter((u) => !u.registrationId);
    if (missingReg.length > 0) {
      const batch = firestore.batch();
      for (const u of missingReg) {
        const regId = await generateUniqueRegistrationId(firestore, String(u.role || 'worker'));
        u.registrationId = regId;
        batch.update(firestore.collection('users').doc(String(u.id)), { registrationId: regId });
      }
      await batch.commit().catch(() => null);
    }

    if (typeof req.query.role === 'string' && req.query.role) {
      items = items.filter((u) => u.role === req.query.role);
    }
    if (req.query.isActive === 'true') {
      items = items.filter((u) => (u.accountStatus || 'active') === 'active');
    }
    if (req.query.isActive === 'false') {
      items = items.filter((u) => (u.accountStatus || 'active') !== 'active');
    }

    items.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const total = items.length;
    const start = (parsed.page - 1) * parsed.limit;

    res.status(200).json({
      success: true,
      data: buildPaginatedResult(items.slice(start, start + parsed.limit), total, parsed.page, parsed.limit),
    });
  } catch (err) {
    next(err);
  }
};

export const lookupUserByRegistrationId = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      throw new AppError(400, 'MISSING_QUERY', 'Registration ID is required');
    }
    const qUpper = q.toUpperCase();
    let userSnap = await firestore
      .collection('users')
      .where('registrationId', '==', qUpper)
      .limit(1)
      .get();

    let userDoc: FirebaseFirestore.DocumentSnapshot | null = userSnap.empty ? null : userSnap.docs[0];
    if (!userDoc) {
      const byUid = await firestore.collection('users').doc(q).get();
      if (byUid.exists) userDoc = byUid;
    }
    if (!userDoc || userDoc.data()?.isDeleted) {
      throw new AppError(404, 'USER_NOT_FOUND', `No user found with ID "${q}"`);
    }

    const userData = serializeDoc<Record<string, unknown>>(userDoc)!;
    const role = String(userData.role || 'worker');
    const profileCol = role === 'employer' ? 'employerProfiles' : 'workerProfiles';
    const profSnap = await firestore.collection(profileCol).doc(userDoc.id).get();
    const profData = profSnap.exists ? serializeDoc<Record<string, unknown>>(profSnap) : {};

    res.status(200).json({
      success: true,
      data: {
        user: {
          ...profData,
          ...userData,
          id: userDoc.id,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

export const createUserByAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { name, email, phone, password, role, location, companyName } = req.body as {
      name: string;
      email: string;
      phone: string;
      password: string;
      role: 'worker' | 'employer';
      location?: { country?: string; state: string; district: string; taluk?: string; area?: string; pincode: string };
      companyName?: string;
    };

    if (!['worker', 'employer'].includes(role)) {
      throw new AppError(400, 'INVALID_ROLE', 'Role must be worker or employer');
    }

    const normEmail = email.trim().toLowerCase();
    const normPhone = phone.trim();
    const [byEmail, byPhone] = await Promise.all([
      firestore.collection('users').where('email', '==', normEmail).get(),
      normPhone ? firestore.collection('users').where('phoneNumber', '==', normPhone).get() : Promise.resolve(null),
    ]);

    const allMatches = [...byEmail.docs, ...(byPhone ? byPhone.docs : [])];
    for (const d of allMatches) {
      if (d.data()?.isDeleted) {
        await Promise.all([
          firestore.collection('users').doc(d.id).delete().catch(() => undefined),
          firestore.collection('workerProfiles').doc(d.id).delete().catch(() => undefined),
          firestore.collection('employerProfiles').doc(d.id).delete().catch(() => undefined),
          firebaseAuth.deleteUser(d.id).catch(() => undefined),
        ]);
      } else {
        throw new AppError(409, 'DUPLICATE_USER', 'A user with this email or phone already exists');
      }
    }

    let fbUser;
    try {
      fbUser = await firebaseAuth.createUser({
        email: normEmail,
        password: password || 'TempPass123!',
        displayName: name.trim(),
      });
    } catch (fbErr: unknown) {
      if ((fbErr as { code?: string })?.code === 'auth/email-already-exists') {
        const oldAuthUser = await firebaseAuth.getUserByEmail(normEmail).catch(() => null);
        if (oldAuthUser) {
          await firebaseAuth.deleteUser(oldAuthUser.uid).catch(() => undefined);
        }
        fbUser = await firebaseAuth.createUser({
          email: normEmail,
          password: password || 'TempPass123!',
          displayName: name.trim(),
        });
      } else {
        throw fbErr;
      }
    }
    await firebaseAuth.setCustomUserClaims(fbUser.uid, { role });

    const { location: normLoc, flat } = normalizeLocFields({
      country: location?.country || 'India',
      state: location?.state || 'Tamil Nadu',
      district: location?.district || 'Chennai',
      taluk: location?.taluk || 'Velachery',
      city: location?.taluk || 'Velachery',
      area: location?.area || 'Velachery',
      locality: location?.area || 'Velachery',
      pincode: location?.pincode || '600042',
    });

    const registrationId = await generateUniqueRegistrationId(firestore, role);
    await firestore.collection('users').doc(fbUser.uid).set({
      uid: fbUser.uid,
      firebaseUid: fbUser.uid,
      registrationId,
      fullName: name.trim(),
      name: name.trim(),
      email: normEmail,
      phoneNumber: phone.trim(),
      phone: phone.trim(),
      passwordHash: await hashPassword(password || 'TempPass123!'),
      role,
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

    if (role === 'worker') {
      await firestore.collection('workerProfiles').doc(fbUser.uid).set({
        userId: fbUser.uid,
        skills: [],
        jobCategories: [],
        isAvailable: true,
        verifiedPhoneNumber: phone.trim(),
        whatsappConsent: true,
        verificationStatus: 'pending',
        ...flat,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await firestore.collection('employerProfiles').doc(fbUser.uid).set({
        userId: fbUser.uid,
        companyName: companyName || name.trim(),
        businessName: companyName || name.trim(),
        ownerName: name.trim(),
        businessType: 'small-business',
        phoneNumber: phone.trim(),
        businessPhone: phone.trim(),
        whatsappNumber: phone.trim(),
        whatsappConsent: true,
        email: normEmail,
        location: normLoc,
        ...flat,
        verificationStatus: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await logAdminAction({
      adminId: req.user!.uid,
      action: 'CREATE_USER',
      module: role === 'worker' ? 'workers' : 'employers',
      targetId: fbUser.uid,
      targetType: 'user',
      updatedValues: { name, email: normEmail, role },
    });

    const created = await firestore.collection('users').doc(fbUser.uid).get();
    res.status(201).json({ success: true, data: { user: serializeDoc(created) } });
  } catch (err) {
    next(err);
  }
};

export const updateUserByAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const targetUid = String(req.params.id);
    const ref = firestore.collection('users').doc(targetUid);
    const snap = await ref.get();
    if (!snap.exists || snap.data()!.isDeleted) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }

    const prev = snap.data()!;
    const { name, phone, location } = req.body as {
      name?: string;
      phone?: string;
      location?: { country?: string; state: string; district: string; taluk?: string; area?: string; pincode: string };
    };

    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (name) {
      updates.fullName = name.trim();
      updates.name = name.trim();
    }
    if (phone) {
      updates.phoneNumber = phone.trim();
      updates.phone = phone.trim();
    }
    if (location) {
      const { location: normLoc, flat } = normalizeLocFields({
        country: location.country || 'India',
        state: location.state,
        district: location.district,
        taluk: location.taluk,
        city: location.taluk,
        area: location.area,
        locality: location.area,
        pincode: location.pincode,
      });
      updates.location = normLoc;
      Object.assign(updates, flat);
    }

    await ref.update(updates);
    await logAdminAction({
      adminId: req.user!.uid,
      action: 'UPDATE_USER',
      module: prev.role === 'employer' ? 'employers' : 'workers',
      targetId: targetUid,
      targetType: 'user',
      previousValues: { name: prev.fullName, phone: prev.phoneNumber },
      updatedValues: { name, phone },
    });

    res.status(200).json({ success: true, data: { user: serializeDoc(await ref.get()) } });
  } catch (err) {
    next(err);
  }
};

export const deleteUserByAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const targetUid = String(req.params.id);
    if (targetUid === req.user!.uid) {
      throw new AppError(400, 'INVALID_ACTION', 'Cannot delete your own admin account');
    }

    const ref = firestore.collection('users').doc(targetUid);
    const wpRef = firestore.collection('workerProfiles').doc(targetUid);
    const epRef = firestore.collection('employerProfiles').doc(targetUid);
    const [snap, wpSnap, epSnap] = await Promise.all([ref.get(), wpRef.get(), epRef.get()]);

    if (!snap.exists && !wpSnap.exists && !epSnap.exists) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }

    if (snap.data()?.role === 'employer') {
      const jobSnaps = await firestore.collection('jobs').where('employerId', '==', targetUid).get();
      if (!jobSnaps.empty) {
        const batch = firestore.batch();
        jobSnaps.docs.forEach((d) => {
          if (['open', 'active'].includes(d.data().status)) {
            batch.update(d.ref, { status: 'removed', updatedAt: serverTimestamp() });
          }
        });
        await batch.commit();
      }
    }

    await Promise.all([
      snap.exists ? ref.delete().catch(() => undefined) : Promise.resolve(),
      wpSnap.exists ? wpRef.delete().catch(() => undefined) : Promise.resolve(),
      epSnap.exists ? epRef.delete().catch(() => undefined) : Promise.resolve(),
      firebaseAuth.deleteUser(targetUid).catch(() => undefined),
    ]);

    const roleHint = snap.exists ? snap.data()?.role : epSnap.exists ? 'employer' : 'worker';
    await logAdminAction({
      adminId: req.user!.uid,
      action: 'DELETE_USER',
      module: roleHint === 'employer' ? 'employers' : 'workers',
      targetId: targetUid,
      targetType: 'user',
    });

    res.status(200).json({ success: true, message: 'User removed safely' });
  } catch (err) {
    next(err);
  }
};

export const bulkUserAction = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { userIds, action, reason } = req.body as {
      userIds: string[];
      action: 'activate' | 'suspend' | 'delete';
      reason?: string;
    };

    if (!Array.isArray(userIds) || userIds.length === 0) {
      throw new AppError(400, 'INVALID_INPUT', 'userIds array is required');
    }

    const batch = firestore.batch();
    let affected = 0;

    for (const uid of userIds) {
      if (uid === req.user!.uid) continue;
      const ref = firestore.collection('users').doc(uid);
      if (action === 'activate') {
        batch.update(ref, { accountStatus: 'active', isActive: true, updatedAt: serverTimestamp() });
      } else if (action === 'suspend') {
        batch.update(ref, { accountStatus: 'suspended', isActive: false, updatedAt: serverTimestamp() });
      } else if (action === 'delete') {
        batch.delete(ref);
        batch.delete(firestore.collection('workerProfiles').doc(uid));
        batch.delete(firestore.collection('employerProfiles').doc(uid));
        await firebaseAuth.deleteUser(uid).catch(() => undefined);
      }
      affected++;
    }

    await batch.commit();
    await logAdminAction({
      adminId: req.user!.uid,
      action: `BULK_${action.toUpperCase()}`,
      module: 'users',
      targetId: userIds.join(','),
      targetType: 'user',
      details: { count: affected, reason: reason || '' },
    });

    res.status(200).json({ success: true, data: { affected } });
  } catch (err) {
    next(err);
  }
};

export const updateUserStatus = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { isActive, accountStatus, reason } = req.body as {
      isActive?: boolean;
      accountStatus?: AccountStatus;
      reason: string;
    };
    const targetUid = String(req.params.id);
    const userRef = firestore.collection('users').doc(targetUid);
    const snap = await userRef.get();

    if (!snap.exists || snap.data()!.isDeleted) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }
    if (targetUid === req.user!.uid) {
      throw new AppError(400, 'INVALID_ACTION', 'Cannot suspend your own admin account');
    }

    const prevStatus = snap.data()!.accountStatus || 'active';
    const newStatus: AccountStatus = accountStatus || (isActive === false ? 'suspended' : 'active');
    const nowActive = newStatus === 'active';

    await userRef.update({
      accountStatus: newStatus,
      isActive: nowActive,
      updatedAt: serverTimestamp(),
    });

    if (!nowActive) {
      await firebaseAuth.revokeRefreshTokens(targetUid).catch(() => undefined);
      const tokenSnaps = await firestore
        .collection('refreshTokens')
        .where('userId', '==', targetUid)
        .get();
      const jobSnaps =
        snap.data()!.role === 'employer'
          ? await firestore.collection('jobs').where('employerId', '==', targetUid).get()
          : null;

      const batch = firestore.batch();
      tokenSnaps.docs.forEach((d) => batch.update(d.ref, { revokedAt: new Date() }));
      jobSnaps?.docs.forEach((d) => {
        if (['open', 'active'].includes(d.data().status)) {
          batch.update(d.ref, { status: 'removed', updatedAt: serverTimestamp() });
        }
      });
      await batch.commit();
    }

    await logAdminAction({
      adminId: req.user!.uid,
      action: nowActive ? 'ACTIVATE_USER' : 'SUSPEND_USER',
      module: 'users',
      targetId: targetUid,
      targetType: 'user',
      previousValues: { accountStatus: prevStatus },
      updatedValues: { accountStatus: newStatus },
      details: { reason },
    });

    const updated = await userRef.get();
    res.status(200).json({ success: true, data: { user: serializeDoc(updated) } });
  } catch (err) {
    next(err);
  }
};

export const listJobs = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const snap = await firestore.collection('jobs').get();
    let items = snap.docs.map((d) => serializeDoc<Record<string, unknown>>(d)!);

    if (typeof req.query.status === 'string' && req.query.status) {
      items = items.filter((j) => j.status === req.query.status);
    }

    items.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const total = items.length;
    const start = (parsed.page - 1) * parsed.limit;

    res.status(200).json({
      success: true,
      data: buildPaginatedResult(items.slice(start, start + parsed.limit), total, parsed.page, parsed.limit),
    });
  } catch (err) {
    next(err);
  }
};

export const updateJobByAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const jobRef = firestore.collection('jobs').doc(String(req.params.id));
    const snap = await jobRef.get();
    if (!snap.exists) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
    }

    const prev = snap.data()!;
    const allowed = ['title', 'category', 'description', 'status', 'jobType', 'requiredWorkers', 'vacancies', 'salary'];
    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    for (const k of allowed) {
      if (req.body[k] !== undefined) updates[k] = req.body[k];
    }

    await jobRef.update(updates);
    await logAdminAction({
      adminId: req.user!.uid,
      action: 'UPDATE_JOB',
      module: 'jobs',
      targetId: jobRef.id,
      targetType: 'job',
      previousValues: { title: prev.title, status: prev.status },
      updatedValues: updates,
    });

    res.status(200).json({ success: true, data: { job: serializeDoc(await jobRef.get()) } });
  } catch (err) {
    next(err);
  }
};

export const deleteJobByAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const jobRef = firestore.collection('jobs').doc(String(req.params.id));
    const snap = await jobRef.get();
    if (!snap.exists) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
    }

    await jobRef.delete();
    await logAdminAction({
      adminId: req.user!.uid,
      action: 'DELETE_JOB',
      module: 'jobs',
      targetId: jobRef.id,
      targetType: 'job',
    });

    res.status(200).json({ success: true, message: 'Job deleted' });
  } catch (err) {
    next(err);
  }
};

export const removeJobImageByAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const jobRef = firestore.collection('jobs').doc(String(req.params.id));
    const snap = await jobRef.get();
    if (!snap.exists) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
    }
    const imageUrl = String(req.body?.imageUrl || req.query?.imageUrl || '').trim();
    if (!imageUrl) {
      throw new AppError(400, 'MISSING_IMAGE_URL', 'imageUrl is required');
    }
    const data = snap.data()!;
    const currentImages = Array.isArray(data.images) ? (data.images as string[]) : [];
    const currentItems = Array.isArray(data.imageItems)
      ? (data.imageItems as Array<Record<string, unknown>>)
      : [];

    const removedItem = currentItems.find((it) => String(it.url || '') === imageUrl);
    const nextImages = currentImages.filter((u) => u !== imageUrl);
    const nextItems = currentItems.filter((it) => String(it.url || '') !== imageUrl);

    await jobRef.update({
      images: nextImages,
      imageItems: nextItems,
      updatedAt: serverTimestamp(),
    });

    if (removedItem?.key) {
      await deleteStorageObject(String(removedItem.key));
    }

    await logAdminAction({
      adminId: req.user!.uid,
      action: 'REMOVE_JOB_IMAGE',
      module: 'jobs',
      targetId: jobRef.id,
      targetType: 'job',
      previousValues: { imageUrl },
      updatedValues: { remainingCount: nextImages.length },
    });

    res.status(200).json({ success: true, data: { images: nextImages, imageItems: nextItems } });
  } catch (err) {
    next(err);
  }
};

export const updateJobStatus = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { status, reason } = req.body as { status: string; reason: string };
    const jobRef = firestore.collection('jobs').doc(String(req.params.id));
    const snap = await jobRef.get();
    if (!snap.exists) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
    }

    const prevStatus = snap.data()!.status;
    await jobRef.update({ status, updatedAt: serverTimestamp() });
    await logAdminAction({
      adminId: req.user!.uid,
      action: status === 'removed' || status === 'cancelled' ? 'REMOVE_JOB' : 'RESTORE_JOB',
      module: 'jobs',
      targetId: jobRef.id,
      targetType: 'job',
      previousValues: { status: prevStatus },
      updatedValues: { status },
      details: { reason },
    });

    const updated = await jobRef.get();
    res.status(200).json({ success: true, data: { job: serializeDoc(updated) } });
  } catch (err) {
    next(err);
  }
};

export const listReports = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const snap = await firestore.collection('reports').get();
    let items = snap.docs.map((d) => serializeDoc<Record<string, unknown>>(d)!);

    if (typeof req.query.status === 'string' && req.query.status) {
      items = items.filter((r) => r.status === req.query.status);
    }

    items.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const total = items.length;
    const start = (parsed.page - 1) * parsed.limit;

    res.status(200).json({
      success: true,
      data: buildPaginatedResult(items.slice(start, start + parsed.limit), total, parsed.page, parsed.limit),
    });
  } catch (err) {
    next(err);
  }
};

export const updateReport = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { status, resolution, assignedAdminId } = req.body;
    const reportRef = firestore.collection('reports').doc(String(req.params.id));
    const snap = await reportRef.get();
    if (!snap.exists) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found');
    }

    const updates: Record<string, unknown> = { status, updatedAt: serverTimestamp() };
    if (resolution !== undefined) updates.resolution = resolution;
    if (assignedAdminId !== undefined) updates.assignedAdminId = assignedAdminId;
    if (status === 'resolved' || status === 'dismissed') {
      updates.resolvedBy = req.user!.uid;
      updates.resolvedAt = serverTimestamp();
    }

    await reportRef.update(updates);
    await logAdminAction({
      adminId: req.user!.uid,
      action: 'UPDATE_REPORT',
      module: 'complaints',
      targetId: reportRef.id,
      targetType: 'report',
      previousValues: { status: snap.data()!.status },
      updatedValues: { status, resolution: resolution || '' },
    });

    if (status === 'resolved' || status === 'dismissed') {
      await createAndDispatchNotification({
        userId: String(snap.data()!.reporterId),
        title: 'Report Updated',
        message: `Your report has been marked as ${status}.`,
        type: 'report_resolved',
        relatedId: reportRef.id,
      });
    }

    const updated = await reportRef.get();
    res.status(200).json({ success: true, data: { report: serializeDoc(updated) } });
  } catch (err) {
    next(err);
  }
};

export const listAuditLogs = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const snap = await firestore.collection('adminLogs').get();
    const items = snap.docs.map((d) => serializeDoc<Record<string, unknown>>(d)!);
    items.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    const total = items.length;
    const start = (parsed.page - 1) * parsed.limit;
    res.status(200).json({
      success: true,
      data: buildPaginatedResult(items.slice(start, start + parsed.limit), total, parsed.page, parsed.limit),
    });
  } catch (err) {
    next(err);
  }
};

export const listEmployerVerifications = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const snap = await firestore.collection('employerProfiles').get();
    let items: Array<Record<string, unknown>> = snap.docs.map((d) => serializeDoc<Record<string, unknown>>(d)!);
    if (typeof req.query.status === 'string' && req.query.status) {
      items = items.filter((e) => e.verificationStatus === req.query.status);
    }
    const total = items.length;
    const start = (parsed.page - 1) * parsed.limit;
    res.status(200).json({
      success: true,
      data: buildPaginatedResult(items.slice(start, start + parsed.limit), total, parsed.page, parsed.limit),
    });
  } catch (err) {
    next(err);
  }
};

export const verifyEmployerProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { verificationStatus, reason } = req.body as {
      verificationStatus: 'verified' | 'rejected' | 'additional_docs_required';
      reason?: string;
    };
    const employerId = String(req.params.id);
    const ref = firestore.collection('employerProfiles').doc(employerId);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new AppError(404, 'PROFILE_NOT_FOUND', 'Employer profile not found');
    }

    const prevStatus = snap.data()!.verificationStatus || 'pending';
    await ref.update({
      verificationStatus,
      verifiedBy: req.user!.uid,
      verifiedAt: serverTimestamp(),
      rejectionReason:
        verificationStatus === 'rejected' || verificationStatus === 'additional_docs_required'
          ? reason || ''
          : '',
      updatedAt: serverTimestamp(),
    });

    await createAndDispatchNotification({
      userId: employerId,
      title: `Employer Verification ${verificationStatus}`,
      message: reason
        ? `Status: ${verificationStatus}. Note: ${reason}`
        : `Your business profile is now ${verificationStatus}.`,
      type: 'system',
      relatedId: employerId,
    });

    await logAdminAction({
      adminId: req.user!.uid,
      action: 'VERIFY_EMPLOYER',
      module: 'employerVerification',
      targetId: employerId,
      targetType: 'employerProfile',
      previousValues: { verificationStatus: prevStatus },
      updatedValues: { verificationStatus },
      details: { reason: reason || '' },
    });

    res.status(200).json({ success: true, data: { profile: serializeDoc(await ref.get()) } });
  } catch (err) {
    next(err);
  }
};

export const listWorkerVerifications = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const [profSnap, usersSnap] = await Promise.all([
      firestore.collection('workerProfiles').get(),
      firestore.collection('users').where('role', '==', 'worker').get(),
    ]);

    const userMap = new Map<string, Record<string, unknown>>();
    usersSnap.docs.forEach((d) => userMap.set(d.id, serializeDoc<Record<string, unknown>>(d)!));

    let items: Array<Record<string, unknown>> = profSnap.docs.map((d) => {
      const p = serializeDoc<Record<string, unknown>>(d)!;
      const u = userMap.get(d.id) || {};
      return {
        ...p,
        fullName: u.fullName || u.name || '',
        email: u.email || '',
        phoneNumber: u.phoneNumber || u.phone || '',
        profileImageUrl: u.profileImageUrl || u.profileImage || '',
        accountStatus: u.accountStatus || 'active',
        location: u.location || null,
      };
    });

    if (typeof req.query.status === 'string' && req.query.status) {
      items = items.filter((w) => (w.verificationStatus || 'pending') === req.query.status);
    }

    const total = items.length;
    const start = (parsed.page - 1) * parsed.limit;
    res.status(200).json({
      success: true,
      data: buildPaginatedResult(items.slice(start, start + parsed.limit), total, parsed.page, parsed.limit),
    });
  } catch (err) {
    next(err);
  }
};

export const verifyWorkerProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { verificationStatus, reason } = req.body as {
      verificationStatus: 'verified' | 'rejected' | 'additional_docs_required';
      reason?: string;
    };
    const workerId = String(req.params.id);
    const ref = firestore.collection('workerProfiles').doc(workerId);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new AppError(404, 'PROFILE_NOT_FOUND', 'Worker profile not found');
    }

    const prevStatus = snap.data()!.verificationStatus || 'pending';
    await ref.update({
      verificationStatus,
      verifiedBy: req.user!.uid,
      verifiedAt: serverTimestamp(),
      rejectionReason:
        verificationStatus === 'rejected' || verificationStatus === 'additional_docs_required'
          ? reason || ''
          : '',
      updatedAt: serverTimestamp(),
    });

    await createAndDispatchNotification({
      userId: workerId,
      title: `Worker Verification ${verificationStatus}`,
      message: reason
        ? `Status: ${verificationStatus}. Note: ${reason}`
        : `Your worker profile is now ${verificationStatus}.`,
      type: 'system',
      relatedId: workerId,
    });

    await logAdminAction({
      adminId: req.user!.uid,
      action: 'VERIFY_WORKER',
      module: 'workerVerification',
      targetId: workerId,
      targetType: 'workerProfile',
      previousValues: { verificationStatus: prevStatus },
      updatedValues: { verificationStatus },
      details: { reason: reason || '' },
    });

    res.status(200).json({ success: true, data: { profile: serializeDoc(await ref.get()) } });
  } catch (err) {
    next(err);
  }
};

export const listAllApplications = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const snap = await firestore.collection('applications').get();
    const items = snap.docs.map((d) => serializeDoc<Record<string, unknown>>(d)!);
    items.sort((a, b) => String(b.appliedAt || '').localeCompare(String(a.appliedAt || '')));
    const total = items.length;
    const start = (parsed.page - 1) * parsed.limit;
    res.status(200).json({
      success: true,
      data: buildPaginatedResult(items.slice(start, start + parsed.limit), total, parsed.page, parsed.limit),
    });
  } catch (err) {
    next(err);
  }
};

export const updateApplicationByAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { status } = req.body as { status: string };
    const ref = firestore.collection('applications').doc(String(req.params.id));
    const snap = await ref.get();
    if (!snap.exists) {
      throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found');
    }
    const prev = snap.data()!;
    await ref.update({ status, updatedAt: serverTimestamp() });
    await logAdminAction({
      adminId: req.user!.uid,
      action: 'UPDATE_APPLICATION',
      module: 'applications',
      targetId: ref.id,
      targetType: 'application',
      previousValues: { status: prev.status },
      updatedValues: { status },
    });
    res.status(200).json({ success: true, data: { application: serializeDoc(await ref.get()) } });
  } catch (err) {
    next(err);
  }
};

export const deleteApplicationByAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ref = firestore.collection('applications').doc(String(req.params.id));
    const snap = await ref.get();
    if (!snap.exists) {
      throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found');
    }
    await ref.delete();
    await logAdminAction({
      adminId: req.user!.uid,
      action: 'DELETE_APPLICATION',
      module: 'applications',
      targetId: ref.id,
      targetType: 'application',
    });
    res.status(200).json({ success: true, message: 'Application removed' });
  } catch (err) {
    next(err);
  }
};

export const listAllAttendance = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const snap = await firestore.collection('attendance').get();
    const items = snap.docs.map((d) => serializeDoc<Record<string, unknown>>(d)!);
    const total = items.length;
    const start = (parsed.page - 1) * parsed.limit;
    res.status(200).json({
      success: true,
      data: buildPaginatedResult(items.slice(start, start + parsed.limit), total, parsed.page, parsed.limit),
    });
  } catch (err) {
    next(err);
  }
};

export const updateAttendanceByAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { status, notes } = req.body as { status: string; notes?: string };
    const ref = firestore.collection('attendance').doc(String(req.params.id));
    const snap = await ref.get();
    if (!snap.exists) {
      throw new AppError(404, 'NOT_FOUND', 'Attendance record not found');
    }
    const prev = snap.data()!;
    await ref.update({
      status,
      ...(notes !== undefined ? { notes } : {}),
      correctedBy: req.user!.uid,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      adminId: req.user!.uid,
      action: 'CORRECT_ATTENDANCE',
      module: 'attendance',
      targetId: ref.id,
      targetType: 'attendance',
      previousValues: { status: prev.status, notes: prev.notes },
      updatedValues: { status, notes },
    });
    res.status(200).json({ success: true, data: { attendance: serializeDoc(await ref.get()) } });
  } catch (err) {
    next(err);
  }
};

export const listAllTransactions = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const snap = await firestore.collection('transactions').get();
    const items = snap.docs.map((d) => serializeDoc<Record<string, unknown>>(d)!);
    const total = items.length;
    const start = (parsed.page - 1) * parsed.limit;
    res.status(200).json({
      success: true,
      data: buildPaginatedResult(items.slice(start, start + parsed.limit), total, parsed.page, parsed.limit),
    });
  } catch (err) {
    next(err);
  }
};

export const updateTransactionByAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { paymentStatus, notes } = req.body as { paymentStatus: string; notes?: string };
    const ref = firestore.collection('transactions').doc(String(req.params.id));
    const snap = await ref.get();
    if (!snap.exists) {
      throw new AppError(404, 'NOT_FOUND', 'Transaction not found');
    }
    const prev = snap.data()!;
    await ref.update({
      paymentStatus,
      ...(notes !== undefined ? { notes } : {}),
      updatedBy: req.user!.uid,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      adminId: req.user!.uid,
      action: 'UPDATE_PAYMENT_STATUS',
      module: 'payments',
      targetId: ref.id,
      targetType: 'transaction',
      previousValues: { paymentStatus: prev.paymentStatus },
      updatedValues: { paymentStatus },
    });
    res.status(200).json({ success: true, data: { transaction: serializeDoc(await ref.get()) } });
  } catch (err) {
    next(err);
  }
};

export const createCategory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { name, description, subcategories, icon, sortOrder, isActive } = req.body as {
      name: string;
      description?: string;
      subcategories?: string[];
      icon?: string;
      sortOrder?: number;
      isActive?: boolean;
    };
    if (!name || !name.trim()) {
      throw new AppError(400, 'INVALID_CATEGORY', 'Category name is required');
    }
    const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const cleanSubs = Array.isArray(subcategories)
      ? subcategories.map((s) => String(s).trim()).filter(Boolean)
      : [];
    const ref = firestore.collection('categories').doc(slug);
    await ref.set({
      name: name.trim(),
      description: description || '',
      subcategories: cleanSubs,
      icon: icon || 'briefcase',
      sortOrder: typeof sortOrder === 'number' ? sortOrder : 100,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      adminId: req.user!.uid,
      action: 'CREATE_CATEGORY',
      module: 'categories',
      targetId: slug,
      targetType: 'category',
      updatedValues: { name: name.trim(), subcategories: cleanSubs },
    });
    res.status(201).json({ success: true, data: { category: serializeDoc(await ref.get()) } });
  } catch (err) {
    next(err);
  }
};

export const updateCategory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { name, description, isActive, subcategories, icon, sortOrder } = req.body as {
      name?: string;
      description?: string;
      isActive?: boolean;
      subcategories?: string[];
      icon?: string;
      sortOrder?: number;
    };
    const ref = firestore.collection('categories').doc(String(req.params.id));
    const snap = await ref.get();
    if (!snap.exists) {
      throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    }
    const prev = snap.data()!;
    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (name !== undefined) updates.name = name.trim();
    if (description !== undefined) updates.description = description;
    if (isActive !== undefined) updates.isActive = isActive;
    if (Array.isArray(subcategories)) {
      updates.subcategories = subcategories.map((s) => String(s).trim()).filter(Boolean);
    }
    if (icon !== undefined) updates.icon = icon;
    if (typeof sortOrder === 'number') updates.sortOrder = sortOrder;

    await ref.update(updates);
    await logAdminAction({
      adminId: req.user!.uid,
      action: 'UPDATE_CATEGORY',
      module: 'categories',
      targetId: ref.id,
      targetType: 'category',
      previousValues: { name: prev.name, isActive: prev.isActive },
      updatedValues: updates,
    });
    res.status(200).json({ success: true, data: { category: serializeDoc(await ref.get()) } });
  } catch (err) {
    next(err);
  }
};

export const deleteCategory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ref = firestore.collection('categories').doc(String(req.params.id));
    const snap = await ref.get();
    if (!snap.exists) {
      throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    }

    const catName = String(snap.data()!.name || '').toLowerCase();
    const activeJobsSnap = await firestore
      .collection('jobs')
      .where('status', 'in', ['open', 'active'])
      .get();

    const dependentJobs = activeJobsSnap.docs.filter(
      (d) => String(d.data().category || '').toLowerCase() === catName
    );
    if (dependentJobs.length > 0) {
      throw new AppError(
        409,
        'CATEGORY_IN_USE',
        `Cannot delete category "${snap.data()!.name}" because ${dependentJobs.length} active job(s) depend on it`
      );
    }

    await ref.delete();
    await logAdminAction({
      adminId: req.user!.uid,
      action: 'DELETE_CATEGORY',
      module: 'categories',
      targetId: ref.id,
      targetType: 'category',
    });
    res.status(200).json({ success: true, message: 'Category deleted' });
  } catch (err) {
    next(err);
  }
};

export const sendAdminNotification = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { targetGroup, userId, title, message, link } = req.body as {
      targetGroup?: 'user' | 'all_workers' | 'all_employers' | 'all_users';
      userId?: string;
      title: string;
      message: string;
      link?: string;
    };

    if (!title || !message) {
      throw new AppError(400, 'INVALID_NOTIFICATION', 'Title and message are required');
    }

    const cleanLink = typeof link === 'string' ? link.trim() : '';
    if (cleanLink && !/^https?:\/\/\S+$/i.test(cleanLink)) {
      throw new AppError(400, 'INVALID_LINK', 'Link must be a valid http:// or https:// URL');
    }

    let recipientIds: string[] = [];
    if (userId) {
      recipientIds = [userId];
    } else {
      const snap = await firestore.collection('users').get();
      recipientIds = snap.docs
        .filter((d) => {
          const u = d.data();
          if (u.isDeleted || (u.accountStatus || 'active') !== 'active') return false;
          if (targetGroup === 'all_workers') return u.role === 'worker';
          if (targetGroup === 'all_employers') return u.role === 'employer';
          return u.role === 'worker' || u.role === 'employer';
        })
        .map((d) => d.id);
    }

    const broadcastId = `bc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const resolvedGroup = targetGroup || (userId ? 'user' : 'all_users');

    await Promise.all(
      recipientIds.map((uid) =>
        createAndDispatchNotification({
          userId: uid,
          title: title.trim(),
          message: message.trim(),
          type: 'system',
          link: cleanLink || undefined,
          broadcastId,
          targetGroup: resolvedGroup,
          sentByAdmin: true,
        })
      )
    );

    await logAdminAction({
      adminId: req.user!.uid,
      action: 'SEND_NOTIFICATION',
      module: 'notifications',
      targetId: broadcastId,
      targetType: 'system',
      details: { count: recipientIds.length, title, link: cleanLink, targetGroup: resolvedGroup },
    });

    res.status(201).json({ success: true, data: { sentCount: recipientIds.length, broadcastId } });
  } catch (err) {
    next(err);
  }
};

export const listAdminNotifications = async (
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const snap = await firestore.collection('notifications').where('type', '==', 'system').get();
    const grouped = new Map<
      string,
      {
        id: string;
        broadcastId: string | null;
        title: string;
        message: string;
        link: string;
        targetGroup: string;
        recipientCount: number;
        createdAt: string | null;
      }
    >();

    for (const d of snap.docs) {
      const data = serializeDoc<Record<string, unknown>>(d)!;
      const bId = data.broadcastId ? String(data.broadcastId) : '';
      const key = bId || `${String(data.title || '')}::${String(data.message || '')}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.recipientCount += 1;
      } else {
        grouped.set(key, {
          id: bId || d.id,
          broadcastId: bId || null,
          title: String(data.title || ''),
          message: String(data.message || ''),
          link: String(data.link || ''),
          targetGroup: String(data.targetGroup || 'all_users'),
          recipientCount: 1,
          createdAt: data.createdAt ? String(data.createdAt) : null,
        });
      }
    }

    const items = Array.from(grouped.values()).sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
    res.status(200).json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
};

const findNotificationDocsByBroadcastOrId = async (id: string) => {
  const byBroadcast = await firestore
    .collection('notifications')
    .where('broadcastId', '==', id)
    .get();
  if (!byBroadcast.empty) return byBroadcast.docs;

  const single = await firestore.collection('notifications').doc(id).get();
  if (single.exists) {
    const data = single.data()!;
    const siblings = await firestore
      .collection('notifications')
      .where('type', '==', 'system')
      .where('title', '==', data.title || '')
      .where('message', '==', data.message || '')
      .get();
    return siblings.empty ? [single] : siblings.docs;
  }
  return [];
};

export const updateAdminNotification = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = String(req.params.id);
    const { title, message, link } = req.body as {
      title?: string;
      message?: string;
      link?: string;
    };

    const cleanLink = typeof link === 'string' ? link.trim() : undefined;
    if (cleanLink && !/^https?:\/\/\S+$/i.test(cleanLink)) {
      throw new AppError(400, 'INVALID_LINK', 'Link must be a valid http:// or https:// URL');
    }

    const docs = await findNotificationDocsByBroadcastOrId(id);
    if (docs.length === 0) {
      throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
    }

    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof title === 'string' && title.trim()) updates.title = title.trim();
    if (typeof message === 'string' && message.trim()) updates.message = message.trim();
    if (cleanLink !== undefined) updates.link = cleanLink;

    const batch = firestore.batch();
    docs.forEach((d) => batch.update(d.ref, updates as FirebaseFirestore.UpdateData<FirebaseFirestore.DocumentData>));
    await batch.commit();

    await logAdminAction({
      adminId: req.user!.uid,
      action: 'UPDATE_NOTIFICATION',
      module: 'notifications',
      targetId: id,
      targetType: 'system',
      details: { updatedCount: docs.length },
    });

    res.status(200).json({ success: true, data: { updatedCount: docs.length } });
  } catch (err) {
    next(err);
  }
};

export const deleteAdminNotification = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = String(req.params.id);
    const docs = await findNotificationDocsByBroadcastOrId(id);
    if (docs.length === 0) {
      throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
    }

    const batch = firestore.batch();
    docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();

    await logAdminAction({
      adminId: req.user!.uid,
      action: 'DELETE_NOTIFICATION',
      module: 'notifications',
      targetId: id,
      targetType: 'system',
      details: { deletedCount: docs.length },
    });

    res.status(200).json({ success: true, data: { deletedCount: docs.length } });
  } catch (err) {
    next(err);
  }
};

export const createAdminUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { name, email, phone, password, permissions } = req.body as {
      name: string;
      email: string;
      phone: string;
      password: string;
      permissions?: string[];
    };

    if (!name || !email || !password || password.length < 8) {
      throw new AppError(400, 'INVALID_INPUT', 'Name, email, and a password (min 8 chars) are required');
    }

    const normEmail = email.trim().toLowerCase();
    const existing = await firestore.collection('users').where('email', '==', normEmail).limit(1).get();
    if (!existing.empty) {
      throw new AppError(409, 'DUPLICATE_USER', 'An account with this email already exists');
    }

    const fbUser = await firebaseAuth.createUser({
      email: normEmail,
      password,
      displayName: name.trim(),
    });
    await firebaseAuth.setCustomUserClaims(fbUser.uid, { role: 'admin' });

    const { location: normLoc, flat } = normalizeLocFields({
      country: 'India',
      state: 'Tamil Nadu',
      district: 'Chennai',
      taluk: 'Egmore',
      city: 'Egmore',
      area: 'Egmore',
      locality: 'Egmore',
      pincode: '600008',
    });

    const registrationId = await generateUniqueRegistrationId(firestore, 'admin');
    await firestore.collection('users').doc(fbUser.uid).set({
      uid: fbUser.uid,
      firebaseUid: fbUser.uid,
      registrationId,
      fullName: name.trim(),
      name: name.trim(),
      email: normEmail,
      phoneNumber: phone || '+919999999999',
      phone: phone || '+919999999999',
      passwordHash: await hashPassword(password),
      role: 'admin',
      permissions: permissions || ['full_access'],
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

    await logAdminAction({
      adminId: req.user!.uid,
      action: 'CREATE_ADMIN',
      module: 'adminUsers',
      targetId: fbUser.uid,
      targetType: 'user',
      updatedValues: { name, email: normEmail, permissions },
    });

    res.status(201).json({
      success: true,
      data: { user: serializeDoc(await firestore.collection('users').doc(fbUser.uid).get()) },
    });
  } catch (err) {
    next(err);
  }
};

export const getAdminProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const snap = await firestore.collection('users').doc(req.user!.uid).get();
    const data = serializeDoc<Record<string, unknown>>(snap)!;
    delete data.passwordHash;
    res.status(200).json({ success: true, data: { profile: data } });
  } catch (err) {
    next(err);
  }
};

export const updateAdminProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { name, phone, profileImageUrl, preferences } = req.body as {
      name?: string;
      phone?: string;
      profileImageUrl?: string;
      preferences?: { theme?: string; language?: string; emailAlerts?: boolean };
    };

    const ref = firestore.collection('users').doc(req.user!.uid);
    const snap = await ref.get();
    const prev = snap.data()!;

    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (name) {
      updates.fullName = name.trim();
      updates.name = name.trim();
    }
    if (phone) {
      updates.phoneNumber = phone.trim();
      updates.phone = phone.trim();
    }
    if (profileImageUrl !== undefined) {
      updates.profileImageUrl = profileImageUrl;
      updates.profileImage = profileImageUrl;
    }
    if (preferences) {
      updates.preferences = { ...(prev.preferences || {}), ...preferences };
    }

    await ref.update(updates);
    await logAdminAction({
      adminId: req.user!.uid,
      action: 'UPDATE_ADMIN_PROFILE',
      module: 'profile',
      targetId: req.user!.uid,
      targetType: 'user',
      previousValues: { name: prev.fullName, phone: prev.phoneNumber },
      updatedValues: { name, phone, preferences },
    });

    const updated = serializeDoc<Record<string, unknown>>(await ref.get())!;
    delete updated.passwordHash;
    res.status(200).json({ success: true, data: { profile: updated } });
  } catch (err) {
    next(err);
  }
};

export const changeAdminPassword = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { currentPassword, newPassword } = req.body as {
      currentPassword: string;
      newPassword: string;
    };

    if (!currentPassword || !newPassword || newPassword.length < 8) {
      throw new AppError(
        400,
        'INVALID_PASSWORD',
        'Current password and a new password (min 8 characters) are required'
      );
    }

    const ref = firestore.collection('users').doc(req.user!.uid);
    const snap = await ref.get();
    const userData = snap.data()!;

    const isMatch = userData.passwordHash
      ? await comparePassword(currentPassword, String(userData.passwordHash))
      : false;

    if (!isMatch) {
      throw new AppError(401, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect');
    }

    await ref.update({
      passwordHash: await hashPassword(newPassword),
      updatedAt: serverTimestamp(),
    });
    await firebaseAuth.updateUser(req.user!.uid, { password: newPassword }).catch(() => undefined);

    await logAdminAction({
      adminId: req.user!.uid,
      action: 'CHANGE_ADMIN_PASSWORD',
      module: 'settings',
      targetId: req.user!.uid,
      targetType: 'user',
      details: { securityEvent: 'Password updated' },
    });

    res.status(200).json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
};

export const logoutAllAdminSessions = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const uid = req.user!.uid;
    const tokenSnaps = await firestore.collection('refreshTokens').where('userId', '==', uid).get();
    const batch = firestore.batch();
    tokenSnaps.docs.forEach((d) => batch.update(d.ref, { revokedAt: new Date() }));
    await batch.commit();
    await firebaseAuth.revokeRefreshTokens(uid).catch(() => undefined);

    await logAdminAction({
      adminId: uid,
      action: 'LOGOUT_ALL_SESSIONS',
      module: 'settings',
      targetId: uid,
      targetType: 'user',
    });

    res.status(200).json({ success: true, message: 'All sessions signed out' });
  } catch (err) {
    next(err);
  }
};
