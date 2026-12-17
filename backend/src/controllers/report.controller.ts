import { Response, NextFunction } from 'express';
import { paginationQuerySchema } from '@workconnect/shared';
import { firestore, serverTimestamp } from '../config/firebase';
import { AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../utils/AppError';
import { serializeDoc } from '../utils/firestoreHelpers';
import { buildPaginatedResult } from '../utils/pagination';

export const createReport = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { reportedUserId, jobId, reason, description } = req.body;

    if (reportedUserId) {
      if (reportedUserId === req.user!.uid) {
        throw new AppError(400, 'INVALID_REPORT', 'You cannot report yourself');
      }
      const userSnap = await firestore.collection('users').doc(reportedUserId).get();
      if (!userSnap.exists) {
        throw new AppError(404, 'USER_NOT_FOUND', 'Reported user not found');
      }
    }

    if (jobId) {
      const jobSnap = await firestore.collection('jobs').doc(jobId).get();
      if (!jobSnap.exists) {
        throw new AppError(404, 'JOB_NOT_FOUND', 'Reported job not found');
      }
    }

    const ref = firestore.collection('reports').doc();
    await ref.set({
      reporterId: req.user!.uid,
      reportedUserId: reportedUserId || null,
      jobId: jobId || null,
      reason,
      description,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const created = await ref.get();
    res.status(201).json({ success: true, data: { report: serializeDoc(created) } });
  } catch (err) {
    next(err);
  }
};

export const getMyReports = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const snap = await firestore
      .collection('reports')
      .where('reporterId', '==', req.user!.uid)
      .get();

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

export const blockUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { blockedUserId, reason } = req.body as { blockedUserId: string; reason?: string };
    if (blockedUserId === req.user!.uid) {
      throw new AppError(400, 'INVALID_BLOCK', 'You cannot block yourself');
    }

    const target = await firestore.collection('users').doc(blockedUserId).get();
    if (!target.exists) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }

    const docId = `${req.user!.uid}_${blockedUserId}`;
    const ref = firestore.collection('blockedUsers').doc(docId);
    await ref.set({
      blockerId: req.user!.uid,
      blockedId: blockedUserId,
      reason: reason || '',
      createdAt: serverTimestamp(),
    });

    const saved = await ref.get();
    res.status(201).json({ success: true, data: { block: serializeDoc(saved) } });
  } catch (err) {
    next(err);
  }
};

export const unblockUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const docId = `${req.user!.uid}_${String(req.params.blockedUserId)}`;
    await firestore.collection('blockedUsers').doc(docId).delete();
    res.status(200).json({ success: true, message: 'User unblocked' });
  } catch (err) {
    next(err);
  }
};

export const getBlockedUsers = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const snap = await firestore
      .collection('blockedUsers')
      .where('blockerId', '==', req.user!.uid)
      .get();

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
