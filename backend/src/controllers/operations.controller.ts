import { Response, NextFunction } from 'express';
import { paginationQuerySchema } from '@workconnect/shared';
import { firestore, serverTimestamp } from '../config/firebase';
import { AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../utils/AppError';
import { serializeDoc } from '../utils/firestoreHelpers';
import { buildPaginatedResult } from '../utils/pagination';

export const markAttendance = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { jobId, workerId, status, notes } = req.body;
    const jobSnap = await firestore.collection('jobs').doc(jobId).get();
    if (!jobSnap.exists) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
    }
    if (jobSnap.data()!.employerId !== req.user!.uid && req.user!.role !== 'admin') {
      throw new AppError(403, 'FORBIDDEN', 'Only the owning employer can record attendance');
    }

    const docId = `${jobId}_${workerId}`;
    const ref = firestore.collection('attendance').doc(docId);
    await ref.set(
      {
        jobId,
        workerId,
        employerId: jobSnap.data()!.employerId,
        status,
        notes: notes || '',
        markedBy: req.user!.uid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    const saved = await ref.get();
    res.status(200).json({ success: true, data: { attendance: serializeDoc(saved) } });
  } catch (err) {
    next(err);
  }
};

export const listAttendance = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const field = req.user!.role === 'worker' ? 'workerId' : 'employerId';
    const snap = await firestore
      .collection('attendance')
      .where(field, '==', req.user!.uid)
      .get();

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

export const createTransaction = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { jobId, workerId, amount, currency, paymentStatus, notes } = req.body;
    const jobSnap = await firestore.collection('jobs').doc(jobId).get();
    if (!jobSnap.exists) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
    }
    if (jobSnap.data()!.employerId !== req.user!.uid && req.user!.role !== 'admin') {
      throw new AppError(403, 'FORBIDDEN', 'Only the owning employer or admin can record payments');
    }

    const ref = firestore.collection('transactions').doc();
    await ref.set({
      jobId,
      workerId,
      employerId: jobSnap.data()!.employerId,
      amount,
      currency: currency || 'INR',
      paymentStatus: paymentStatus || 'pending',
      notes: notes || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const saved = await ref.get();
    res.status(201).json({ success: true, data: { transaction: serializeDoc(saved) } });
  } catch (err) {
    next(err);
  }
};

export const listTransactions = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const field = req.user!.role === 'worker' ? 'workerId' : 'employerId';
    const snap = await firestore
      .collection('transactions')
      .where(field, '==', req.user!.uid)
      .get();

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

export const createReview = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { targetUserId, jobId, rating, comment } = req.body;
    const ref = firestore.collection('reviews').doc(`${jobId}_${req.user!.uid}_${targetUserId}`);
    await ref.set({
      reviewerId: req.user!.uid,
      targetUserId,
      jobId,
      rating,
      comment: comment || '',
      createdAt: serverTimestamp(),
    });

    const saved = await ref.get();
    res.status(201).json({ success: true, data: { review: serializeDoc(saved) } });
  } catch (err) {
    next(err);
  }
};

export const listCategories = async (
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const snap = await firestore.collection('categories').get();
    const items = snap.empty
      ? [
          { id: 'hospitality', name: 'Hospitality' },
          { id: 'retail', name: 'Retail' },
          { id: 'logistics', name: 'Logistics & Delivery' },
          { id: 'trades', name: 'Skilled Trades' },
          { id: 'office', name: 'Office & Admin' },
          { id: 'events', name: 'Events & Catering' },
          { id: 'tutoring', name: 'Tutoring & Education' },
          { id: 'tech', name: 'Tech & Freelance' },
        ]
      : snap.docs.map((d) => serializeDoc(d));

    res.status(200).json({ success: true, data: { categories: items } });
  } catch (err) {
    next(err);
  }
};
