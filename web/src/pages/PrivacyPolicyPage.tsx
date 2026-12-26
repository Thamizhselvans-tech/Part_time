import React from 'react';
import { Link } from 'react-router-dom';

export const PrivacyPolicyPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 py-10 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-10 space-y-6">
        <div className="border-b border-slate-200 pb-5">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-600">WorkConnect</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
            Privacy Policy
          </h1>
          <p className="text-sm text-slate-500 mt-2">
            Effective Date: December 26, 2026 &middot; Package ID: <code>com.workconnect.app</code>
          </p>
        </div>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">1. Overview</h2>
          <p>
            WorkConnect (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) operates the WorkConnect mobile
            application for Workers and Employers and the WorkConnect web portal. This Privacy Policy explains how
            we collect, use, store, and protect your personal information when you use our services.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">2. Information We Collect</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Account &amp; Profile Information:</strong> Full name, email address, phone number, role
              (Worker or Employer), skills, work experience, preferred job categories, expected salary, and business
              details (for Employers).
            </li>
            <li>
              <strong>Registration-Based Location (No GPS Tracking):</strong> State, District, Taluk, Area/Locality,
              and Pincode manually selected by you during registration or profile editing. WorkConnect does{' '}
              <strong>not</strong> collect background or continuous GPS location data.
            </li>
            <li>
              <strong>Photos &amp; Documents:</strong> Profile photos, employer job workplace photos, and optional
              resumes that you explicitly choose to upload via your device camera or photo gallery.
            </li>
            <li>
              <strong>Job &amp; Marketplace Activity:</strong> Job postings, applications, shortlisting/acceptance
              status, attendance records, payment records, reviews, in-app messages, and push notification tokens.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">3. App Permissions &amp; Why We Request Them</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Camera (<code>android.permission.CAMERA</code>):</strong> Used only when you tap &ldquo;Take
              Photo&rdquo; to capture workplace or profile photos.
            </li>
            <li>
              <strong>Photos / Media Library (<code>READ_MEDIA_IMAGES</code> / <code>READ_EXTERNAL_STORAGE</code>):</strong>{' '}
              Used only when you tap &ldquo;Choose from Gallery&rdquo; to attach images to a job posting or profile.
            </li>
            <li>
              <strong>Notifications (<code>POST_NOTIFICATIONS</code>):</strong> Used to send relevant job alerts,
              application updates, and employer/worker status notifications.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">4. How We Use &amp; Share Information</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Match Workers with relevant part-time, daily, temporary, and event-based jobs in their selected locality.</li>
            <li>Display verified employer job listings, photos, and business details to Workers.</li>
            <li>
              Enable optional WhatsApp contact <strong>only</strong> after an application is shortlisted/accepted and
              both parties have enabled WhatsApp contact consent in their profile settings.
            </li>
            <li>Prevent fraud, enforce platform safety, and verify employer and worker accounts.</li>
            <li>We do <strong>not</strong> sell your personal data to third parties or advertisers.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">5. Data Storage &amp; Security</h2>
          <p>
            All communications between the WorkConnect app and our backend servers use HTTPS/TLS encryption in transit.
            Authentication credentials are protected using secure hashing and token storage, and access to user
            records is enforced by role-based access control on Firebase Firestore and our API servers.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">6. Data Retention &amp; Account Deletion</h2>
          <p>
            We retain your account data while your account is active. You may request permanent deletion of your
            WorkConnect account and associated personal data at any time by visiting our{' '}
            <Link to="/delete-account" className="text-blue-600 font-semibold underline">
              Account Deletion Request page
            </Link>{' '}
            or emailing{' '}
            <a href="mailto:s.thamizhselvan911@gmail.com" className="text-blue-600 font-semibold underline">
              s.thamizhselvan911@gmail.com
            </a>
            .
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">7. Children&rsquo;s Privacy</h2>
          <p>
            WorkConnect is intended for users aged 18 and older. We do not knowingly collect personal information from
            children under 18.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">8. Contact Us</h2>
          <p>
            If you have any questions about this Privacy Policy or your data, please contact us at{' '}
            <a href="mailto:s.thamizhselvan911@gmail.com" className="text-blue-600 font-semibold underline">
              s.thamizhselvan911@gmail.com
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
};
