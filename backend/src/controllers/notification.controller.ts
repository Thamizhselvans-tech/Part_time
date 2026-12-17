import { Response, NextFunction } from 'express';
import { paginationQuerySchema } from '@workconnect/shared';
import { firestore, serverTimestamp } from '../config/firebase';
import { AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../utils/AppError';
import { serializeDoc } from '../utils/firestoreHelpers';
import { buildPaginatedResult } from '../utils/pagination';

export const getMyNotifications = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const snap = await firestore
      .collection('notifications')
      .where('userId', '==', req.user!.uid)
      .get();

    let all = snap.docs.map((d) => serializeDoc<Record<string, unknown>>(d)!);
    const unreadCount = all.filter((n) => !n.isRead).length;

    if (req.query.unreadOnly === 'true') {
      all = all.filter((n) => !n.isRead);
    }

    all.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const total = all.length;
    const start = (parsed.page - 1) * parsed.limit;

    res.status(200).json({
      success: true,
      data: {
        ...buildPaginatedResult(all.slice(start, start + parsed.limit), total, parsed.page, parsed.limit),
        unreadCount,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const markNotificationRead = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ref = firestore.collection('notifications').doc(String(req.params.id));
    const snap = await ref.get();
    if (!snap.exists || snap.data()!.userId !== req.user!.uid) {
      throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
    }

    await ref.update({ isRead: true, readAt: serverTimestamp() });
    const updated = await ref.get();
    res.status(200).json({ success: true, data: { notification: serializeDoc(updated) } });
  } catch (err) {
    next(err);
  }
};

export const markAllNotificationsRead = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const snap = await firestore
      .collection('notifications')
      .where('userId', '==', req.user!.uid)
      .where('isRead', '==', false)
      .get();

    if (!snap.empty) {
      const batch = firestore.batch();
      snap.docs.forEach((d) => batch.update(d.ref, { isRead: true, readAt: serverTimestamp() }));
      await batch.commit();
    }

    res.status(200).json({ success: true, message: 'All notifications marked as read' });
  } catch (err) {
    next(err);
  }
};

export const registerPushToken = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { token, platform } = req.body as { token: string; platform: 'android' | 'ios' | 'web' };
    const docId = Buffer.from(token).toString('base64url').slice(0, 120);
    const ref = firestore.collection('deviceTokens').doc(docId);

    await ref.set(
      {
        userId: req.user!.uid,
        token,
        platform,
        isActive: true,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    const saved = await ref.get();
    res.status(200).json({ success: true, data: { pushToken: serializeDoc(saved) } });
  } catch (err) {
    next(err);
  }
};

export const removePushToken = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { token } = req.body as { token?: string };
    if (token) {
      const docId = Buffer.from(token).toString('base64url').slice(0, 120);
      await firestore.collection('deviceTokens').doc(docId).delete();
    }
    res.status(200).json({ success: true, message: 'Push token removed' });
  } catch (err) {
    next(err);
  }
};
