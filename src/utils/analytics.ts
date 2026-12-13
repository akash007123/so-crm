export type AnalyticsConsentStatus = 'unset' | 'granted' | 'denied';

const CONSENT_STORAGE_KEY = 'vantage_analytics_consent';
const AI_REFERRAL_DOMAINS: Array<{ host: string; platform: string }> = [
  { host: 'chatgpt.com', platform: 'ChatGPT' },
  { host: 'chat.openai.com', platform: 'ChatGPT' },
  { host: 'perplexity.ai', platform: 'Perplexity' },
  { host: 'gemini.google.com', platform: 'Gemini' },
  { host: 'copilot.microsoft.com', platform: 'Microsoft Copilot' },
  { host: 'claude.ai', platform: 'Claude' },
];

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let gaInitialized = false;
let aiReferralTracked = false;

export function getGaMeasurementId(): string {
  const id = (import.meta.env.VITE_GA_MEASUREMENT_ID || '').trim();
  return /^G-[A-Z0-9]+$/i.test(id) ? id : '';
}

export function getAnalyticsConsent(): AnalyticsConsentStatus {
  if (typeof window === 'undefined') return 'unset';
  const stored = window.localStorage.getItem(CONSENT_STORAGE_KEY);
  if (stored === 'granted' || stored === 'denied') return stored;
  return 'unset';
}

export function setAnalyticsConsent(status: 'granted' | 'denied'): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(CONSENT_STORAGE_KEY, status);

  if (status === 'granted') {
    initGa4IfConsented();
  } else if (window.gtag) {
    window.gtag('consent', 'update', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
  }
}

export function resetAnalyticsConsent(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(CONSENT_STORAGE_KEY);
  window.dispatchEvent(new CustomEvent('vantage:open-consent'));
}

export function initGa4IfConsented(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const measurementId = getGaMeasurementId();
  if (!measurementId) return false;
  if (getAnalyticsConsent() !== 'granted') return false;

  if (!gaInitialized) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };

    window.gtag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    window.gtag('js', new Date());
    window.gtag('config', measurementId, {
      anonymize_ip: true,
      send_page_view: false,
    });

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    document.head.appendChild(script);
    gaInitialized = true;
  }

  trackAiReferralOnce();
  return true;
}

function trackAiReferralOnce(): void {
  if (aiReferralTracked || typeof document === 'undefined' || !window.gtag) return;
  const ref = document.referrer;
  if (!ref) return;
  try {
    const hostname = new URL(ref).hostname.toLowerCase();
    const matched = AI_REFERRAL_DOMAINS.find(
      (entry) => hostname === entry.host || hostname.endsWith(`.${entry.host}`)
    );
    if (matched) {
      aiReferralTracked = true;
      window.gtag('event', 'ai_referral_visit', {
        ai_platform: matched.platform,
        referrer_host: hostname,
        landing_path: window.location.pathname,
      });
    }
  } catch {
    // Ignore malformed referrer
  }
}

export function trackPageView(pathname: string, pageTitle: string): void {
  if (!initGa4IfConsented() || !window.gtag) return;
  // Never transmit query parameters or tokens from internal workspace pages
  const cleanPath = pathname.split('?')[0];
  window.gtag('event', 'page_view', {
    page_path: cleanPath,
    page_title: pageTitle,
    page_location: `${window.location.origin}${cleanPath}`,
  });
}

export function trackFormConversion(eventParams: {
  formName: string;
  topic?: string;
  teamSize?: string;
}): void {
  if (!initGa4IfConsented() || !window.gtag) return;
  // Strictly non-PII event parameters (never send emails, names, or passwords)
  window.gtag('event', 'generate_lead', {
    form_name: eventParams.formName,
    inquiry_topic: eventParams.topic || 'General Inquiry',
    team_size: eventParams.teamSize || 'unspecified',
  });
}
