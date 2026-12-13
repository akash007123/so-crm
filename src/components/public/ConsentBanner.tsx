import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import {
  getAnalyticsConsent,
  getGaMeasurementId,
  setAnalyticsConsent,
  trackPageView,
} from '../../utils/analytics';

export function ConsentBanner({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [visible, setVisible] = useState(false);
  const hasGaConfigured = Boolean(getGaMeasurementId());

  useEffect(() => {
    const consent = getAnalyticsConsent();
    if (consent === 'unset') {
      setVisible(true);
    }

    const handleReopen = () => setVisible(true);
    window.addEventListener('vantage:open-consent', handleReopen);
    return () => window.removeEventListener('vantage:open-consent', handleReopen);
  }, []);

  if (!visible) return null;

  const choose = (choice: 'granted' | 'denied') => {
    setAnalyticsConsent(choice);
    setVisible(false);
    if (choice === 'granted') {
      trackPageView(window.location.pathname, document.title);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Cookie and analytics preferences"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-md z-50 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] shadow-xl p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
          <ShieldCheck className="h-4 w-4 text-[#635BDB] shrink-0" aria-hidden="true" />
          <h2 className="text-sm font-display font-semibold">Privacy &amp; Cookie Preferences</h2>
        </div>
        <button
          type="button"
          onClick={() => choose('denied')}
          aria-label="Decline optional analytics and close banner"
          className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        Sosapient CRM uses an essential HttpOnly authentication cookie when employees sign in and stores your light/dark theme locally.{' '}
        {hasGaConfigured
          ? 'Optional Google Analytics 4 measurement stays disabled unless you accept analytics cookies.'
          : 'No advertising trackers are active; optional analytics remain disabled unless enabled and accepted.'}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <a
          href="/privacy"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/privacy');
          }}
          className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline"
        >
          Read Privacy Policy
        </a>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => choose('denied')}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={() => choose('granted')}
            className="px-3 py-1.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold transition-colors"
          >
            Accept Analytics
          </button>
        </div>
      </div>
    </div>
  );
}
