import { Router } from 'express';
import multer from 'multer';
import { UPLOAD_LIMITS } from '@workconnect/shared';
import * as uploadController from '../controllers/upload.controller';
import { authenticate, authorizeRoles, optionalAuth } from '../middleware/auth';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: UPLOAD_LIMITS.MAX_FILE_SIZE_BYTES,
  },
});

const router = Router();

router.post(
  '/profile-photo',
  authenticate,
  upload.single('file'),
  uploadController.uploadProfilePhoto
);
router.post(
  '/resume',
  authenticate,
  authorizeRoles('worker'),
  upload.single('file'),
  uploadController.uploadResume
);
router.post(
  '/job-image',
  authenticate,
  authorizeRoles('employer'),
  upload.single('file'),
  uploadController.uploadJobImage
);
router.delete(
  '/job-image',
  authenticate,
  authorizeRoles('employer', 'admin'),
  uploadController.deleteJobImage
);

router.get('/files/:folder/:filename', optionalAuth, uploadController.serveLocalFile);

export default router;
