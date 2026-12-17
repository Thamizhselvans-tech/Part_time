import { Response, NextFunction } from 'express';
import {
  ApplicationStatus,
  NotificationType,
  applicationListQuerySchema,
} from '@workconnect/shared';
import { firestore, serverTimestamp } from '../config/firebase';
import { AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../utils/AppError';
import { serializeDoc, toIso } from '../utils/firestoreHelpers';
import { buildPaginatedResult } from '../utils/pagination';
import { normalizeWhatsAppNumber } from '../utils/phone';
import { createAndDispatchNotification } from '../services/notification.service';

const ACTIVE_JOB_STATUSES = ['open', 'active'];

export const applyToJob = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const worker = req.user!;
    const jobId = String(req.params.jobId);
    const { coverMessage, resumeUrl } = req.body;

    const workerProfileSnap = await firestore.collection('workerProfiles').doc(worker.uid).get();
    const verificationStatus = workerProfileSnap.data()?.verificationStatus || 'pending';
    if (verificationStatus !== 'verified') {
      const reason = workerProfileSnap.data()?.rejectionReason;
      throw new AppError(
        403,
        'VERIFICATION_REQUIRED',
        verificationStatus === 'rejected'
          ? `Worker verification rejected${reason ? `: ${reason}` : ''}`
          : 'Your worker profile must be verified by an admin before applying for jobs',
        { verificationStatus, rejectionReason: reason || '' }
      );
    }

    const jobRef = firestore.collection('jobs').doc(jobId);
    const jobSnap = await jobRef.get();
    if (!jobSnap.exists) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
    }

    const jobData = jobSnap.data()!;
    const deadlineIso = toIso(jobData.deadline);
    if (ACTIVE_JOB_STATUSES.includes(jobData.status) && deadlineIso && new Date(deadlineIso) < new Date()) {
      await jobRef.update({ status: 'expired', updatedAt: serverTimestamp() });
      jobData.status = 'expired';
    }

    if (!ACTIVE_JOB_STATUSES.includes(jobData.status)) {
      throw new AppError(400, 'JOB_NOT_ACTIVE', 'This job is no longer accepting applications');
    }

    const appId = `${jobId}_${worker.uid}`;
    const appRef = firestore.collection('applications').doc(appId);
    const existing = await appRef.get();
    if (existing.exists) {
      throw new AppError(409, 'DUPLICATE_APPLICATION', 'You have already applied to this job');
    }

    let finalResumeUrl = resumeUrl;
    if (!finalResumeUrl) {
      const wpSnap = await firestore.collection('workerProfiles').doc(worker.uid).get();
      finalResumeUrl = wpSnap.data()?.resumeUrl;
    }

    const nowIso = new Date().toISOString();
    await appRef.set({
      jobId,
      workerId: worker.uid,
      employerId: jobData.employerId,
      coverMessage: coverMessage || '',
      resumeUrl: finalResumeUrl || '',
      status: 'applied',
      statusHistory: [
        {
          status: 'applied',
          changedAt: nowIso,
          changedBy: worker.uid,
        },
      ],
      appliedAt: serverTimestamp(),
      notifiedAt: serverTimestamp(),
    });

    await createAndDispatchNotification({
      userId: jobData.employerId,
      title: 'New Job Application',
      message: `${worker.name} applied for ${jobData.title}`,
      type: 'application_received',
      relatedId: appId,
    });

    const created = await appRef.get();
    res.status(201).json({ success: true, data: { application: serializeDoc(created) } });
  } catch (err) {
    next(err);
  }
};

