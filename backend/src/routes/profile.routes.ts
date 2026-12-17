import { Router } from 'express';
import {
  employerProfileSchema,
  updateUserSchema,
  workerProfileSchema,
} from '@workconnect/shared';
import * as profileController from '../controllers/profile.controller';
import { authenticate, authorizeRoles } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

router.patch('/me', authenticate, validate(updateUserSchema), profileController.updateMyUserAccount);

router.get(
  '/worker/me',
  authenticate,
  authorizeRoles('worker'),
  profileController.getMyWorkerProfile
);
router.put(
  '/worker/me',
  authenticate,
  authorizeRoles('worker'),
  validate(workerProfileSchema),
  profileController.updateMyWorkerProfile
);
router.get('/worker/:userId', authenticate, profileController.getWorkerProfileById);

router.get(
  '/employer/me',
  authenticate,
  authorizeRoles('employer'),
  profileController.getMyEmployerProfile
);
router.put(
  '/employer/me',
  authenticate,
  authorizeRoles('employer'),
  validate(employerProfileSchema),
  profileController.updateMyEmployerProfile
);
router.get('/employer/:userId', profileController.getEmployerProfileById);

export default router;
