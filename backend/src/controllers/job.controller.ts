import { Request, Response, NextFunction } from 'express';
import { JobSearchQuery, paginationQuerySchema } from '@workconnect/shared';
import { firestore, serverTimestamp } from '../config/firebase';
import { AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../utils/AppError';
import { normalizeLocFields, serializeDoc, toIso } from '../utils/firestoreHelpers';
import { buildPaginatedResult } from '../utils/pagination';
import { createAndDispatchNotification } from '../services/notification.service';

const ACTIVE_JOB_STATUSES = ['open', 'active'];

const isJobExpired = (data: Record<string, unknown>): boolean => {
  const deadlineIso = toIso(data.deadline);
  if (!deadlineIso) return false;
  return new Date(deadlineIso) < new Date();
};

export const createJob = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const employer = req.user!;
    const data = req.body;

    const empProfileSnap = await firestore.collection('employerProfiles').doc(employer.uid).get();
    const verificationStatus = empProfileSnap.data()?.verificationStatus || 'pending';
    if (verificationStatus !== 'verified') {
      const reason = empProfileSnap.data()?.rejectionReason;
      throw new AppError(
        403,
        'VERIFICATION_REQUIRED',
        verificationStatus === 'rejected'
          ? `Employer verification rejected${reason ? `: ${reason}` : ''}`
          : 'Your employer profile must be verified by an admin before posting jobs',
        { verificationStatus, rejectionReason: reason || '' }
      );
    }

    const deadlineDate = new Date(data.deadline);
    if (deadlineDate <= new Date() && ACTIVE_JOB_STATUSES.includes(data.status || 'open')) {
      throw new AppError(400, 'INVALID_DEADLINE', 'Job deadline must be in the future');
    }

    const { location: normLoc, flat } = normalizeLocFields(data.location);
    const requiredWorkers = data.requiredWorkers || data.vacancies || 1;
    const status = data.status === 'active' ? 'open' : data.status || 'open';

    const ref = firestore.collection('jobs').doc();
    await ref.set({
      ...data,
      employerId: employer.uid,
      requiredWorkers,
      vacancies: requiredWorkers,
      acceptedWorkers: 0,
      matchingMode: data.matchingMode || 'area',
      employmentType: data.employmentType || 'part-time',
      schemaVersion: 2,
      location: normLoc,
      ...flat,
      status,
      deadline: deadlineDate,
      expiresAt: deadlineDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (status === 'open') {
      // Smart matching notification (non-blocking, deduplicated per jobId + workerId)
      void (async () => {
        try {
          const workersSnap = await firestore
            .collection('workerProfiles')
            .where('verificationStatus', '==', 'verified')
            .where('isAvailable', '==', true)
            .limit(100)
            .get();
          const jobCatLower = String(data.category || '').trim().toLowerCase();
          const mode = (data.matchingMode || 'area') as 'area' | 'pincode' | 'taluk' | 'district';
          const matchesLoc = (w: Record<string, unknown>) => {
            if (mode === 'pincode' && flat.pincode) return String(w.pincode || '') === String(flat.pincode);
            if (mode === 'area' && flat.areaLower) return String(w.areaLower || '') === String(flat.areaLower);
            if (mode === 'taluk' && flat.talukLower) return String(w.talukLower || '') === String(flat.talukLower);
            if (flat.districtLower) return String(w.districtLower || '') === String(flat.districtLower);
            return false;
          };

          for (const wDoc of workersSnap.docs) {
            const w = wDoc.data();
            if (!matchesLoc(w)) continue;
            const wCats = Array.isArray(w.jobCategories) ? w.jobCategories.map((c: unknown) => String(c).toLowerCase()) : [];
            if (wCats.length > 0 && !wCats.some((c: string) => c === jobCatLower || jobCatLower.includes(c))) {
              continue;
            }
            const notifId = `job_match_${ref.id}_${wDoc.id}`;
            const existing = await firestore.collection('notifications').doc(notifId).get();
            if (existing.exists) continue;
            await createAndDispatchNotification({
              userId: wDoc.id,
              title: `New ${data.category} Job: ${data.title}`,
              message: `${data.title} in ${normLoc.area || normLoc.taluk || normLoc.district} (₹${data.salary?.min ?? ''}). Tap to apply.`,
              type: 'relevant_job',
              relatedId: ref.id,
            });
          }
        } catch {
          // Ignore non-critical matching notification errors
        }
      })();
    }

    const created = await ref.get();
    res.status(201).json({ success: true, data: { job: serializeDoc(created) } });
  } catch (err) {
    next(err);
  }
};

export const searchJobs = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const query = (req as Request & { validatedQuery?: JobSearchQuery }).validatedQuery!;
    const {
      page,
      limit,
      keyword,
      category,
      subcategory,
      jobType,
      employmentType,
      workMode,
      salaryMin,
      salaryMax,
      experience,
      country,
      state,
      district,
      taluk,
      city,
      area,
      locality,
      pincode,
      matchingMode,
      sort,
    } = query;

    const snap = await firestore
      .collection('jobs')
      .where('status', 'in', ACTIVE_JOB_STATUSES)
      .get();

    const expiredRefs: FirebaseFirestore.DocumentReference[] = [];
    let jobs = snap.docs
      .map((doc) => {
        const data = serializeDoc<Record<string, unknown>>(doc)!;
        if (isJobExpired(data)) {
          expiredRefs.push(doc.ref);
          return null;
        }
        return data;
      })
      .filter((j): j is Record<string, unknown> & { id: string; _id: string } => j !== null);

    if (expiredRefs.length > 0) {
      const batch = firestore.batch();
      expiredRefs.forEach((r) => batch.update(r, { status: 'expired', updatedAt: serverTimestamp() }));
      await batch.commit();
    }

    // Apply attribute filters
    if (category) {
      const catLower = category.trim().toLowerCase();
      jobs = jobs.filter((j) => String(j.category || '').toLowerCase().includes(catLower));
    }
    if (subcategory) {
      const subLower = subcategory.trim().toLowerCase();
      jobs = jobs.filter((j) => String(j.subcategory || '').toLowerCase().includes(subLower));
    }
    if (jobType) jobs = jobs.filter((j) => j.jobType === jobType);
    if (employmentType) jobs = jobs.filter((j) => j.employmentType === employmentType);
    if (workMode) jobs = jobs.filter((j) => j.workMode === workMode);
    if (experience) {
      const expLower = experience.trim().toLowerCase();
      jobs = jobs.filter((j) =>
        String(j.experienceRequired || '').toLowerCase().includes(expLower)
      );
    }
    if (salaryMin !== undefined) {
      jobs = jobs.filter((j) => Number((j.salary as { min?: number })?.min || 0) >= salaryMin);
    }
    if (salaryMax !== undefined) {
      jobs = jobs.filter((j) => Number((j.salary as { min?: number })?.min || 0) <= salaryMax);
    }
    if (country) {
      const cLower = country.trim().toLowerCase();
      jobs = jobs.filter((j) => String(j.countryLower || '') === cLower);
    }
    if (keyword) {
      const kw = keyword.trim().toLowerCase();
      jobs = jobs.filter((j) => {
        const haystack = [
          j.title,
          j.description,
          j.category,
          ...(Array.isArray(j.skills) ? j.skills : []),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(kw);
      });
    }

    const targetArea = (area || locality || req.user?.location?.area || req.user?.location?.locality || '')
      .trim()
      .toLowerCase();
    const targetTaluk = (taluk || city || req.user?.location?.taluk || req.user?.location?.city || '')
      .trim()
      .toLowerCase();
    const targetDistrict = (district || req.user?.location?.district || '').trim().toLowerCase();
    const targetState = (state || req.user?.location?.state || '').trim().toLowerCase();
    const targetPincode = (pincode || req.user?.location?.pincode || '').trim().toLowerCase();

    // Strict matchingMode filter if explicitly requested (never auto-expands range)
    if (matchingMode === 'area' && targetArea) {
      jobs = jobs.filter((j) => String(j.areaLower || '') === targetArea);
    } else if (matchingMode === 'pincode' && targetPincode) {
      jobs = jobs.filter((j) => String(j.pincodeLower || '') === targetPincode);
    } else if (matchingMode === 'taluk' && targetTaluk) {
      jobs = jobs.filter((j) => String(j.talukLower || '') === targetTaluk);
    } else if (matchingMode === 'district' && targetDistrict) {
      jobs = jobs.filter((j) => String(j.districtLower || '') === targetDistrict);
    }

    // Hyperlocal location ranking without GPS
    const rankedJobs: Array<Record<string, unknown> & { locationRank: number }> = jobs.map((j) => {
      let locationRank = 0;
      if (targetArea && j.areaLower === targetArea) locationRank += 400;
      if (targetTaluk && j.talukLower === targetTaluk) locationRank += 300;
      if (targetDistrict && j.districtLower === targetDistrict) locationRank += 200;
      if (targetState && j.stateLower === targetState) locationRank += 100;
      if (targetPincode && j.pincodeLower === targetPincode) locationRank += 50;
      return { ...j, locationRank };
    });

    rankedJobs.sort((a, b) => {
      if (sort === 'salary_desc') {
        return (
          Number((b.salary as { min?: number })?.min || 0) -
          Number((a.salary as { min?: number })?.min || 0)
        );
      }
      if (sort === 'salary_asc') {
        return (
          Number((a.salary as { min?: number })?.min || 0) -
          Number((b.salary as { min?: number })?.min || 0)
        );
      }
      if (sort === 'relevance' && b.locationRank !== a.locationRank) {
        return b.locationRank - a.locationRank;
      }
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });

    const total = rankedJobs.length;
    const start = (page - 1) * limit;
    const pageItems = rankedJobs.slice(start, start + limit);

    res.status(200).json({
      success: true,
      data: buildPaginatedResult(pageItems, total, page, limit),
    });
  } catch (err) {
    next(err);
  }
};

