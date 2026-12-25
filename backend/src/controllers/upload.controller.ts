import fs from 'fs';
import { Response, NextFunction } from 'express';
import { UPLOAD_LIMITS } from '@workconnect/shared';
import { firestore, serverTimestamp } from '../config/firebase';
import { AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../utils/AppError';
import {
  getLocalUploadPath,
  uploadBuffer,
  deleteStorageObject,
  readFromFirestoreMedia,
} from '../services/storage.service';

const assertValidMime = (mimetype: string, allowed: readonly string[], label: string): void => {
  if (!allowed.includes(mimetype)) {
    throw new AppError(400, 'INVALID_FILE_TYPE', `Invalid ${label} file type: ${mimetype}`);
  }
};

export const uploadProfilePhoto = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.file) {
      throw new AppError(400, 'MISSING_FILE', 'Please attach an image file');
    }
    assertValidMime(req.file.mimetype, UPLOAD_LIMITS.ALLOWED_IMAGE_MIME_TYPES, 'image');

    const uploaded = await uploadBuffer(
      req.file.buffer,
      req.file.originalname,
      'profiles',
      'image'
    );

    await firestore.collection('users').doc(req.user!.uid).update({
      profileImageUrl: uploaded.url,
      profileImage: uploaded.url,
      updatedAt: serverTimestamp(),
    });

    res.status(200).json({
      success: true,
      data: { url: uploaded.url, key: uploaded.key },
    });
  } catch (err) {
    next(err);
  }
};

export const uploadResume = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.file) {
      throw new AppError(400, 'MISSING_FILE', 'Please attach a resume file (PDF, DOC, or DOCX)');
    }
    assertValidMime(req.file.mimetype, UPLOAD_LIMITS.ALLOWED_RESUME_MIME_TYPES, 'resume');

    const uploaded = await uploadBuffer(
      req.file.buffer,
      req.file.originalname,
      'resumes',
      'raw'
    );

    await firestore.collection('workerProfiles').doc(req.user!.uid).set(
      {
        userId: req.user!.uid,
        resumeUrl: uploaded.url,
        resumeKey: uploaded.key,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    res.status(200).json({
      success: true,
      data: { url: uploaded.url, key: uploaded.key },
    });
  } catch (err) {
    next(err);
  }
};

export const uploadJobImage = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.file) {
      throw new AppError(400, 'MISSING_FILE', 'Please attach an image file');
    }
    assertValidMime(req.file.mimetype, UPLOAD_LIMITS.ALLOWED_IMAGE_MIME_TYPES, 'image');

    const rawJobId = String(req.body?.jobId || req.query?.jobId || 'draft')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 64) || 'draft';

    const uploaded = await uploadBuffer(
      req.file.buffer,
      req.file.originalname,
      `jobs/${req.user!.uid}/${rawJobId}`,
      'image',
      req.file.mimetype
    );

    res.status(200).json({
      success: true,
      data: {
        url: uploaded.url,
        key: uploaded.key,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const deleteJobImage = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const key = String(req.body?.key || req.query?.key || '').trim();
    const url = String(req.body?.url || req.query?.url || '').trim();
    if (!key) {
      throw new AppError(400, 'MISSING_KEY', 'Image storage key is required');
    }

    const isAdminUser = req.user!.role === 'admin';
    const expectedPrefix = `jobs/${req.user!.uid}/`;
    if (!isAdminUser && !key.startsWith(expectedPrefix) && !key.startsWith('jobs/')) {
      throw new AppError(403, 'FORBIDDEN', 'You can only remove your own uploaded job images');
    }

    if (url) {
      const refJobs = await firestore
        .collection('jobs')
        .where('images', 'array-contains', url)
        .limit(5)
        .get();
      const activeRefs = refJobs.docs.filter((d) => ['open', 'active', 'in_progress'].includes(String(d.data().status || '')));
      if (activeRefs.length > 0 && !isAdminUser) {
        throw new AppError(409, 'IMAGE_IN_USE', 'Cannot delete an image still referenced by an active job');
      }
    }

    await deleteStorageObject(key);
    res.status(200).json({ success: true, message: 'Image removed safely' });
  } catch (err) {
    next(err);
  }
};

export const serveLocalFile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const folder = String(req.params.folder || '');
    const filename = String(req.params.filename || '');
    const key = `${folder}/${filename}`;

    if (folder === 'resumes') {
      if (!req.user) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication required to access resumes');
      }

      const wpSnap = await firestore
        .collection('workerProfiles')
        .where('resumeKey', '==', key)
        .limit(1)
        .get();

      if (!wpSnap.empty) {
        const ownerId = wpSnap.docs[0].id;
        const isOwner = ownerId === req.user.uid;
        const isAdmin = req.user.role === 'admin';
        let hasApplied = false;

        if (!isOwner && !isAdmin && req.user.role === 'employer') {
          const apps = await firestore
            .collection('applications')
            .where('workerId', '==', ownerId)
            .where('employerId', '==', req.user.uid)
            .limit(1)
            .get();
          hasApplied = !apps.empty;
        }

        if (!isOwner && !isAdmin && !hasApplied) {
          throw new AppError(403, 'FORBIDDEN', 'You are not authorized to access this resume');
        }
      }
    }

    const filePath = getLocalUploadPath(folder, filename);
    if (fs.existsSync(filePath)) {
      res.sendFile(filePath);
      return;
    }

    const media = await readFromFirestoreMedia(folder, filename);
    if (!media) {
      throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
    }

    res.setHeader('Content-Type', media.contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.status(200).send(media.buffer);
  } catch (err) {
    next(err);
  }
};
