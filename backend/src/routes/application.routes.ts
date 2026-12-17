import { Router } from 'express';
import { applyJobSchema, updateApplicationStatusSchema } from '@workconnect/shared';
import * as applicationController from '../controllers/application.controller';
import { authenticate, authorizeRoles } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

router.post(
  '/jobs/:jobId',
  authenticate,
  authorizeRoles('worker'),
  validate(applyJobSchema),
  applicationController.applyToJob
);
router.get(
  '/mine',
  authenticate,
  authorizeRoles('worker'),
  applicationController.getMyApplications
);
router.get(
  '/job/:jobId',
  authenticate,
  authorizeRoles('employer', 'admin'),
  applicationController.getJobApplicants
);
router.get('/:id', authenticate, applicationController.getApplicationById);
router.get('/:id/whatsapp-contact', authenticate, applicationController.getWhatsAppContact);
router.patch(
  '/:id/status',
  authenticate,
  authorizeRoles('employer'),
  validate(updateApplicationStatusSchema),
  applicationController.updateApplicationStatus
);
router.post(
  '/:id/withdraw',
  authenticate,
  authorizeRoles('worker'),
  applicationController.withdrawApplication
);

export default router;
