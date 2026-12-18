import { Router } from 'express';
import {
  createReviewSchema,
  createTransactionSchema,
  markAttendanceSchema,
} from '@workconnect/shared';
import * as opsController from '../controllers/operations.controller';
import { authenticate, authorizeRoles } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

router.get('/categories', opsController.listCategories);

router.post(
  '/attendance',
  authenticate,
  authorizeRoles('employer', 'admin'),
  validate(markAttendanceSchema),
  opsController.markAttendance
);
router.get('/attendance', authenticate, opsController.listAttendance);

router.post(
  '/transactions',
  authenticate,
  authorizeRoles('employer', 'admin'),
  validate(createTransactionSchema),
  opsController.createTransaction
);
router.patch(
  '/transactions/:id',
  authenticate,
  authorizeRoles('employer', 'admin'),
  opsController.updateTransactionStatus
);
router.get('/transactions', authenticate, opsController.listTransactions);

router.post('/reviews', authenticate, validate(createReviewSchema), opsController.createReview);
router.get('/reviews', authenticate, opsController.listReviews);

export default router;