export const getMyApplications = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const query = applicationListQuerySchema.parse(req.query);
    const snap = await firestore
      .collection('applications')
      .where('workerId', '==', req.user!.uid)
      .get();

    let items = snap.docs.map((d) => serializeDoc<Record<string, unknown>>(d)!);
    if (query.status) items = items.filter((a) => a.status === query.status);
    if (query.jobId) items = items.filter((a) => a.jobId === query.jobId);

    items.sort((a, b) => String(b.appliedAt || '').localeCompare(String(a.appliedAt || '')));
    const total = items.length;
    const start = (query.page - 1) * query.limit;
    const pageSlice = items.slice(start, start + query.limit);

    const populated = await Promise.all(
      pageSlice.map(async (app) => {
        const [jobSnap, empSnap] = await Promise.all([
          firestore.collection('jobs').doc(String(app.jobId)).get(),
          firestore.collection('users').doc(String(app.employerId)).get(),
        ]);
        const job = serializeDoc(jobSnap);
        const emp = serializeDoc<Record<string, unknown>>(empSnap);
        return {
          ...app,
          jobId: job || app.jobId,
          employerId: emp ? { id: emp.id, name: emp.fullName || emp.name, profileImage: emp.profileImageUrl } : app.employerId,
        };
      })
    );

    res.status(200).json({
      success: true,
      data: buildPaginatedResult(populated, total, query.page, query.limit),
    });
  } catch (err) {
    next(err);
  }
};

export const getJobApplicants = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const jobId = String(req.params.jobId);
    const jobSnap = await firestore.collection('jobs').doc(jobId).get();
    if (!jobSnap.exists) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
    }
    if (jobSnap.data()!.employerId !== req.user!.uid && req.user!.role !== 'admin') {
      throw new AppError(403, 'FORBIDDEN', 'Only the owning employer can view applicants');
    }

    const query = applicationListQuerySchema.parse(req.query);
    const snap = await firestore.collection('applications').where('jobId', '==', jobId).get();

    let items = snap.docs.map((d) => serializeDoc<Record<string, unknown>>(d)!);
    if (query.status) items = items.filter((a) => a.status === query.status);
    items.sort((a, b) => String(b.appliedAt || '').localeCompare(String(a.appliedAt || '')));

    const total = items.length;
    const start = (query.page - 1) * query.limit;
    const pageSlice = items.slice(start, start + query.limit);

    const populated = await Promise.all(
      pageSlice.map(async (app) => {
        const wSnap = await firestore.collection('users').doc(String(app.workerId)).get();
        const w = serializeDoc<Record<string, unknown>>(wSnap);
        return {
          ...app,
          workerId: w
            ? {
                id: w.id,
                name: w.fullName || w.name,
                email: w.email,
                phone: w.phoneNumber || w.phone,
                profileImage: w.profileImageUrl,
                location: w.location,
              }
            : app.workerId,
        };
      })
    );

    res.status(200).json({
      success: true,
      data: buildPaginatedResult(populated, total, query.page, query.limit),
    });
  } catch (err) {
    next(err);
  }
};

export const getApplicationById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const snap = await firestore.collection('applications').doc(String(req.params.id)).get();
    if (!snap.exists) {
      throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found');
    }

    const application = serializeDoc<Record<string, unknown>>(snap)!;
    const uid = req.user!.uid;
    if (
      application.workerId !== uid &&
      application.employerId !== uid &&
      req.user!.role !== 'admin'
    ) {
      throw new AppError(403, 'FORBIDDEN', 'Access denied');
    }

    res.status(200).json({ success: true, data: { application } });
  } catch (err) {
    next(err);
  }
};

const statusNotificationMap: Partial<Record<ApplicationStatus, NotificationType>> = {
  viewed: 'application_viewed',
  shortlisted: 'application_shortlisted',
  accepted: 'application_accepted',
  confirmed: 'application_accepted',
  rejected: 'application_rejected',
};

