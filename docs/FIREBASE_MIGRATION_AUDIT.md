# WorkConnect – Firebase Migration Audit Report (Phase 1)

**Date:** 2026-12-17  
**Target Firebase Project:** `partime-3d639`  
**Status:** Audit Complete (No destructive changes made)

---

## 1. Existing Project Inventory
- **`shared/`**: Zod validation schemas, TypeScript types, and domain enums (`enums.ts`, `schemas.ts`, `types.ts`).
- **`backend/`**: Node.js + Express + TypeScript + Socket.IO API (`src/app.ts`, `src/server.ts`, 9 route modules, 9 controllers, 4 services, 14 Mongoose models, 2 seed scripts, 5 Vitest + Supertest suites).
- **`web/`**: Workspace skeleton only (`web/package.json`). No React UI files exist yet.
- **`mobile/`**: Workspace skeleton only (`mobile/package.json`). No React Native UI files exist yet.
- **Root Docs**: `PHASE_STATUS.md`, `README.md`, `SETUP.md`, `API.md`, `DATABASE.md`, `ENVIRONMENT.md`, `TESTING.md`, `DEPLOYMENT.md`, `docs/BUSINESS.md`.

---

## 2. Existing MongoDB Collections & Mongoose Dependencies
### Collections (14 models in `backend/src/models/`)
1. `User` (`users`) – account identity, role, verification, active/deleted flags, normalized location.
2. `WorkerProfile` (`workerprofiles`) – skills, education, experience, preferredJobTypes, expectedSalary, resumeUrl, availability, languages.
3. `EmployerProfile` (`employerprofiles`) – companyName, employerType, description, industry, website, location, verificationStatus.
4. `Job` (`jobs`) – employerId, title, description, category, skills, salary, salaryType, jobType, vacancies, location, workMode, deadline, status, images.
5. `Application` (`applications`) – workerId, employerId, jobId, coverMessage, resumeUrl, status, statusHistory, appliedAt. Unique `(workerId, jobId)`.
6. `Conversation` (`conversations`) – participants (2), participantKey, lastMessage, unreadCounts.
7. `Message` (`messages`) – conversationId, senderId, content, readAt.
8. `Notification` (`notifications`) – userId, title, message, type, relatedId, isRead.
9. `SavedJob` (`savedjobs`) – userId, jobId. Unique `(userId, jobId)`.
10. `Report` (`reports`) – reporterId, reportedUserId, jobId, reason, description, status, resolution, resolvedBy.
11. `AdminLog` (`adminlogs`) – adminId, action, targetId, targetType, details.
12. `RefreshToken` (`refreshtokens`) – userId, tokenHash, expiresAt, revokedAt.
13. `PushToken` (`pushtokens`) – userId, token, platform, isActive.
14. `BlockedUser` (`blockedusers`) – blockerId, blockedId, reason.

### Missing Collections Required by Firebase Architecture (New)
- `attendance` (`attendance/{attendanceId}`)
- `transactions` (`transactions/{transactionId}`)
- `reviews` (`reviews/{reviewId}`)
- `categories` (`categories/{categoryId}`)
- `deviceTokens` (replaces `PushToken`)

### Package Dependencies to Replace (only after migration verification)
- `mongoose` (`backend/package.json`)
- `mongodb-memory-server` (`backend/package.json`)
- `jsonwebtoken`, `bcryptjs`, `cookie-parser` (replaced by Firebase Auth ID tokens + Firebase Admin SDK)
- `cloudinary`, `nodemailer` (replaced by Firebase Storage & Cloud Functions/FCM where applicable)

---

## 3. Existing Database Relationships
- `User (1)` ↔ `(1) WorkerProfile` / `EmployerProfile`
- `User [employer] (1)` → `(N) Job`
- `Job (1)` → `(N) Application` ← `(1) User [worker]` (unique per worker + job)
- `User (2)` ↔ `(N) Conversation` → `(N) Message`
- `User (1)` → `(N) Notification`, `SavedJob`, `Report`, `BlockedUser`, `RefreshToken`, `PushToken`
- `User [admin] (1)` → `(N) AdminLog`

---

