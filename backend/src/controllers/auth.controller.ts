import { Request, Response, NextFunction } from 'express';
import { TOKEN_LIFETIMES } from '@workconnect/shared';
import { firebaseAuth, firestore, serverTimestamp } from '../config/firebase';
import { AppError } from '../utils/AppError';
import {
  comparePassword,
  generateRandomToken,
  hashPassword,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/crypto';
import { normalizeLocFields, serializeDoc, generateUniqueRegistrationId } from '../utils/firestoreHelpers';
import { sendPasswordResetEmail, sendVerificationEmail } from '../services/email.service';
import { AuthenticatedRequest } from '../middleware/auth';
import { env } from '../config/env';

const REFRESH_COOKIE_NAME = 'wc_refresh_token';

const setRefreshCookie = (res: Response, token: string): void => {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    maxAge: TOKEN_LIFETIMES.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  });
};

const clearRefreshCookie = (res: Response): void => {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    path: '/api/v1/auth',
  });
};

const issueSessionTokens = async (
  req: Request,
  res: Response,
  uid: string,
  role: 'worker' | 'employer' | 'admin'
): Promise<{ accessToken: string; refreshToken?: string }> => {
  const jti = generateRandomToken(16);
  const accessToken = signAccessToken(uid, role);
  const refreshToken = signRefreshToken(uid, jti);
  const tokenHash = hashToken(refreshToken);

  await firestore.collection('refreshTokens').doc(tokenHash).set({
    userId: uid,
    tokenHash,
    expiresAt: new Date(Date.now() + TOKEN_LIFETIMES.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000),
    revokedAt: null,
    userAgent: req.headers['user-agent'] || '',
    createdAt: serverTimestamp(),
  });

  setRefreshCookie(res, refreshToken);
  const isMobile = req.headers['x-client-platform'] === 'mobile';
  return isMobile ? { accessToken, refreshToken } : { accessToken };
};

const formatUserSummary = (uid: string, data: Record<string, unknown>) => ({
  id: uid,
  uid,
  name: data.fullName || data.name,
  email: data.email,
  phone: data.phoneNumber || data.phone,
  role: data.role,
  accountStatus: data.accountStatus || 'active',
  isVerified: Boolean(data.phoneVerified || data.isVerified),
  isActive: (data.accountStatus || 'active') === 'active',
  profileImage: data.profileImageUrl || data.profileImage || '',
  location: data.location,
  createdAt: data.createdAt,
});

