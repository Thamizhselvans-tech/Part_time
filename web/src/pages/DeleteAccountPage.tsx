import React from 'react';
import { Link } from 'react-router-dom';

export const DeleteAccountPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 py-10 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-10 space-y-6">
        <div className="border-b border-slate-200 pb-5">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-600">WorkConnect</p>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
            Account &amp; Data Deletion Request
          </h1>
        </div>

        <div className="space-y-3 text-sm leading-relaxed">
          <p>
            You can request permanent deletion of your WorkConnect account (<code>com.workconnect.app</code>) and all
            associated profile data, uploaded photos, and application history.
          </p>
          <h2 className="text-base font-bold text-slate-900 pt-2">How to Request Deletion</h2>
          <ol className="list-decimal pl-5 space-y-1.5">
            <li>
              Send an email to{' '}
              <a href="mailto:s.thamizhselvan911@gmail.com?subject=WorkConnect%20Account%20Deletion%20Request" className="text-blue-600 font-semibold underline">
                s.thamizhselvan911@gmail.com
              </a>{' '}
              from your registered email address.
            </li>
            <li>Include your registered phone number and Registration ID (e.g., <code>WC-W-...</code> or <code>WC-E-...</code>).</li>
            <li>
              Your account and personal profile records will be deleted within <strong>7 business days</strong>, except
              where retention is required by law or dispute resolution.
            </li>
          </ol>
          <p className="pt-3">
            <Link to="/privacy-policy" className="text-blue-600 font-semibold underline">
              &larr; Back to Privacy Policy
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