export const updateApplicationStatus = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { status, note } = req.body as { status: ApplicationStatus; note?: string };
    const appId = String(req.params.id);

    const empProfileSnap = await firestore.collection('employerProfiles').doc(req.user!.uid).get();
    if (empProfileSnap.data()?.verificationStatus !== 'verified') {
      throw new AppError(
        403,
        'VERIFICATION_REQUIRED',
        'Your employer profile must be verified before managing applications'
      );
    }

    const appRef = firestore.collection('applications').doc(appId);

    const { updatedApp, jobTitle, filledJobId } = await firestore.runTransaction(async (tx) => {
      const appSnap = await tx.get(appRef);
      if (!appSnap.exists) {
        throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found');
      }

      const appData = appSnap.data()!;
      if (appData.employerId !== req.user!.uid) {
        throw new AppError(403, 'FORBIDDEN', 'Only the owning employer can update application status');
      }
      if (appData.status === 'withdrawn' || appData.status === 'cancelled') {
        throw new AppError(400, 'APPLICATION_WITHDRAWN', 'Cannot update a withdrawn application');
      }

      const jobRef = firestore.collection('jobs').doc(String(appData.jobId));
      const jobSnap = await tx.get(jobRef);
      if (!jobSnap.exists) {
        throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
      }
      const jobData = jobSnap.data()!;

      let becameFilled = false;
      if (status === 'accepted' || status === 'confirmed') {
        if (!ACTIVE_JOB_STATUSES.includes(jobData.status)) {
          throw new AppError(400, 'JOB_NOT_OPEN', 'Job is no longer open for acceptance');
        }
        const required = Number(jobData.requiredWorkers || jobData.vacancies || 1);
        const accepted = Number(jobData.acceptedWorkers || 0);
        if (accepted >= required) {
          throw new AppError(409, 'CAPACITY_REACHED', 'Required worker capacity has been reached');
        }
        if (appData.status !== 'accepted' && appData.status !== 'confirmed') {
          const newAccepted = accepted + 1;
          becameFilled = newAccepted >= required;
          tx.update(jobRef, {
            acceptedWorkers: newAccepted,
            status: becameFilled ? 'filled' : jobData.status,
            updatedAt: serverTimestamp(),
          });
        }
      }

      const history = Array.isArray(appData.statusHistory) ? [...appData.statusHistory] : [];
      history.push({
        status,
        changedAt: new Date().toISOString(),
        changedBy: req.user!.uid,
        ...(note ? { note } : {}),
      });

      tx.update(appRef, {
        status,
        statusHistory: history,
        respondedAt: serverTimestamp(),
        ...(status === 'accepted' || status === 'confirmed' ? { confirmedAt: serverTimestamp() } : {}),
      });

      return {
        updatedApp: {
          ...(appData as Record<string, unknown>),
          id: appId,
          _id: appId,
          status,
          statusHistory: history,
        } as Record<string, unknown>,
        jobTitle: String(jobData.title || 'a job'),
        filledJobId: becameFilled ? String(appData.jobId) : null,
      };
    });

    if (filledJobId) {
      const pending = await firestore
        .collection('applications')
        .where('jobId', '==', filledJobId)
        .where('status', 'in', ['applied', 'notified', 'viewed'])
        .get();
      if (!pending.empty) {
        const batch = firestore.batch();
        pending.docs.forEach((d) => {
          if (d.id !== appId) {
            batch.update(d.ref, { status: 'expired' });
          }
        });
        await batch.commit();
      }
    }

    const notifType = statusNotificationMap[status];
    if (notifType) {
      await createAndDispatchNotification({
        userId: String(updatedApp.workerId),
        title: `Application ${status}`,
        message: `Your application for ${jobTitle} was marked as ${status}.`,
        type: notifType,
        relatedId: appId,
      });
    }

    res.status(200).json({ success: true, data: { application: updatedApp } });
  } catch (err) {
    next(err);
  }
};

export const withdrawApplication = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const appRef = firestore.collection('applications').doc(String(req.params.id));
    const snap = await appRef.get();
    if (!snap.exists) {
      throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found');
    }

    const data = snap.data()!;
    if (data.workerId !== req.user!.uid) {
      throw new AppError(403, 'FORBIDDEN', 'Only the applicant worker can withdraw an application');
    }
    if (data.status === 'withdrawn') {
      throw new AppError(400, 'ALREADY_WITHDRAWN', 'Application is already withdrawn');
    }

    const history = Array.isArray(data.statusHistory) ? [...data.statusHistory] : [];
    history.push({
      status: 'withdrawn',
      changedAt: new Date().toISOString(),
      changedBy: req.user!.uid,
    });

    await appRef.update({ status: 'withdrawn', statusHistory: history });
    const updated = await appRef.get();
    res.status(200).json({ success: true, data: { application: serializeDoc(updated) } });
  } catch (err) {
    next(err);
  }
};