export const register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { name, email, phone, password, role, location, companyName, employerType } = req.body;

    const [byEmail, byPhone] = await Promise.all([
      firestore.collection('users').where('email', '==', email).get(),
      firestore.collection('users').where('phoneNumber', '==', phone).get(),
    ]);

    for (const d of [...byEmail.docs, ...byPhone.docs]) {
      if (d.data()?.isDeleted) {
        await Promise.all([
          firestore.collection('users').doc(d.id).delete().catch(() => undefined),
          firestore.collection('workerProfiles').doc(d.id).delete().catch(() => undefined),
          firestore.collection('employerProfiles').doc(d.id).delete().catch(() => undefined),
          firebaseAuth.deleteUser(d.id).catch(() => undefined),
        ]);
      } else {
        throw new AppError(409, 'DUPLICATE_USER', 'An account with this email or phone already exists');
      }
    }

    let uid: string;
    try {
      const fbUser = await firebaseAuth.createUser({
        email,
        password,
        displayName: name,
      });
      uid = fbUser.uid;
      await firebaseAuth.setCustomUserClaims(uid, { role });
    } catch (fbErr: unknown) {
      const code = (fbErr as { code?: string })?.code;
      if (code === 'auth/email-already-exists') {
        const oldAuth = await firebaseAuth.getUserByEmail(email).catch(() => null);
        const existingDoc = oldAuth ? await firestore.collection('users').doc(oldAuth.uid).get() : null;
        if (oldAuth && (!existingDoc?.exists || existingDoc.data()?.isDeleted)) {
          await firebaseAuth.deleteUser(oldAuth.uid).catch(() => undefined);
          if (existingDoc?.exists) {
            await firestore.collection('users').doc(oldAuth.uid).delete().catch(() => undefined);
          }
          const fbUser = await firebaseAuth.createUser({ email, password, displayName: name });
          uid = fbUser.uid;
          await firebaseAuth.setCustomUserClaims(uid, { role });
        } else {
          throw new AppError(409, 'DUPLICATE_USER', 'An account with this email already exists');
        }
      } else {
        throw fbErr;
      }
    }

    const passwordHash = await hashPassword(password);
    const rawVerifyToken = generateRandomToken(32);
    const { location: normLoc, flat } = normalizeLocFields(location);
    const nowIso = new Date().toISOString();

    const registrationId = await generateUniqueRegistrationId(firestore, role);
    const userDoc = {
      uid,
      firebaseUid: uid,
      registrationId,
      fullName: name,
      name,
      email,
      phoneNumber: phone,
      phone,
      passwordHash,
      role,
      accountStatus: 'active',
      phoneVerified: false,
      isVerified: false,
      isActive: true,
      isDeleted: false,
      profileImageUrl: '',
      location: normLoc,
      ...flat,
      emailVerificationTokenHash: hashToken(rawVerifyToken),
      emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await firestore.collection('users').doc(uid).set(userDoc);

    if (role === 'worker') {
      await firestore.collection('workerProfiles').doc(uid).set({
        userId: uid,
        skills: [],
        jobCategories: [],
        education: [],
        experience: [],
        preferredJobTypes: [],
        isAvailable: true,
        ...flat,
        preferredLocations: [],
        preferredDays: [],
        languages: [],
        verifiedPhoneNumber: phone,
        whatsappConsent: true,
        verificationStatus: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (role === 'employer') {
      await firestore.collection('employerProfiles').doc(uid).set({
        userId: uid,
        companyName: companyName || name,
        businessName: companyName || name,
        ownerName: name,
        employerType: employerType || 'small-business',
        businessType: employerType || 'small-business',
        phoneNumber: phone,
        businessPhone: phone,
        whatsappNumber: phone,
        whatsappConsent: true,
        email,
        location: normLoc,
        ...flat,
        businessAddress: '',
        verificationDocuments: [],
        verificationStatus: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await sendVerificationEmail(email, name, rawVerifyToken);
    const tokens = await issueSessionTokens(req, res, uid, role);

    res.status(201).json({
      success: true,
      message: 'Registration successful. Please verify your email.',
      data: {
        ...tokens,
        user: formatUserSummary(uid, { ...userDoc, createdAt: nowIso }),
      },
    });
  } catch (err) {
    next(err);
  }
};

export const provisionFirebaseUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', 'Firebase ID token is required');
    }
    const idToken = header.slice(7).trim();
    const decoded = await firebaseAuth.verifyIdToken(idToken);
    const uid = decoded.uid;

    const { fullName, phoneNumber, email, role, location, businessName, businessType } = req.body;

    const userRef = firestore.collection('users').doc(uid);
    const existing = await userRef.get();
    if (existing.exists) {
      const data = serializeDoc<Record<string, unknown>>(existing)!;
      res.status(200).json({
        success: true,
        data: { user: formatUserSummary(uid, data) },
      });
      return;
    }

    await firebaseAuth.setCustomUserClaims(uid, { role });
    const { location: normLoc, flat } = normalizeLocFields(location);
    const nowIso = new Date().toISOString();

    const userDoc = {
      uid,
      firebaseUid: uid,
      fullName,
      name: fullName,
      email: (email || decoded.email || '').toLowerCase(),
      phoneNumber: phoneNumber || decoded.phone_number || '',
      phone: phoneNumber || decoded.phone_number || '',
      role,
      accountStatus: 'active',
      phoneVerified: Boolean(decoded.phone_number),
      isVerified: Boolean(decoded.phone_number || decoded.email_verified),
      isActive: true,
      isDeleted: false,
      profileImageUrl: '',
      location: normLoc,
      ...flat,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await userRef.set(userDoc);

    if (role === 'worker') {
      await firestore.collection('workerProfiles').doc(uid).set({
        userId: uid,
        skills: [],
        jobCategories: [],
        education: [],
        experience: [],
        preferredJobTypes: [],
        isAvailable: true,
        ...flat,
        preferredLocations: [],
        preferredDays: [],
        languages: [],
        verificationStatus: 'unverified',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await firestore.collection('employerProfiles').doc(uid).set({
        userId: uid,
        companyName: businessName || fullName,
        businessName: businessName || fullName,
        ownerName: fullName,
        employerType: businessType || 'small-business',
        businessType: businessType || 'small-business',
        phoneNumber: userDoc.phoneNumber,
        email: userDoc.email,
        location: normLoc,
        ...flat,
        businessAddress: '',
        verificationDocuments: [],
        verificationStatus: 'unverified',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    res.status(201).json({
      success: true,
      data: { user: formatUserSummary(uid, { ...userDoc, createdAt: nowIso }) },
    });
  } catch (err) {
    next(err);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, password } = req.body;
    const snap = await firestore.collection('users').where('email', '==', email).limit(1).get();

    if (snap.empty) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const doc = snap.docs[0];
    const userData = doc.data();
    if (userData.isDeleted) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    if ((userData.accountStatus || 'active') !== 'active') {
      throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended');
    }

    const isMatch = userData.passwordHash
      ? await comparePassword(password, String(userData.passwordHash))
      : false;
    if (!isMatch) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const tokens = await issueSessionTokens(req, res, doc.id, userData.role);
    const serialized = serializeDoc<Record<string, unknown>>(doc)!;

    res.status(200).json({
      success: true,
      data: {
        ...tokens,
        user: formatUserSummary(doc.id, serialized),
      },
    });
  } catch (err) {
    next(err);
  }
};

export const refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const rawToken =
      (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ||
      (req.body?.refreshToken as string | undefined);

    if (!rawToken) {
      throw new AppError(401, 'MISSING_REFRESH_TOKEN', 'Refresh token is required');
    }

    let payload;
    try {
      payload = verifyRefreshToken(rawToken);
    } catch {
      clearRefreshCookie(res);
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired');
    }

    const tokenHash = hashToken(rawToken);
    const storedRef = firestore.collection('refreshTokens').doc(tokenHash);
    const storedSnap = await storedRef.get();

    if (!storedSnap.exists) {
      clearRefreshCookie(res);
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token not recognized');
    }

    const stored = storedSnap.data()!;
    if (stored.revokedAt) {
      const userTokens = await firestore
        .collection('refreshTokens')
        .where('userId', '==', stored.userId)
        .where('revokedAt', '==', null)
        .get();
      const batch = firestore.batch();
      userTokens.docs.forEach((d) => batch.update(d.ref, { revokedAt: new Date() }));
      await batch.commit();
      clearRefreshCookie(res);
      throw new AppError(401, 'TOKEN_REUSE_DETECTED', 'Refresh token has already been used');
    }

    const expiresAt = stored.expiresAt?.toDate ? stored.expiresAt.toDate() : new Date(stored.expiresAt);
    if (expiresAt < new Date()) {
      clearRefreshCookie(res);
      throw new AppError(401, 'REFRESH_TOKEN_EXPIRED', 'Refresh token has expired');
    }

    const userSnap = await firestore.collection('users').doc(payload.sub).get();
    if (!userSnap.exists || userSnap.data()!.isDeleted || userSnap.data()!.accountStatus !== 'active') {
      clearRefreshCookie(res);
      throw new AppError(401, 'UNAUTHORIZED', 'Account unavailable');
    }

    const userData = serializeDoc<Record<string, unknown>>(userSnap)!;
    const jti = generateRandomToken(16);
    const newAccessToken = signAccessToken(userSnap.id, userData.role as 'worker' | 'employer' | 'admin');
    const newRefreshToken = signRefreshToken(userSnap.id, jti);
    const newHash = hashToken(newRefreshToken);

    await storedRef.update({
      revokedAt: new Date(),
      replacedByTokenHash: newHash,
    });

    await firestore.collection('refreshTokens').doc(newHash).set({
      userId: userSnap.id,
      tokenHash: newHash,
      expiresAt: new Date(Date.now() + TOKEN_LIFETIMES.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000),
      revokedAt: null,
      userAgent: req.headers['user-agent'] || '',
      createdAt: serverTimestamp(),
    });

    setRefreshCookie(res, newRefreshToken);
    const isMobile = req.headers['x-client-platform'] === 'mobile';

    res.status(200).json({
      success: true,
      data: {
        accessToken: newAccessToken,
        ...(isMobile ? { refreshToken: newRefreshToken } : {}),
        user: formatUserSummary(userSnap.id, userData),
      },
    });
  } catch (err) {
    next(err);
  }
};

export const logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const rawToken =
      (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ||
      (req.body?.refreshToken as string | undefined);

    if (rawToken) {
      const ref = firestore.collection('refreshTokens').doc(hashToken(rawToken));
      const snap = await ref.get();
      if (snap.exists && !snap.data()?.revokedAt) {
        await ref.update({ revokedAt: new Date() });
      }
    }

    clearRefreshCookie(res);
    res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
};

export const verifyEmail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { token } = req.body;
    const tokenHash = hashToken(token);

    const snap = await firestore
      .collection('users')
      .where('emailVerificationTokenHash', '==', tokenHash)
      .limit(1)
      .get();

    if (snap.empty) {
      throw new AppError(400, 'INVALID_TOKEN', 'Verification token is invalid or expired');
    }

    const doc = snap.docs[0];
    const data = doc.data();
    const exp = data.emailVerificationExpiresAt?.toDate
      ? data.emailVerificationExpiresAt.toDate()
      : new Date(data.emailVerificationExpiresAt || 0);

    if (data.isDeleted || exp <= new Date()) {
      throw new AppError(400, 'INVALID_TOKEN', 'Verification token is invalid or expired');
    }

    await doc.ref.update({
      isVerified: true,
      emailVerificationTokenHash: null,
      emailVerificationExpiresAt: null,
      updatedAt: serverTimestamp(),
    });

    const updated = serializeDoc<Record<string, unknown>>(await doc.ref.get())!;
    res.status(200).json({
      success: true,
      message: 'Email verified successfully',
      data: { user: formatUserSummary(doc.id, updated) },
    });
  } catch (err) {
    next(err);
  }
};

export const resendVerification = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email } = req.body;
    const snap = await firestore.collection('users').where('email', '==', email).limit(1).get();
    if (!snap.empty) {
      const doc = snap.docs[0];
      const data = doc.data();
      if (!data.isDeleted && !data.isVerified) {
        const rawToken = generateRandomToken(32);
        await doc.ref.update({
          emailVerificationTokenHash: hashToken(rawToken),
          emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        });
        await sendVerificationEmail(data.email, data.fullName || data.name, rawToken);
      }
    }

    res.status(200).json({
      success: true,
      message: 'If the account exists and is unverified, a verification email has been sent.',
    });
  } catch (err) {
    next(err);
  }
};

export const forgotPassword = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email } = req.body;
    const snap = await firestore.collection('users').where('email', '==', email).limit(1).get();
    if (!snap.empty) {
      const doc = snap.docs[0];
      const data = doc.data();
      if (!data.isDeleted && data.accountStatus === 'active') {
        const rawToken = generateRandomToken(32);
        await doc.ref.update({
          passwordResetTokenHash: hashToken(rawToken),
          passwordResetExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
        });
        await sendPasswordResetEmail(data.email, data.fullName || data.name, rawToken);
      }
    }

    res.status(200).json({
      success: true,
      message: 'If an account with that email exists, a password reset link has been sent.',
    });
  } catch (err) {
    next(err);
  }
};

