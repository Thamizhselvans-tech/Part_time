import { Router } from 'express';
import { blockUserSchema, createReportSchema } from '@workconnect/shared';
import * as reportController from '../controllers/report.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

router.use(authenticate);

router.post('/reports', validate(createReportSchema), reportController.createReport);
router.get('/reports/mine', reportController.getMyReports);

router.post('/blocks', validate(blockUserSchema), reportController.blockUser);
router.delete('/blocks/:blockedUserId', reportController.unblockUser);
router.get('/blocks', reportController.getBlockedUsers);

export default router;