export const getWhatsAppContact = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const appId = String(req.params.id);
    const appSnap = await firestore.collection('applications').doc(appId).get();
    if (!appSnap.exists) {
      throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found');
    }

    const appData = appSnap.data()!;
    const callerUid = req.user!.uid;
    const isWorker = appData.workerId === callerUid;
    const isEmployer = appData.employerId === callerUid;

    if (!isWorker && !isEmployer) {
      throw new AppError(403, 'FORBIDDEN', 'You are not authorized to access WhatsApp contact for this application');
    }

    const appStatus = String(appData.status || '');
    if (isWorker && !['accepted', 'confirmed'].includes(appStatus)) {
      throw new AppError(
        403,
        'WHATSAPP_NOT_AUTHORIZED',
        'WhatsApp contact is available only after the employer accepts your application'
      );
    }
    if (isEmployer && !['shortlisted', 'accepted', 'confirmed'].includes(appStatus)) {
      throw new AppError(
        403,
        'WHATSAPP_NOT_AUTHORIZED',
        'WhatsApp contact is available only for shortlisted or accepted applications'
      );
    }

    const targetUid = isWorker ? String(appData.employerId) : String(appData.workerId);

    const [targetUserSnap, targetProfileSnap, jobSnap, block1, block2] = await Promise.all([
      firestore.collection('users').doc(targetUid).get(),
      firestore
        .collection(isWorker ? 'employerProfiles' : 'workerProfiles')
        .doc(targetUid)
        .get(),
      firestore.collection('jobs').doc(String(appData.jobId)).get(),
      firestore.collection('blockedUsers').doc(`${callerUid}_${targetUid}`).get(),
      firestore.collection('blockedUsers').doc(`${targetUid}_${callerUid}`).get(),
    ]);

    if (block1.exists || block2.exists) {
      throw new AppError(403, 'USER_BLOCKED', 'WhatsApp contact is disabled between blocked users');
    }

    const targetUser = targetUserSnap.data();
    if (!targetUser || targetUser.isDeleted || (targetUser.accountStatus || 'active') !== 'active') {
      throw new AppError(403, 'USER_UNAVAILABLE', 'Target user account is suspended or unavailable');
    }

    const targetProfile = targetProfileSnap.data() || {};
    if (targetProfile.whatsappConsent === false) {
      throw new AppError(403, 'CONSENT_REQUIRED', 'The other user has not enabled WhatsApp contact');
    }

    const rawPhone = isWorker
      ? String(targetProfile.whatsappNumber || targetProfile.businessPhone || targetUser.phoneNumber || '')
      : String(targetProfile.verifiedPhoneNumber || targetUser.phoneNumber || '');

    if (!rawPhone) {
      throw new AppError(404, 'PHONE_NOT_AVAILABLE', 'Verified WhatsApp number is not available');
    }

    const { waDigits } = normalizeWhatsAppNumber(rawPhone);
    const jobTitle = String(jobSnap.data()?.title || 'a job');
    const recipientName = isWorker
      ? String(targetProfile.businessName || targetProfile.companyName || targetUser.fullName || 'Employer')
      : String(targetUser.fullName || 'Worker');

    const message = isWorker
      ? `Hello ${recipientName}, my application (Ref: ${appId}) for "${jobTitle}" on WorkConnect has been accepted. I would like to discuss the work details. - ${req.user!.name}`
      : `Hello ${recipientName}, I am ${req.user!.name} from WorkConnect regarding your application (Ref: ${appId}) for "${jobTitle}". Let us discuss the work details.`;

    const whatsappUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(message)}`;

    res.status(200).json({
      success: true,
      data: {
        whatsappUrl,
        recipientName,
        notice: 'Conversation happens outside the WorkConnect application on WhatsApp.',
      },
    });
  } catch (err) {
    next(err);
  }
};