export const resetPassword = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { token, password } = req.body;
    const tokenHash = hashToken(token);

    const snap = await firestore
      .collection('users')
      .where('passwordResetTokenHash', '==', tokenHash)
      .limit(1)
      .get();

    if (snap.empty) {
      throw new AppError(400, 'INVALID_TOKEN', 'Password reset token is invalid or expired');
    }

    const doc = snap.docs[0];
    const data = doc.data();
    const exp = data.passwordResetExpiresAt?.toDate
      ? data.passwordResetExpiresAt.toDate()
      : new Date(data.passwordResetExpiresAt || 0);

    if (data.isDeleted || exp <= new Date()) {
      throw new AppError(400, 'INVALID_TOKEN', 'Password reset token is invalid or expired');
    }

    const newHash = await hashPassword(password);
    await doc.ref.update({
      passwordHash: newHash,
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
      updatedAt: serverTimestamp(),
    });
    await firebaseAuth.updateUser(doc.id, { password }).catch(() => undefined);

    res.status(200).json({
      success: true,
      message: 'Password reset successful. Please log in with your new password.',
    });
  } catch (err) {
    next(err);
  }
};

export const getMe = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    let verificationStatus: string = req.user.role === 'admin' ? 'verified' : 'pending';
    let rejectionReason = '';
    if (req.user.role === 'worker') {
      const p = await firestore.collection('workerProfiles').doc(req.user.uid).get();
      verificationStatus = p.data()?.verificationStatus || 'pending';
      rejectionReason = p.data()?.rejectionReason || '';
    } else if (req.user.role === 'employer') {
      const p = await firestore.collection('employerProfiles').doc(req.user.uid).get();
      verificationStatus = p.data()?.verificationStatus || 'pending';
      rejectionReason = p.data()?.rejectionReason || '';
    }
    res.status(200).json({
      success: true,
      data: { user: { ...req.user, verificationStatus, rejectionReason } },
    });
  } catch (err) {
    next(err);
  }
};

