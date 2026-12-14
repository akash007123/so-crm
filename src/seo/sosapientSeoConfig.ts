import {
  CRM_GUIDE_ARTICLES,
  HOME_FAQ_ITEMS,
  MASTER_FAQ_ITEMS,
  REGIONAL_CRM_PAGES,
  type FaqItem,
} from '../data/crmContentData';
import { buildValidatedFaqPageNode } from './faqSchemaValidator';

export const BRAND_NAME = 'Sosapient CRM';
export const ORGANIZATION_NAME = 'Sosapient';
export const DEFAULT_PRODUCTION_ORIGIN = 'https://sosapient.in';

export interface RouteSeoEntry {
  title: string;
  description: string;
  robots: string;
  indexable: boolean;
  ogType: 'website' | 'article';
  breadcrumbTrail?: Array<{ name: string; path: string }>;
  sitemapPriority?: string;
  sitemapChangefreq?: 'weekly' | 'monthly' | 'yearly';
  schemaKind?: 'product_home' | 'features' | 'faq' | 'contact' | 'privacy' | 'regional' | 'guides_hub' | 'article';
  regionServed?: string;
  articleMeta?: {
    headline: string;
    datePublished: string;
    dateModified: string;
  };
}

export const PUBLIC_ROUTE_SEO: Record<string, RouteSeoEntry> = {
  '/': {
    title: 'Sales CRM & Lead Management Software in India | SoSapient CRM',
    description:
      'Manage leads, customers, deals, sales pipelines, team performance and business activities with SoSapient CRM. Explore a smarter sales management solution for growing businesses in India.',
    robots: 'index,follow',
    indexable: true,
    ogType: 'website',
    breadcrumbTrail: [{ name: 'Home', path: '/' }],
    sitemapPriority: '1.0',
    sitemapChangefreq: 'weekly',
    schemaKind: 'product_home',
  },
  '/features': {
    title: 'CRM Features, Lead Scoring, Pipeline & RBAC | SoSapient CRM',
    description:
      'Explore SoSapient CRM features: lead management, 0–100 automated lead scoring, 7-stage Kanban deal pipeline, email templates, customizable dashboards, and 4-role RBAC.',
    robots: 'index,follow',
    indexable: true,
    ogType: 'website',
    breadcrumbTrail: [
      { name: 'Home', path: '/' },
      { name: 'CRM Features', path: '/features' },
    ],
    sitemapPriority: '0.9',
    sitemapChangefreq: 'weekly',
    schemaKind: 'features',
  },
  '/faq': {
    title: 'Sales CRM & Lead Management FAQ | SoSapient CRM',
    description:
      'Direct answers on SoSapient CRM: sales CRM fundamentals, lead scoring rules, deduplicated customers, Kanban pipelines, role-based security, and MongoDB architecture.',
    robots: 'index,follow',
    indexable: true,
    ogType: 'website',
    breadcrumbTrail: [
      { name: 'Home', path: '/' },
      { name: 'FAQ', path: '/faq' },
    ],
    sitemapPriority: '0.8',
    sitemapChangefreq: 'monthly',
    schemaKind: 'faq',
  },
  '/contact': {
    title: 'Request a CRM Demo or Contact Sales | SoSapient CRM',
    description:
      'Request a live SoSapient CRM demo, custom deployment walkthrough, or team workspace onboarding for your sales organization in India.',
    robots: 'index,follow',
    indexable: true,
    ogType: 'website',
    breadcrumbTrail: [
      { name: 'Home', path: '/' },
      { name: 'Request Demo & Contact', path: '/contact' },
    ],
    sitemapPriority: '0.85',
    sitemapChangefreq: 'monthly',
    schemaKind: 'contact',
  },
  '/privacy': {
    title: 'Privacy Policy & Data Transparency | SoSapient CRM',
    description:
      'Review how SoSapient CRM handles authentication cookies, theme preferences, MongoDB data storage, inquiry submissions, and consent-based analytics.',
    robots: 'index,follow',
    indexable: true,
    ogType: 'website',
    breadcrumbTrail: [
      { name: 'Home', path: '/' },
      { name: 'Privacy Policy', path: '/privacy' },
    ],
    sitemapPriority: '0.4',
    sitemapChangefreq: 'yearly',
    schemaKind: 'privacy',
  },
  '/crm-software-india': {
    title: 'CRM Software in India for Growing Sales Teams | SoSapient CRM',
    description:
      'Discover SoSapient CRM software in India for SMEs, IT companies, agencies, and B2B sales teams. Track leads, deals, targets, and team dashboards securely.',
    robots: 'index,follow',
    indexable: true,
    ogType: 'website',
    breadcrumbTrail: [
      { name: 'Home', path: '/' },
      { name: 'CRM Software in India', path: '/crm-software-india' },
    ],
    sitemapPriority: '0.9',
    sitemapChangefreq: 'monthly',
    schemaKind: 'regional',
    regionServed: 'India',
  },
  '/crm-software-madhya-pradesh': {
    title: 'CRM Software in Madhya Pradesh | SoSapient Sales CRM',
    description:
      'Unify multi-city lead tracking, sales pipelines, and executive targets across Indore, Bhopal, Ujjain, and Dewas with SoSapient CRM in Madhya Pradesh.',
    robots: 'index,follow',
    indexable: true,
    ogType: 'website',
    breadcrumbTrail: [
      { name: 'Home', path: '/' },
      { name: 'CRM Software in India', path: '/crm-software-india' },
      { name: 'Madhya Pradesh', path: '/crm-software-madhya-pradesh' },
    ],
    sitemapPriority: '0.85',
    sitemapChangefreq: 'monthly',
    schemaKind: 'regional',
    regionServed: 'Madhya Pradesh, India',
  },
  '/crm-software-indore': {
    title: 'Sales & Lead Management CRM Software in Indore | SoSapient',
    description:
      'SoSapient CRM for Indore IT companies, software firms, agencies, and B2B businesses. Manage leads, automated scoring, Kanban pipelines, and team KPIs.',
    robots: 'index,follow',
    indexable: true,
    ogType: 'website',
    breadcrumbTrail: [
      { name: 'Home', path: '/' },
      { name: 'Madhya Pradesh', path: '/crm-software-madhya-pradesh' },
      { name: 'Indore', path: '/crm-software-indore' },
    ],
    sitemapPriority: '0.85',
    sitemapChangefreq: 'monthly',
    schemaKind: 'regional',
    regionServed: 'Indore, Madhya Pradesh, India',
  },
  '/crm-software-ujjain': {
    title: 'CRM Software & Business Solutions in Ujjain | SoSapient CRM',
    description:
      'Organize leads, customer histories, follow-up reminders, and sales pipelines for service, education, and B2B businesses in Ujjain with SoSapient CRM.',
    robots: 'index,follow',
    indexable: true,
    ogType: 'website',
    breadcrumbTrail: [
      { name: 'Home', path: '/' },
      { name: 'Madhya Pradesh', path: '/crm-software-madhya-pradesh' },
      { name: 'Ujjain', path: '/crm-software-ujjain' },
    ],
    sitemapPriority: '0.8',
    sitemapChangefreq: 'monthly',
    schemaKind: 'regional',
    regionServed: 'Ujjain, Madhya Pradesh, India',
  },
  '/crm-software-bhopal': {
    title: 'CRM Software in Bhopal for Sales & Service Teams | SoSapient',
    description:
      'Role-based sales CRM software for Bhopal consulting firms, enterprise service teams, and B2B organizations with audit logs, Kanban pipelines, and HR isolation.',
    robots: 'index,follow',
    indexable: true,
    ogType: 'website',
    breadcrumbTrail: [
      { name: 'Home', path: '/' },
      { name: 'Madhya Pradesh', path: '/crm-software-madhya-pradesh' },
      { name: 'Bhopal', path: '/crm-software-bhopal' },
    ],
    sitemapPriority: '0.8',
    sitemapChangefreq: 'monthly',
    schemaKind: 'regional',
    regionServed: 'Bhopal, Madhya Pradesh, India',
  },
  '/crm-software-dewas': {
    title: 'CRM Software in Dewas for B2B & Sales Teams | SoSapient CRM',
    description:
      'Track B2B inquiries, deduplicated industrial customer accounts, quotation stages, and executive quotas in Dewas with SoSapient CRM.',
    robots: 'index,follow',
    indexable: true,
    ogType: 'website',
    breadcrumbTrail: [
      { name: 'Home', path: '/' },
      { name: 'Madhya Pradesh', path: '/crm-software-madhya-pradesh' },
      { name: 'Dewas', path: '/crm-software-dewas' },
    ],
    sitemapPriority: '0.8',
    sitemapChangefreq: 'monthly',
    schemaKind: 'regional',
    regionServed: 'Dewas, Madhya Pradesh, India',
  },
  '/guides': {
    title: 'Sales CRM & Lead Management Guides | SoSapient CRM',
    description:
      'Practical B2B guides on sales CRM software, lead management best practices, 7-stage pipeline tracking, and choosing the right CRM in India.',
    robots: 'index,follow',
    indexable: true,
    ogType: 'website',
    breadcrumbTrail: [
      { name: 'Home', path: '/' },
      { name: 'CRM Guides', path: '/guides' },
    ],
    sitemapPriority: '0.85',
    sitemapChangefreq: 'weekly',
    schemaKind: 'guides_hub',
  },
  '/guides/what-is-sales-crm-software': {
    title: 'What Is Sales CRM Software? Complete Guide | SoSapient CRM',
    description:
      'Learn what sales CRM software is, how it unifies leads, customers, deals, and follow-ups, and how growing teams replace scattered spreadsheets.',
    robots: 'index,follow',
    indexable: true,
    ogType: 'article',
    breadcrumbTrail: [
      { name: 'Home', path: '/' },
      { name: 'CRM Guides', path: '/guides' },
      { name: 'What Is Sales CRM Software?', path: '/guides/what-is-sales-crm-software' },
    ],
    sitemapPriority: '0.8',
    sitemapChangefreq: 'monthly',
    schemaKind: 'article',
    articleMeta: {
      headline: 'What Is Sales CRM Software? A Complete Business Guide',
      datePublished: '2026-12-12',
      dateModified: '2026-12-12',
    },
  },
  '/guides/how-to-manage-sales-leads-efficiently': {
    title: 'How to Manage Sales Leads Efficiently | SoSapient CRM',
    description:
      'Practical lead management guide: capture leads, enforce assignment accountability, score prospects 0–100, and manage follow-ups without leaks.',
    robots: 'index,follow',
    indexable: true,
    ogType: 'article',
    breadcrumbTrail: [
      { name: 'Home', path: '/' },
      { name: 'CRM Guides', path: '/guides' },
      {
        name: 'How to Manage Sales Leads Efficiently',
        path: '/guides/how-to-manage-sales-leads-efficiently',
      },
    ],
    sitemapPriority: '0.8',
    sitemapChangefreq: 'monthly',
    schemaKind: 'article',
    articleMeta: {
      headline: 'How to Manage Sales Leads Efficiently Without Losing Follow-Ups',
      datePublished: '2026-12-12',
      dateModified: '2026-12-12',
    },
  },
  '/guides/sales-pipeline-management-guide': {
    title: 'Sales Pipeline Management: Complete Guide | SoSapient CRM',
    description:
      'Master 7-stage sales pipeline management, deal stage probabilities, transition history, and revenue tracking to close deals consistently.',
    robots: 'index,follow',
    indexable: true,
    ogType: 'article',
    breadcrumbTrail: [
      { name: 'Home', path: '/' },
      { name: 'CRM Guides', path: '/guides' },
      { name: 'Sales Pipeline Management Guide', path: '/guides/sales-pipeline-management-guide' },
    ],
    sitemapPriority: '0.8',
    sitemapChangefreq: 'monthly',
    schemaKind: 'article',
    articleMeta: {
      headline: 'Sales Pipeline Management: A Practical Guide for Growing Sales Teams',
      datePublished: '2026-12-12',
      dateModified: '2026-12-12',
    },
  },
  '/guides/how-to-choose-crm-software-in-india': {
    title: 'How to Choose CRM Software in India | SoSapient CRM',
    description:
      'A practical checklist for Indian businesses evaluating sales CRM software: role-based security, lead tracking, analytics, and team scalability.',
    robots: 'index,follow',
    indexable: true,
    ogType: 'article',
    breadcrumbTrail: [
      { name: 'Home', path: '/' },
      { name: 'CRM Guides', path: '/guides' },
      {
        name: 'How to Choose CRM Software in India',
        path: '/guides/how-to-choose-crm-software-in-india',
      },
    ],
    sitemapPriority: '0.8',
    sitemapChangefreq: 'monthly',
    schemaKind: 'article',
    articleMeta: {
      headline: 'How to Choose the Right CRM Software for Growing Businesses in India',
      datePublished: '2026-12-12',
      dateModified: '2026-12-12',
    },
  },
  '/thank-you': {
    title: 'Submission Received | SoSapient CRM',
    description: 'Confirmation page for submitted SoSapient CRM demo requests and inquiries.',
    robots: 'noindex,nofollow',
    indexable: false,
    ogType: 'website',
  },
  '/login': {
    title: 'Workspace Sign In | SoSapient CRM',
    description:
      'Secure internal sign-in and admin-invited registration for SoSapient CRM workspace users.',
    robots: 'noindex,nofollow',
    indexable: false,
    ogType: 'website',
  },
};

