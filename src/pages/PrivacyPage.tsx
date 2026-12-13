import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { resetAnalyticsConsent } from '../utils/analytics';

export function PrivacyPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
      <div
        role="note"
        className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start gap-3"
      >
        <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-xs sm:text-sm text-amber-900 dark:text-amber-200 space-y-1">
          <p className="font-semibold">TEMPLATE — REVIEW BEFORE PUBLICATION</p>
          <p>
            This privacy policy draft reflects only the actual technologies verified in the SoSapient CRM codebase. It is not legal advice. Have your organization’s legal counsel review and add your official company entity name, contact email, and data retention periods before public launch.
          </p>
        </div>
      </div>

      <header className="space-y-3">
        <p className="text-xs font-semibold tracking-wider text-[#635BDB] dark:text-[#A5B4FC]">
          PRIVACY &amp; DATA TRANSPARENCY
        </p>
        <h1 className="text-3xl sm:text-4xl font-display font-bold text-slate-900 dark:text-slate-100">
          Privacy Policy
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Last verified against codebase: December 12, 2026
        </p>
      </header>

      <div className="space-y-6 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3">
          <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
            1. Data We Actually Collect &amp; Store
          </h2>
          <p>
            SoSapient CRM collects only information directly submitted through its public inquiry form or managed by authorized company employees inside the authenticated CRM workspace:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Public Inquiry Form (/contact):</strong> Full name, work email address, optional company name, optional team size, topic, inquiry message, request IP address, and browser user-agent stored in MongoDB for follow-up and abuse prevention.
            </li>
            <li>
              <strong>Employee Authentication &amp; Accounts (/login &amp; /app):</strong> Name, company email, optional phone number, bcrypt-hashed password, role, login timestamps, IP address, and user-agent recorded in login history and audit logs.
            </li>
            <li>
              <strong>Internal CRM Workspace Records:</strong> Leads, customer accounts, deals, activities, email templates, email logs, employee directory entries, sales targets, notifications, and saved dashboard layouts stored in MongoDB.
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3">
          <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
            2. Cookies &amp; Browser Storage Inventory
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Essential Authentication Cookie (<code>vantage_refresh</code>):</strong> An <code>HttpOnly</code>, rotating session refresh cookie scoped to <code>/api/v1/auth</code> used strictly to keep signed-in employees authenticated. Access tokens remain in memory and are never written to <code>localStorage</code>.
            </li>
            <li>
              <strong>Theme Preference (<code>vantage_theme</code> in <code>localStorage</code>):</strong> Stores only <code>light</code> or <code>dark</code> to remember your display preference.
            </li>
            <li>
              <strong>Consent Preference (<code>vantage_analytics_consent</code> in <code>localStorage</code>):</strong> Stores your choice (<code>granted</code> or <code>denied</code>) for optional analytics.
            </li>
          </ul>
          <div className="pt-2">
            <button
              type="button"
              onClick={resetAnalyticsConsent}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-[#635BDB]"
            >
              Update Cookie &amp; Analytics Preferences
            </button>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3">
          <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
            3. Third-Party Services &amp; Optional Analytics
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Google Fonts:</strong> Browser requests load typography (DM Sans, Plus Jakarta Sans, JetBrains Mono) from <code>fonts.googleapis.com</code> and <code>fonts.gstatic.com</code>.
            </li>
            <li>
              <strong>Optional Google Analytics 4:</strong> Only initialized if the deployment configures <code>VITE_GA_MEASUREMENT_ID</code> <em>and</em> you explicitly opt in via the consent banner. No passwords, emails, or CRM record details are transmitted to analytics.
            </li>
            <li>
              <strong>Optional SMTP Mail Relay:</strong> If an organization configures SMTP credentials on the server, outbound CRM emails are relayed through that configured SMTP provider.
            </li>
            <li>
              <strong>Services Not Used:</strong> This application does not embed third-party ad networks, social tracking pixels, payment processors, chatbots, or third-party map trackers.
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3">
          <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
            4. Security Safeguards &amp; Contact
          </h2>
          <p>
            SoSapient CRM enforces backend role-based access control, Zod request validation, MongoDB operator sanitization, rate limiting, and TLS/HTTPS redirection in production. To request access, correction, or deletion of submitted inquiry data, please contact your organization’s administrator or use our{' '}
            <a
              href="/contact"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/contact');
              }}
              className="text-[#635BDB] dark:text-[#A5B4FC] hover:underline font-medium"
            >
              Contact &amp; Workspace Request form
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
