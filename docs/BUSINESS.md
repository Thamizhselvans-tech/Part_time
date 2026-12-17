# WorkConnect – Business Context

## 1. Executive Summary
WorkConnect is a job marketplace connecting workers (students, freshers, skilled, and daily-wage workers) with employers (shops, restaurants, small businesses, companies, and individuals). It runs on a responsive website, Android, and iOS apps sharing one REST + Socket.IO backend and one MongoDB database (`workconnect`).

## 2. Problem Statement
- Small employers and informal-sector workers rely on word of mouth, WhatsApp groups, and paper notices, which are slow, untracked, and unsafe.
- Large job portals (LinkedIn, Indeed) target white-collar, long-term roles and poorly serve daily-wage, part-time, and hyperlocal jobs.
- Workers face fake listings and fee scams; employers face no-shows and unqualified applicants.
- Neither side has a unified way to track applications, chat safely, or build trust.

## 3. Vision & Mission
- **Vision:** The most trusted place to find local and flexible work.
- **Mission:** Make hiring and job-hunting fast, safe, and simple for people the big portals ignore.

## 4. Target Users & Personas
- **Workers:** College students seeking part-time work, freshers, skilled tradespeople (e.g., electricians), and daily-wage workers.
- **Employers:** Shopkeepers, restaurant owners, small businesses, HR executives at small companies, and individuals.
- **Admins / Moderators:** Platform operators who suspend fraudulent accounts, remove scam jobs, review reports, and maintain audit logs.

## 5. Key Differentiators & Product Rules
- **Privacy-First Hyperlocal Matching:** Matching uses only manually registered structured address fields (`country`, `state`, `district`, `city`, `locality`, `pincode`). GPS, device location permissions, live tracking, and km-distance calculations are permanently excluded by design.
- **All Job Types in One Place:** `part-time`, `full-time`, `daily-wage`, `temporary`, `freelance`, `internship`, `local`, `remote`.
- **Built-in Chat & Application Tracking:** One application per `(workerId, jobId)` with full status history (`applied`, `viewed`, `shortlisted`, `accepted`, `rejected`, `withdrawn`). Real-time 1-to-1 chat is created and authorized strictly between the worker-employer pair when an application exists.
- **Trust & Safety:** Reporting for users/jobs, block lists, admin moderation with `AdminLog` audit trail, and zero fees for workers (workers are never charged to apply).
- **Real Data Only:** Analytics and landing-page metrics must always reflect real database records—never fabricated or hardcoded numbers.

## 6. MVP Scope & Exclusions
- **In Scope (MVP):** Email-verified registration/login, worker & employer profiles, job CRUD & auto-expiry, location-ranked search, applications & saved jobs, real-time Socket.IO chat, in-app & mobile push notifications, file uploads (photos, resumes, job images), reporting & admin moderation, web and React Native mobile apps.
- **Out of Scope (MVP):** Online payments, background checks, video interviews, live GPS tracking (permanently excluded).

## 7. Success Metrics (KPIs)
- Active job posts per month
- Registered workers with complete profiles
- Applications per job and shortlist rate
- Reported listings resolved within 48h
- 30-day returning users