export const PUBLIC_INDEXABLE_PATHS = Object.entries(PUBLIC_ROUTE_SEO)
  .filter(([, meta]) => meta.indexable)
  .map(([routePath]) => routePath);

export const VALID_APP_SEGMENTS = new Set([
  '',
  'dashboard',
  'leads',
  'lead-assignments',
  'emails',
  'deals',
  'pipeline',
  'activities',
  'analytics',
  'targets',
  'notifications',
  'users',
  'roles',
  'audit',
  'settings',
  'tv',
]);

export function normalizeSeoPathname(rawPath: string): string {
  const clean = (rawPath || '/').split('?')[0].split('#')[0];
  if (clean === '/') return '/';
  return clean.replace(/\/+$/, '') || '/';
}

export function resolvePublicRouteSeo(
  pathname: string,
  customAppTitle?: string
): { statusCode: number; seo: RouteSeoEntry } {
  const normalized = normalizeSeoPathname(pathname);

  if (PUBLIC_ROUTE_SEO[normalized]) {
    return { statusCode: 200, seo: PUBLIC_ROUTE_SEO[normalized] };
  }

  if (normalized === '/app' || normalized.startsWith('/app/')) {
    const segment = normalized === '/app' ? '' : normalized.slice('/app/'.length);
    if (VALID_APP_SEGMENTS.has(segment)) {
      const fallbackLabel = segment ? segment.charAt(0).toUpperCase() + segment.slice(1) : 'Workspace';
      return {
        statusCode: 200,
        seo: {
          title: `${customAppTitle || fallbackLabel} | ${BRAND_NAME}`,
          description: 'Internal authenticated SoSapient CRM workspace.',
          robots: 'noindex,nofollow',
          indexable: false,
          ogType: 'website',
        },
      };
    }
  }

  return {
    statusCode: 404,
    seo: {
      title: `Page Not Found (404) | ${BRAND_NAME}`,
      description:
        'The requested SoSapient CRM page could not be found. Return to the homepage, explore CRM features, or sign in to your workspace.',
      robots: 'noindex,nofollow',
      indexable: false,
      ogType: 'website',
    },
  };
}

