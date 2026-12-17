import { Router } from 'express';
import { pushTokenSchema } from '@workconnect/shared';
import * as notificationController from '../controllers/notification.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

router.use(authenticate);

router.get('/', notificationController.getMyNotifications);
router.patch('/:id/read', notificationController.markNotificationRead);
router.post('/read-all', notificationController.markAllNotificationsRead);
router.post('/push-token', validate(pushTokenSchema), notificationController.registerPushToken);
router.delete('/push-token', notificationController.removePushToken);

export default router;
