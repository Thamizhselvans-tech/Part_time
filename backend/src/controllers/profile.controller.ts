import { Response, NextFunction } from 'express';
import { firestore, serverTimestamp } from '../config/firebase';
import { AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../utils/AppError';
import { normalizeLocFields, serializeDoc } from '../utils/firestoreHelpers';
import { normalizeWhatsAppNumber } from '../utils/phone';

const stripPrivilegedProfileFields = (body: Record<string, unknown>) => {
  const cleaned = { ...body };
  delete cleaned.verificationStatus;
  delete cleaned.verifiedBy;
  delete cleaned.verifiedAt;
  delete cleaned.rejectionReason;
  delete cleaned.userId;
  return cleaned;
};

export const updateMyUserAccount = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const uid = req.user!.uid;
    const { name, phone, location } = req.body;
    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };

    if (name) {
      updates.fullName = name;
      updates.name = name;
    }
    if (phone && phone !== req.user!.phone) {
      const existing = await firestore
        .collection('users')
        .where('phoneNumber', '==', phone)
        .limit(1)
        .get();
      if (!existing.empty && existing.docs[0].id !== uid) {
        throw new AppError(409, 'DUPLICATE_PHONE', 'Phone number is already in use');
      }
      updates.phoneNumber = phone;
      updates.phone = phone;
    }
    if (location) {
      const { location: normLoc, flat } = normalizeLocFields(location);
      updates.location = normLoc;
      Object.assign(updates, flat);
    }

    await firestore.collection('users').doc(uid).update(updates);
    const updatedSnap = await firestore.collection('users').doc(uid).get();
    const userData = serializeDoc<Record<string, unknown>>(updatedSnap)!;

    res.status(200).json({
      success: true,
      data: {
        user: {
          id: uid,
          uid,
          name: userData.fullName || userData.name,
          email: userData.email,
          phone: userData.phoneNumber || userData.phone,
          role: userData.role,
          isVerified: Boolean(userData.isVerified || userData.phoneVerified),
          isActive: (userData.accountStatus || 'active') === 'active',
          profileImage: userData.profileImageUrl || userData.profileImage || '',
          location: userData.location,
          createdAt: userData.createdAt,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

export const getMyWorkerProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const snap = await firestore.collection('workerProfiles').doc(req.user!.uid).get();
    if (!snap.exists) {
      throw new AppError(404, 'PROFILE_NOT_FOUND', 'Worker profile not found');
    }
    res.status(200).json({ success: true, data: { profile: serializeDoc(snap) } });
  } catch (err) {
    next(err);
  }
};

export const updateMyWorkerProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const safeData = stripPrivilegedProfileFields(req.body);
    if (typeof safeData.verifiedPhoneNumber === 'string' && safeData.verifiedPhoneNumber) {
      safeData.verifiedPhoneNumber = normalizeWhatsAppNumber(safeData.verifiedPhoneNumber).e164;
    }

    const ref = firestore.collection('workerProfiles').doc(req.user!.uid);
    await ref.set(
      {
        ...safeData,
        userId: req.user!.uid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    const updated = await ref.get();
    res.status(200).json({ success: true, data: { profile: serializeDoc(updated) } });
  } catch (err) {
    next(err);
  }
};

export const getWorkerProfileById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const targetUserId = String(req.params.userId);
    const [profileSnap, userSnap] = await Promise.all([
      firestore.collection('workerProfiles').doc(targetUserId).get(),
      firestore.collection('users').doc(targetUserId).get(),
    ]);
    if (!profileSnap.exists || !userSnap.exists) {
      throw new AppError(404, 'PROFILE_NOT_FOUND', 'Worker profile not found');
    }

    const rawProfile = serializeDoc<Record<string, unknown>>(profileSnap)!;
    const rawUser = serializeDoc<Record<string, unknown>>(userSnap)!;
    const requester = req.user!;
    const isOwner = requester.uid === targetUserId;
    const isAdmin = requester.role === 'admin';
    let hasAppliedToRequester = false;

    if (requester.role === 'employer' && !isOwner) {
      const apps = await firestore
        .collection('applications')
        .where('workerId', '==', targetUserId)
        .where('employerId', '==', requester.uid)
        .limit(1)
        .get();
      hasAppliedToRequester = !apps.empty;
    }

    if (!isOwner && !isAdmin && !hasAppliedToRequester) {
      throw new AppError(403, 'FORBIDDEN', 'You are not authorized to view this worker profile');
    }

    if (isOwner || isAdmin) {
      res.status(200).json({
        success: true,
        data: {
          profile: {
            ...rawProfile,
            name: rawUser.fullName || rawUser.name,
            profileImage: rawUser.profileImageUrl || rawUser.profileImage || '',
          },
        },
      });
      return;
    }

    // Privacy-safe hiring view for employers whose job the worker applied to
    res.status(200).json({
      success: true,
      data: {
        profile: {
          id: rawProfile.id,
          userId: rawProfile.userId,
          name: rawUser.fullName || rawUser.name,
          profileImage: rawUser.profileImageUrl || rawUser.profileImage || '',
          skills: rawProfile.skills || [],
          experience: rawProfile.experience || [],
          jobCategories: rawProfile.jobCategories || [],
          preferredLocations: rawProfile.preferredLocations || [],
          isAvailable: rawProfile.isAvailable ?? true,
          verificationStatus: rawProfile.verificationStatus || 'pending',
          resumeUrl: rawProfile.resumeUrl || '',
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

export const getMyEmployerProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const snap = await firestore.collection('employerProfiles').doc(req.user!.uid).get();
    if (!snap.exists) {
      throw new AppError(404, 'PROFILE_NOT_FOUND', 'Employer profile not found');
    }
    res.status(200).json({ success: true, data: { profile: serializeDoc(snap) } });
  } catch (err) {
    next(err);
  }
};

export const updateMyEmployerProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const safeData = stripPrivilegedProfileFields(req.body);
    if (typeof safeData.businessPhone === 'string' && safeData.businessPhone) {
      safeData.businessPhone = normalizeWhatsAppNumber(safeData.businessPhone).e164;
    }
    if (typeof safeData.whatsappNumber === 'string' && safeData.whatsappNumber) {
      safeData.whatsappNumber = normalizeWhatsAppNumber(safeData.whatsappNumber).e164;
    }

    const updateData: Record<string, unknown> = {
      ...safeData,
      userId: req.user!.uid,
      updatedAt: serverTimestamp(),
    };
    if (safeData.companyName) {
      updateData.businessName = safeData.companyName;
    }
    if (safeData.location) {
      const { location: normLoc, flat } = normalizeLocFields(req.body.location);
      updateData.location = normLoc;
      Object.assign(updateData, flat);
    }

    const ref = firestore.collection('employerProfiles').doc(req.user!.uid);
    await ref.set(updateData, { merge: true });
    const updated = await ref.get();
    res.status(200).json({ success: true, data: { profile: serializeDoc(updated) } });
  } catch (err) {
    next(err);
  }
};

export const getEmployerProfileById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const employerId = String(req.params.userId);
    const [snap, jobsSnap] = await Promise.all([
      firestore.collection('employerProfiles').doc(employerId).get(),
      firestore
        .collection('jobs')
        .where('employerId', '==', employerId)
        .where('status', 'in', ['open', 'active'])
        .get(),
    ]);
    if (!snap.exists) {
      throw new AppError(404, 'PROFILE_NOT_FOUND', 'Employer profile not found');
    }

    const raw = serializeDoc<Record<string, unknown>>(snap)!;
    const isOwnerOrAdmin =
      req.user && (req.user.uid === employerId || req.user.role === 'admin');

    if (isOwnerOrAdmin) {
      res.status(200).json({
        success: true,
        data: {
          profile: raw,
          activeJobs: jobsSnap.docs.map((d) => serializeDoc(d)),
        },
      });
      return;
    }

    // Public/Worker view: never expose private verificationDocuments, phoneNumber, whatsappNumber, or email
    res.status(200).json({
      success: true,
      data: {
        profile: {
          id: raw.id,
          userId: raw.userId,
          companyName: raw.companyName || raw.businessName,
          businessName: raw.businessName || raw.companyName,
          businessType: raw.businessType || raw.employerType,
          description: raw.description || '',
          industry: raw.industry || '',
          website: raw.website || '',
          businessAddress: raw.businessAddress || '',
          location: raw.location,
          verificationStatus: raw.verificationStatus || 'pending',
        },
        activeJobs: jobsSnap.docs.map((d) => serializeDoc(d)),
      },
    });
  } catch (err) {
    next(err);
  }
};