function getVisibleFaqsForRoute(normalizedPath: string): FaqItem[] {
  if (normalizedPath === '/') return HOME_FAQ_ITEMS;
  if (normalizedPath === '/faq') return MASTER_FAQ_ITEMS;
  if (REGIONAL_CRM_PAGES[normalizedPath]) return REGIONAL_CRM_PAGES[normalizedPath].faqs;
  if (CRM_GUIDE_ARTICLES[normalizedPath]) return CRM_GUIDE_ARTICLES[normalizedPath].faqs;
  return [];
}

export function buildJsonLdGraphObject(
  origin: string,
  normalizedPath: string,
  seo: RouteSeoEntry
): Record<string, unknown> | null {
  if (!seo.indexable) return null;

  const cleanOrigin = origin.replace(/\/+$/, '');
  const canonicalUrl = `${cleanOrigin}${normalizedPath === '/' ? '/' : normalizedPath}`;

  const graph: Record<string, unknown>[] = [
    {
      '@type': 'Organization',
      '@id': `${cleanOrigin}/#organization`,
      name: ORGANIZATION_NAME,
      url: `${cleanOrigin}/`,
      logo: {
        '@type': 'ImageObject',
        url: 'https://ik.imagekit.io/sentyaztie/Dicon.png?updatedAt=1750067621393',
      },
      description:
        'SoSapient builds SoSapient CRM, a sales CRM, lead management, deal pipeline, and role-based analytics software platform for growing businesses in India and Madhya Pradesh.',
      areaServed: [
        { '@type': 'Country', name: 'India' },
        { '@type': 'AdministrativeArea', name: 'Madhya Pradesh' },
        { '@type': 'City', name: 'Indore' },
        { '@type': 'City', name: 'Ujjain' },
        { '@type': 'City', name: 'Bhopal' },
        { '@type': 'City', name: 'Dewas' },
      ],
    },
    {
      '@type': 'WebSite',
      '@id': `${cleanOrigin}/#website`,
      url: `${cleanOrigin}/`,
      name: BRAND_NAME,
      publisher: { '@id': `${cleanOrigin}/#organization` },
      inLanguage: 'en-IN',
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${cleanOrigin}/#software`,
      name: BRAND_NAME,
      alternateName: 'SoSapient Sales CRM',
      applicationCategory: 'BusinessApplication',
      applicationSubCategory: 'Sales CRM & Lead Management Software',
      operatingSystem: 'Web',
      url: `${cleanOrigin}/`,
      publisher: { '@id': `${cleanOrigin}/#organization` },
      description:
        'Sales CRM and lead management software built on React, Express, and MongoDB with 4-role RBAC, automated 0–100 rule-based lead scoring, deduplicated customer conversion, a 7-stage Kanban pipeline, email templates, and customizable dashboards.',
      featureList: [
        'Lead Management, Assignment Tracking & CSV Import/Export',
        'Automated 0–100 Rule-Based Lead Scoring Engine',
        '7-Stage Drag-and-Drop Kanban Sales Pipeline',
        'Deduplicated Lead-to-Deal Customer Management',
        'Email Template Composer with Merge Variables & Per-Lead History',
        'Customizable Drag-and-Drop Role Dashboards (Company, Team, Personal, HR)',
        '4-Role Backend RBAC (Admin, Manager, Sales Executive, HR)',
        'Privacy-Hardened Office TV Sales Overview',
      ],
    },
    {
      '@type': 'Product',
      '@id': `${cleanOrigin}/#product`,
      name: BRAND_NAME,
      brand: { '@id': `${cleanOrigin}/#organization` },
      manufacturer: { '@id': `${cleanOrigin}/#organization` },
      category: 'Customer Relationship Management Software',
      url: `${cleanOrigin}/`,
      image: `${cleanOrigin}/og-image.svg`,
      description:
        'SoSapient CRM helps growing businesses in India manage leads, customers, sales pipelines, email follow-ups, employee targets, and role-based analytics in one secure platform.',
    },
    {
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: seo.title,
      description: seo.description,
      isPartOf: { '@id': `${cleanOrigin}/#website` },
      about: { '@id': `${cleanOrigin}/#software` },
      inLanguage: 'en-IN',
      ...(seo.regionServed
        ? {
            spatialCoverage: {
              '@type': 'Place',
              name: seo.regionServed,
            },
          }
        : {}),
    },
  ];

  if (seo.breadcrumbTrail && seo.breadcrumbTrail.length > 1) {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${canonicalUrl}#breadcrumb`,
      itemListElement: seo.breadcrumbTrail.map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: crumb.name,
        item: `${cleanOrigin}${crumb.path === '/' ? '/' : crumb.path}`,
      })),
    });
  }

  if (seo.schemaKind === 'article' && seo.articleMeta) {
    graph.push({
      '@type': 'Article',
      '@id': `${canonicalUrl}#article`,
      headline: seo.articleMeta.headline,
      description: seo.description,
      url: canonicalUrl,
      mainEntityOfPage: { '@id': `${canonicalUrl}#webpage` },
      author: { '@id': `${cleanOrigin}/#organization` },
      publisher: { '@id': `${cleanOrigin}/#organization` },
      datePublished: seo.articleMeta.datePublished,
      dateModified: seo.articleMeta.dateModified,
      inLanguage: 'en-IN',
      image: `${cleanOrigin}/og-image.svg`,
    });
  }

  const visibleFaqs = getVisibleFaqsForRoute(normalizedPath);
  if (visibleFaqs.length > 0) {
    const validatedFaqNode = buildValidatedFaqPageNode(canonicalUrl, visibleFaqs);
    if (validatedFaqNode) {
      graph.push(validatedFaqNode as unknown as Record<string, unknown>);
    }
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