export const getMyJobs = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const snap = await firestore
      .collection('jobs')
      .where('employerId', '==', req.user!.uid)
      .get();

    let items = snap.docs.map((d) => serializeDoc<Record<string, unknown>>(d)!);
    if (typeof req.query.status === 'string' && req.query.status) {
      items = items.filter((j) => j.status === req.query.status);
    }

    items.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const total = items.length;
    const start = (parsed.page - 1) * parsed.limit;

    res.status(200).json({
      success: true,
      data: buildPaginatedResult(items.slice(start, start + parsed.limit), total, parsed.page, parsed.limit),
    });
  } catch (err) {
    next(err);
  }
};

export const getJobById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ref = firestore.collection('jobs').doc(String(req.params.id));
    const snap = await ref.get();
    if (!snap.exists) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
    }

    const job = serializeDoc<Record<string, unknown>>(snap)!;
    if (ACTIVE_JOB_STATUSES.includes(String(job.status)) && isJobExpired(job)) {
      await ref.update({ status: 'expired', updatedAt: serverTimestamp() });
      job.status = 'expired';
    }

    const isOwner = req.user && job.employerId === req.user.uid;
    const isAdmin = req.user?.role === 'admin';
    if (!ACTIVE_JOB_STATUSES.includes(String(job.status)) && !isOwner && !isAdmin) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Job is no longer active');
    }

    res.status(200).json({ success: true, data: { job } });
  } catch (err) {
    next(err);
  }
};