## 4. Existing API Dependencies
- **Auth (`auth.controller.ts`, `middleware/auth.ts`)**: Custom JWT (`jsonwebtoken`), `bcryptjs`, `RefreshToken` collection, `httpOnly` cookie / mobile header.
- **Profiles (`profile.controller.ts`)**: Mongoose `WorkerProfile`, `EmployerProfile`, `User`.
- **Jobs (`job.controller.ts`)**: Mongoose aggregation pipeline for hyperlocal location ranking (`locality > city > district > state`), deadline expiry updates.
- **Applications (`application.controller.ts`)**: Mongoose `Application` with `statusHistory` array and duplicate check.
- **Chat (`chat.controller.ts`, `socket.service.ts`)**: Mongoose `Conversation`, `Message`, `BlockedUser`, Socket.IO rooms.
- **Notifications (`notification.controller.ts`, `notification.service.ts`)**: Mongoose `Notification`, `PushToken`, Expo push API + Socket.IO.
- **Uploads (`upload.controller.ts`, `storage.service.ts`)**: `multer` + Cloudinary / local disk fallback.
- **Reports & Admin (`report.controller.ts`, `admin.controller.ts`)**: Mongoose `Report`, `BlockedUser`, `AdminLog`, `Job`, `User`.
- **Missing Modules**: Attendance, Payment Tracking (`transactions`), Reviews, Categories, and transactional Job Capacity (`requiredWorkers` / `acceptedWorkers`).

---

## 5. Files Requiring Modification / Creation
### Modify
- `shared/src/enums.ts`, `shared/src/schemas.ts`, `shared/src/types.ts` (align with Firestore schema: `taluk`, `area`, `matchingMode`, `requiredWorkers`, `acceptedWorkers`, `attendance`, `transactions`, `reviews`, `categories`, Phone Auth / Firebase UID).
- `backend/src/config/`, `backend/src/middleware/auth.ts`, all `backend/src/controllers/` and `backend/src/services/` (migrate to `firebase-admin` Firestore & Auth).
- `backend/tests/` (migrate to Firebase Emulator Suite tests).
- `README.md`, `DATABASE.md`, `API.md`, `ENVIRONMENT.md`, `DEPLOYMENT.md`, `PHASE_STATUS.md`.

### Create
- `firebase.json`, `.firebaserc` (`partime-3d639`)
- `firestore.rules`, `firestore.indexes.json`, `storage.rules`
- `functions/` (Firebase Cloud Functions for role provisioning, admin claims, transactional job acceptance/capacity, employer verification, payment/attendance protection, notifications, account suspension, report management)
- `mobile/` (React Native Expo app) and `web/` (Website/Admin dashboard) in subsequent phases.

---

## 6. Firebase Services Required (`partime-3d639`)
1. **Firebase Authentication**: Phone OTP provider + custom claims (`role: 'worker' | 'employer' | 'admin'`).
2. **Cloud Firestore**: Primary database for all 13+ collections.
3. **Firebase Storage**: Profile photos, business images, employer verification documents, job images.
4. **Cloud Functions for Firebase**: Server-side transactions & privileged operations.
5. **Firebase Cloud Messaging (FCM)**: Push notifications via `deviceTokens`.
6. **Firebase App Check**: Play Integrity (Android production) + Debug provider (local dev).
7. **Firebase Emulator Suite**: Local Auth, Firestore, Functions, Storage testing.

---

## 7. Migration Risks & Mitigations
| Risk | Mitigation |
|---|---|
| **No live MongoDB data exists** | Only code/schemas exist in this workspace; zero user data at risk. Keep MongoDB files untouched until Firestore services & Emulator tests pass. |
| **Job Acceptance Race Conditions** | Use Firestore `runTransaction` inside Cloud Functions to atomically check `status === 'open'`, `acceptedWorkers < requiredWorkers`, increment `acceptedWorkers`, and set `filled`. |
| **Location Matching Without GPS** | Use strict equality queries on `area`, `pincode`, `taluk`, or `district` based on employer's `matchingMode`—never GPS/lat/lng, never auto-expanding range. |
| **Role Escalation / Privileged Fields** | Enforce via Firestore Security Rules (`isValidUserUpdate()`) + Firebase Custom Claims set only by Cloud Functions/Admin SDK. |
| **Composite Index Failures** | Define all required composite indexes in `firestore.indexes.json` and test queries in the Firebase Emulator Suite. |
