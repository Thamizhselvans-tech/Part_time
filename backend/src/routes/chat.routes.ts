import { Router } from 'express';
import { createConversationSchema, sendMessageSchema } from '@workconnect/shared';
import * as chatController from '../controllers/chat.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

router.use(authenticate);

router.post('/', validate(createConversationSchema), chatController.createOrGetConversation);
router.get('/', chatController.listMyConversations);
router.get('/:id/messages', chatController.getMessages);
router.post('/:id/messages', validate(sendMessageSchema), chatController.sendMessage);
router.post('/:id/read', chatController.markConversationRead);

export default router;