export const updateJob = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ref = firestore.collection('jobs').doc(String(req.params.id));
    const snap = await ref.get();
    if (!snap.exists) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
    }

    const current = snap.data()!;
    if (current.employerId !== req.user!.uid) {
      throw new AppError(403, 'FORBIDDEN', 'You can only edit your own job listings');
    }
    if (current.status === 'removed') {
      throw new AppError(403, 'JOB_REMOVED', 'Removed jobs cannot be edited');
    }

    if (ACTIVE_JOB_STATUSES.includes(String(req.body.status || ''))) {
      const empProfileSnap = await firestore.collection('employerProfiles').doc(req.user!.uid).get();
      if (empProfileSnap.data()?.verificationStatus !== 'verified') {
        throw new AppError(
          403,
          'VERIFICATION_REQUIRED',
          'Your employer profile must be verified before publishing a job'
        );
      }
    }

    const updates: Record<string, unknown> = {
      ...req.body,
      updatedAt: serverTimestamp(),
    };
    if (updates.location) {
      const { location: normLoc, flat } = normalizeLocFields(req.body.location);
      updates.location = normLoc;
      Object.assign(updates, flat);
    }
    if (updates.deadline) {
      const d = new Date(req.body.deadline);
      if (d <= new Date() && ACTIVE_JOB_STATUSES.includes(String(updates.status || current.status))) {
        throw new AppError(400, 'INVALID_DEADLINE', 'Job deadline must be in the future');
      }
      updates.deadline = d;
      updates.expiresAt = d;
    }

    await ref.update(updates);
    const updated = await ref.get();
    res.status(200).json({ success: true, data: { job: serializeDoc(updated) } });
  } catch (err) {
    next(err);
  }
};