export const deleteAccount = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }

    const uid = req.user.uid;
    await firestore.collection('users').doc(uid).update({
      isDeleted: true,
      accountStatus: 'blocked',
      isActive: false,
      deletedAt: serverTimestamp(),
      email: `deleted_${uid}@deleted.workconnect.local`,
      phoneNumber: `deleted_${uid}`,
      phone: `deleted_${uid}`,
    });

    const [tokens, pushTokens, jobs] = await Promise.all([
      firestore.collection('refreshTokens').where('userId', '==', uid).get(),
      firestore.collection('deviceTokens').where('userId', '==', uid).get(),
      req.user.role === 'employer'
        ? firestore.collection('jobs').where('employerId', '==', uid).get()
        : Promise.resolve(null),
    ]);

    const batch = firestore.batch();
    tokens.docs.forEach((d) => batch.update(d.ref, { revokedAt: new Date() }));
    pushTokens.docs.forEach((d) => batch.delete(d.ref));
    jobs?.docs.forEach((d) => {
      if (['open', 'active'].includes(d.data().status)) {
        batch.update(d.ref, { status: 'closed', updatedAt: serverTimestamp() });
      }
    });
    await batch.commit();
    await firebaseAuth.revokeRefreshTokens(uid).catch(() => undefined);

    clearRefreshCookie(res);
    res.status(200).json({ success: true, message: 'Account deleted successfully.' });
  } catch (err) {
    next(err);
  }
};
