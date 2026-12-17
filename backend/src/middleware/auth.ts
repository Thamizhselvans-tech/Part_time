import { Request, Response, NextFunction } from 'express';
import { AccountStatus, LocationDTO, UserRole } from '@workconnect/shared';
import { firebaseAuth, firestore } from '../config/firebase';
import { AppError } from '../utils/AppError';
import { verifyAccessToken } from '../utils/crypto';
import { toIso } from '../utils/firestoreHelpers';

export interface AuthUser {
  id: string;
  _id: string;
  uid: string;
  name: string;
  fullName: string;
  email: string;
  phone: string;
  phoneNumber: string;
  role: UserRole;
  accountStatus: AccountStatus;
  isActive: boolean;
  isVerified: boolean;
  isDeleted: boolean;
  profileImage?: string;
  profileImageUrl?: string;
  location: LocationDTO;
  createdAt?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

const extractBearerToken = (req: Request): string | null => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  return header.slice(7).trim();
};

const loadUserFromFirestore = async (uid: string, tokenRole?: UserRole): Promise<AuthUser> => {
  const snap = await firestore.collection('users').doc(uid).get();
  if (!snap.exists) {
    throw new AppError(401, 'UNAUTHORIZED', 'Account not found');
  }
  const data = snap.data()!;
  if (data.isDeleted) {
    throw new AppError(401, 'UNAUTHORIZED', 'Account not found');
  }
  const accountStatus = (data.accountStatus as AccountStatus) || (data.isActive === false ? 'suspended' : 'active');
  if (accountStatus !== 'active') {
    throw new AppError(403, 'ACCOUNT_SUSPENDED', `Your account is ${accountStatus}`);
  }

  return {
    id: snap.id,
    _id: snap.id,
    uid: snap.id,
    name: data.fullName || data.name || '',
    fullName: data.fullName || data.name || '',
    email: data.email || '',
    phone: data.phoneNumber || data.phone || '',
    phoneNumber: data.phoneNumber || data.phone || '',
    role: tokenRole || (data.role as UserRole),
    accountStatus,
    isActive: accountStatus === 'active',
    isVerified: Boolean(data.phoneVerified || data.isVerified),
    isDeleted: Boolean(data.isDeleted),
    profileImage: data.profileImageUrl || data.profileImage || '',
    profileImageUrl: data.profileImageUrl || data.profileImage || '',
    location: data.location || {
      country: 'India',
      state: data.state || '',
      district: data.district || '',
      taluk: data.taluk || '',
      city: data.taluk || data.city || '',
      area: data.area || '',
      locality: data.area || data.locality || '',
      pincode: data.pincode || '',
    },
    createdAt: toIso(data.createdAt),
  };
};

const resolveTokenToUid = async (token: string): Promise<{ uid: string; role?: UserRole }> => {
  try {
    const decoded = await firebaseAuth.verifyIdToken(token);
    return {
      uid: decoded.uid,
      role: decoded.role as UserRole | undefined,
    };
  } catch {
    const jwtPayload = verifyAccessToken(token);
    return {
      uid: jwtPayload.sub,
      role: jwtPayload.role,
    };
  }
};

export const authenticate = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }

    let resolved: { uid: string; role?: UserRole };
    try {
      resolved = await resolveTokenToUid(token);
    } catch {
      throw new AppError(401, 'INVALID_TOKEN', 'Access token is invalid or expired');
    }

    req.user = await loadUserFromFirestore(resolved.uid, resolved.role);
    next();
  } catch (err) {
    next(err);
  }
};

export const optionalAuth = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      next();
      return;
    }
    try {
      const resolved = await resolveTokenToUid(token);
      req.user = await loadUserFromFirestore(resolved.uid, resolved.role);
    } catch {
      // Ignore invalid optional token
    }
    next();
  } catch (err) {
    next(err);
  }
};

export const authorizeRoles =
  (...roles: UserRole[]) =>
  (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action'));
      return;
    }
    next();
  };