export const deleteJob = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ref = firestore.collection('jobs').doc(String(req.params.id));
    const snap = await ref.get();
    if (!snap.exists) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
    }

    const current = snap.data()!;
    if (current.employerId !== req.user!.uid) {
      throw new AppError(403, 'FORBIDDEN', 'You can only delete your own job listings');
    }

    if (current.status === 'draft') {
      await ref.delete();
    } else {
      await ref.update({ status: 'closed', updatedAt: serverTimestamp() });
    }

    res.status(200).json({ success: true, message: 'Job closed/deleted successfully' });
  } catch (err) {
    next(err);
  }
};

export const saveJob = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const jobId = String(req.params.id);
    const jobSnap = await firestore.collection('jobs').doc(jobId).get();
    if (!jobSnap.exists || !ACTIVE_JOB_STATUSES.includes(jobSnap.data()!.status)) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Active job not found');
    }

    const docId = `${req.user!.uid}_${jobId}`;
    await firestore.collection('savedJobs').doc(docId).set({
      userId: req.user!.uid,
      jobId,
      createdAt: serverTimestamp(),
    });

    res.status(201).json({ success: true, message: 'Job saved' });
  } catch (err) {
    next(err);
  }
};

export const unsaveJob = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const docId = `${req.user!.uid}_${String(req.params.id)}`;
    await firestore.collection('savedJobs').doc(docId).delete();
    res.status(200).json({ success: true, message: 'Job removed from saved list' });
  } catch (err) {
    next(err);
  }
};

export const getSavedJobs = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = paginationQuerySchema.parse(req.query);
    const snap = await firestore
      .collection('savedJobs')
      .where('userId', '==', req.user!.uid)
      .get();

    const savedDocs = snap.docs.map((d) => serializeDoc<Record<string, unknown>>(d)!);
    savedDocs.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    const total = savedDocs.length;
    const start = (parsed.page - 1) * parsed.limit;
    const pageSlice = savedDocs.slice(start, start + parsed.limit);

    const populated = await Promise.all(
      pageSlice.map(async (s) => {
        const jSnap = await firestore.collection('jobs').doc(String(s.jobId)).get();
        return { ...s, jobId: serializeDoc(jSnap) || s.jobId };
      })
    );

    res.status(200).json({
      success: true,
      data: buildPaginatedResult(populated, total, parsed.page, parsed.limit),
    });
  } catch (err) {
    next(err);
  }
};
