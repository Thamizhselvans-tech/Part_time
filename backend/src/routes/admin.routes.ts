import { Router } from 'express';
import {
  adminRemoveJobSchema,
  adminSuspendUserSchema,
  adminUpdateReportSchema,
} from '@workconnect/shared';
import * as adminController from '../controllers/admin.controller';
import { authenticate, authorizeRoles } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

router.use(authenticate, authorizeRoles('admin'));

router.get('/analytics', adminController.getAnalytics);

// Users (Workers & Employers)
router.get('/users', adminController.listUsers);
router.get('/users/lookup', adminController.lookupUserByRegistrationId);
router.post('/users', adminController.createUserByAdmin);
router.patch('/users/:id', adminController.updateUserByAdmin);
router.delete('/users/:id', adminController.deleteUserByAdmin);
router.post('/users/bulk', adminController.bulkUserAction);
router.patch(
  '/users/:id/status',
  validate(adminSuspendUserSchema),
  adminController.updateUserStatus
);

// Verifications
router.get('/employers/verifications', adminController.listEmployerVerifications);
router.patch('/employers/:id/verify', adminController.verifyEmployerProfile);
router.get('/workers/verifications', adminController.listWorkerVerifications);
router.patch('/workers/:id/verify', adminController.verifyWorkerProfile);

// Jobs
router.get('/jobs', adminController.listJobs);
router.patch('/jobs/:id', adminController.updateJobByAdmin);
router.delete('/jobs/:id/images', adminController.removeJobImageByAdmin);
router.delete('/jobs/:id', adminController.deleteJobByAdmin);
router.patch('/jobs/:id/status', validate(adminRemoveJobSchema), adminController.updateJobStatus);

// Applications
router.get('/applications', adminController.listAllApplications);
router.patch('/applications/:id/status', adminController.updateApplicationByAdmin);
router.delete('/applications/:id', adminController.deleteApplicationByAdmin);

// Categories
router.post('/categories', adminController.createCategory);
router.patch('/categories/:id', adminController.updateCategory);
router.delete('/categories/:id', adminController.deleteCategory);

// Attendance & Payments
router.get('/attendance', adminController.listAllAttendance);
router.patch('/attendance/:id', adminController.updateAttendanceByAdmin);
router.get('/transactions', adminController.listAllTransactions);
router.patch('/transactions/:id', adminController.updateTransactionByAdmin);

// Reports / Complaints & Audit Logs
router.get('/reports', adminController.listReports);
router.patch('/reports/:id', validate(adminUpdateReportSchema), adminController.updateReport);
router.get('/logs', adminController.listAuditLogs);

// Notifications & Admin Users
router.get('/notifications', adminController.listAdminNotifications);
router.post('/notifications', adminController.sendAdminNotification);
router.patch('/notifications/:id', adminController.updateAdminNotification);
router.delete('/notifications/:id', adminController.deleteAdminNotification);
router.post('/admins', adminController.createAdminUser);

// Admin Profile & Password Settings
router.get('/profile', adminController.getAdminProfile);
router.patch('/profile', adminController.updateAdminProfile);
router.post('/profile/change-password', adminController.changeAdminPassword);
router.post('/profile/logout-all', adminController.logoutAllAdminSessions);

export default router;
