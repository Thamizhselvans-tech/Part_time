import { Router } from 'express';
import {
  createJobSchema,
  jobSearchQuerySchema,
  updateJobSchema,
} from '@workconnect/shared';
import * as jobController from '../controllers/job.controller';
import { authenticate, authorizeRoles, optionalAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

router.get('/', optionalAuth, validate(jobSearchQuerySchema, 'query'), jobController.searchJobs);
router.get('/mine', authenticate, authorizeRoles('employer'), jobController.getMyJobs);
router.get('/saved/me', authenticate, authorizeRoles('worker'), jobController.getSavedJobs);
router.get('/:id', optionalAuth, jobController.getJobById);

router.post(
  '/',
  authenticate,
  authorizeRoles('employer'),
  validate(createJobSchema),
  jobController.createJob
);
router.patch(
  '/:id',
  authenticate,
  authorizeRoles('employer'),
  validate(updateJobSchema),
  jobController.updateJob
);
router.delete('/:id', authenticate, authorizeRoles('employer'), jobController.deleteJob);

router.post('/:id/save', authenticate, authorizeRoles('worker'), jobController.saveJob);
router.delete('/:id/save', authenticate, authorizeRoles('worker'), jobController.unsaveJob);

export default router;
