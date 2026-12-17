import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createApp } from './backend/src/app.js';
import { connectDatabase, disconnectDatabase } from './backend/src/config/db.js';
import { globalErrorHandler } from './backend/src/middleware/error.middleware.js';
import { closeSocketServer, initSocketServer } from './backend/src/realtime/socket.js';
import { getIndexNowKey } from './backend/src/services/indexnow.service.js';
import { seedDatabaseIfEmpty } from './backend/src/services/seed.service.js';
import {
  startEmailSequenceWorker,
  stopEmailSequenceWorker,
} from './backend/src/services/emailSequence.service.js';
import {
  BRAND_NAME,
  PUBLIC_INDEXABLE_PATHS,
  PUBLIC_ROUTE_SEO,
  buildJsonLdGraphObject,
  normalizeSeoPathname,
  resolvePublicRouteSeo,
  type RouteSeoEntry,
} from './src/seo/sosapientSeoConfig.ts';

dotenv.config();

function getCanonicalOrigin(req: express.Request): string {
  const configured = (process.env.SITE_URL || process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
    .split(',')[0]
    .trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000')
    .split(',')[0]
    .trim();
  return `${proto}://${host}`;
}

function escapeHtmlAttr(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function serializeJsonLd(origin: string, normalizedPath: string, seo: RouteSeoEntry): string {
  const graphObject = buildJsonLdGraphObject(origin, normalizedPath, seo);
  if (!graphObject) return '';
  const safeJson = JSON.stringify(graphObject).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${safeJson}</script>`;
}

function injectSeoIntoHtml(
  templateHtml: string,
  origin: string,
  pathname: string,
  seo: RouteSeoEntry
): string {
  const normalizedPath = normalizeSeoPathname(pathname);
  const canonicalUrl = `${origin}${normalizedPath === '/' ? '/' : normalizedPath}`;
  const ogImageUrl = `${origin}/og-image.svg`;
  const safeTitle = escapeHtmlAttr(seo.title);
  const safeDesc = escapeHtmlAttr(seo.description);
  const safeRobots = escapeHtmlAttr(seo.robots);
  const safeCanonical = escapeHtmlAttr(canonicalUrl);
  const safeOgImage = escapeHtmlAttr(ogImageUrl);

  const headTags = [
    seo.indexable ? `<link rel="canonical" href="${safeCanonical}" />` : '',
    `<meta property="og:site_name" content="${BRAND_NAME}" />`,
    `<meta property="og:locale" content="en_IN" />`,
    `<meta property="og:type" content="${seo.ogType || 'website'}" />`,
    `<meta property="og:title" content="${safeTitle}" />`,
    `<meta property="og:description" content="${safeDesc}" />`,
    `<meta property="og:url" content="${safeCanonical}" />`,
    `<meta property="og:image" content="${safeOgImage}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="SoSapient CRM — Smart Sales CRM and Lead Management Software in India" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${safeTitle}" />`,
    `<meta name="twitter:description" content="${safeDesc}" />`,
    `<meta name="twitter:image" content="${safeOgImage}" />`,
    serializeJsonLd(origin, normalizedPath, seo),
  ]
    .filter(Boolean)
    .join('\n    ');

  return templateHtml
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="robots" content="${safeRobots}" />`
    )
    .replace('<!--SEO_HEAD_TAGS-->', headTags);
}

function resolveListenPort(): number {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--port' && args[i + 1]) {
      const parsed = Number(args[i + 1]);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  }
  if (process.env.NODE_ENV !== 'production') {
    const envPort = Number(process.env.PORT);
    if (envPort && envPort !== 8080) return envPort;
    return 3000;
  }
  return Number(process.env.PORT) || 3000;
}

async function startServer() {
  let dbReadyError: Error | null = null;

  // Kick off MongoDB connection + idempotent seeding immediately without blocking port binding
  const dbReadyPromise = (async () => {
    await connectDatabase();
    await seedDatabaseIfEmpty();
  })().catch((err) => {
    dbReadyError = err instanceof Error ? err : new Error(String(err));
    console.error('[SoSapient CRM] MongoDB initialization error:', dbReadyError.message);
  });

  const rootApp = express();
  rootApp.set('trust proxy', 1);
  const httpServer = http.createServer(rootApp);
  const PORT = resolveListenPort();
  const isProd = process.env.NODE_ENV === 'production';

  // Enforce HTTPS redirect behind production reverse proxies (exempting localhost & health checks)
  if (isProd) {
    rootApp.use((req, res, next) => {
      const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
      const host = String(req.headers['x-forwarded-host'] || req.headers.host || '')
        .split(',')[0]
        .trim();
      const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
      if (proto === 'http' && host && !isLocal && req.path !== '/api/v1/health') {
        return res.redirect(301, `https://${host}${req.originalUrl}`);
      }
      return next();
    });
  }

  // Dynamic robots.txt with explicit search vs. model-training crawler policies
  rootApp.get('/robots.txt', (req, res) => {
    const origin = getCanonicalOrigin(req);
    const body = [
      '# SoSapient CRM (https://sosapient.in) Crawler Access Policy',
      '# Search & AI retrieval crawlers are allowed on public CRM pages, regional pages, and guides.',
      '# Authenticated CRM workspace, login, API, and thank-you routes are disallowed.',
      '',
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /app/',
      'Disallow: /login',
      'Disallow: /thank-you',
      '',
      'User-agent: Googlebot',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /app/',
      'Disallow: /login',
      'Disallow: /thank-you',
      '',
      'User-agent: Bingbot',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /app/',
      'Disallow: /login',
      'Disallow: /thank-you',
      '',
      'User-agent: OAI-SearchBot',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /app/',
      'Disallow: /login',
      'Disallow: /thank-you',
      '',
      'User-agent: ChatGPT-User',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /app/',
      'Disallow: /login',
      'Disallow: /thank-you',
      '',
      'User-agent: PerplexityBot',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /app/',
      'Disallow: /login',
      'Disallow: /thank-you',
      '',
      'User-agent: Claude-SearchBot',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /app/',
      'Disallow: /login',
      'Disallow: /thank-you',
      '',
      'User-agent: Claude-User',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /app/',
      'Disallow: /login',
      'Disallow: /thank-you',
      '',
      '# Model-training crawlers separated from search discovery',
      'User-agent: GPTBot',
      'Disallow: /',
      '',
      'User-agent: ClaudeBot',
      'Disallow: /',
      '',
      `Sitemap: ${origin}/sitemap.xml`,
      '',
    ].join('\n');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('text/plain; charset=utf-8').send(body);
  });

  // Dynamic XML Sitemap containing ONLY canonical public indexable URLs
  rootApp.get('/sitemap.xml', (req, res) => {
    const origin = getCanonicalOrigin(req);
    const lastmod = '2026-12-12';
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...PUBLIC_INDEXABLE_PATHS.map((routePath) => {
        const meta = PUBLIC_ROUTE_SEO[routePath];
        const loc = `${origin}${routePath === '/' ? '/' : routePath}`;
        return `  <url>\n    <loc>${escapeHtmlAttr(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${meta.sitemapChangefreq || 'monthly'}</changefreq>\n    <priority>${meta.sitemapPriority || '0.7'}</priority>\n  </url>`;
      }),
      '</urlset>',
      '',
    ].join('\n');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('application/xml; charset=utf-8').send(xml);
  });

  // Dynamic llms.txt supplementary AI discovery guide
  rootApp.get('/llms.txt', (req, res) => {
    const origin = getCanonicalOrigin(req);
    const body = [
      '# SoSapient CRM',
      '',
      '> SoSapient CRM is a sales CRM, lead management, deal pipeline, customer management, and role-based analytics platform developed by SoSapient for growing businesses in India and Madhya Pradesh (Indore, Ujjain, Bhopal, and Dewas).',
      '',
      '## Core Product Pages',
      '',
      `- [SoSapient CRM Overview](${origin}/): Main product page for Sales CRM Software, Lead Management Software, Sales Pipeline Management, Customer Management, and Role-Based Dashboards.`,
      `- [CRM Features & Technical Architecture](${origin}/features): Deep dive into 4-role RBAC, 0–100 rule-based lead scoring, 7-stage Kanban deal pipeline, merge-variable email templates, customizable dashboards, MongoDB security, and honest automation vs. planned AI roadmap.`,
      `- [Frequently Asked Questions](${origin}/faq): Direct AEO answers covering sales CRM concepts, lead tracking, deduplication, security, and India deployment.`,
      `- [Request a Demo & Contact Sales](${origin}/contact): Submit a demo or workspace setup inquiry.`,
      `- [Privacy Policy](${origin}/privacy): Transparent inventory of authentication cookies, browser storage, MongoDB records, and consent-based analytics.`,
      '',
      '## Regional CRM Solutions (India & Madhya Pradesh)',
      '',
      `- [CRM Software in India](${origin}/crm-software-india): Sales CRM workflows for Indian startups, SMEs, IT companies, agencies, and corporate teams.`,
      `- [CRM Software in Madhya Pradesh](${origin}/crm-software-madhya-pradesh): Multi-city MP sales team management across Indore, Bhopal, Ujjain, and Dewas.`,
      `- [Sales CRM Software in Indore](${origin}/crm-software-indore): Lead and deal tracking for Indore IT firms, software studios, digital agencies, and B2B businesses.`,
      `- [CRM Solutions in Ujjain](${origin}/crm-software-ujjain): Lead follow-ups and customer databases for Ujjain service, education, and regional trade teams.`,
      `- [CRM Software in Bhopal](${origin}/crm-software-bhopal): Role-based governance, audit logs, and enterprise service sales workflows for Bhopal organizations.`,
      `- [CRM Software in Dewas](${origin}/crm-software-dewas): Deduplicated B2B account management and industrial quotation pipelines for Dewas businesses.`,
      '',
      '## Educational CRM Guides',
      '',
      `- [CRM Resource Hub](${origin}/guides): Practical sales CRM and pipeline management guides.`,
      `- [What Is Sales CRM Software?](${origin}/guides/what-is-sales-crm-software): Definition, core modules, and CRM vs. spreadsheets comparison.`,
      `- [How to Manage Sales Leads Efficiently](${origin}/guides/how-to-manage-sales-leads-efficiently): Lead capture, ownership logs, 0–100 rule scoring, and email follow-ups.`,
      `- [Sales Pipeline Management Guide](${origin}/guides/sales-pipeline-management-guide): 7-stage Kanban pipeline management, probability defaults, and deal hygiene.`,
      `- [How to Choose CRM Software in India](${origin}/guides/how-to-choose-crm-software-in-india): 7-point buyer evaluation checklist for Indian businesses.`,
      '',
      '## Verified Live Capabilities vs. Planned Roadmap',
      '',
      '- Live Today: 4-role backend RBAC (Admin, Manager, Sales Executive, HR), automated 0–100 rule-based lead scoring, 7-stage drag-and-drop Kanban pipeline, deduplicated lead-to-deal customer conversion, email templates with per-lead history, customizable drag-and-drop dashboards, privacy-hardened Office TV display, and Node.js + Express + MongoDB REST API.',
      '- Planned Roadmap (Not Yet Released): Generative AI email drafting, ML win-probability forecasting, and predictive churn insights.',
      '',
      '## Excluded Private Routes',
      '',
      '- Employee sign-in, authenticated CRM workspace modules, confirmation pages, and internal APIs are intentionally excluded from public indexing.',
      '',
    ].join('\n');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('text/plain; charset=utf-8').send(body);
  });

  // Dynamic IndexNow verification file (only active when INDEXNOW_KEY is configured on server)
  rootApp.get('/:keyFile.txt', (req, res, next) => {
    const indexNowKey = getIndexNowKey();
    if (indexNowKey && req.params.keyFile === indexNowKey) {
      return res.type('text/plain; charset=utf-8').send(indexNowKey);
    }
    return next();
  });

  // Ensure API routes (except /api/v1/health) wait for MongoDB initialization to finish
  rootApp.use('/api/v1', async (req, res, next) => {
    if (req.path === '/health') {
      return next();
    }
    await dbReadyPromise;
    if (dbReadyError) {
      return res.status(503).json({
        success: false,
        error: 'MongoDB database is unavailable. Check MONGODB_URI configuration.',
      });
    }
    return next();
  });

  // Mount the MongoDB Express REST API (/api/v1/*) with iframe-safe preview headers
  const apiApp = createApp({ embeddedPreview: true, skipApiErrorHandler: true });
  rootApp.use(apiApp);

  if (!isProd) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'custom',
    });
    rootApp.use(vite.middlewares);

    // Custom HTML handler with per-route SEO/JSON-LD injection and true HTTP 404 for unknown routes
    rootApp.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      try {
        const origin = getCanonicalOrigin(req);
        const { statusCode, seo } = resolvePublicRouteSeo(req.path);
        const rawTemplate = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
        const seoHtml = injectSeoIntoHtml(rawTemplate, origin, req.path, seo);
        const transformed = await vite.transformIndexHtml(req.originalUrl, seoHtml);
        return res.status(statusCode).type('text/html; charset=utf-8').send(transformed);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        return next(err);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    rootApp.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    rootApp.use(express.static(distDir, { index: false }));

    const prodTemplate = fs.readFileSync(path.join(distDir, 'index.html'), 'utf-8');
    rootApp.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      const origin = getCanonicalOrigin(req);
      const { statusCode, seo } = resolvePublicRouteSeo(req.path);
      const seoHtml = injectSeoIntoHtml(prodTemplate, origin, req.path, seo);
      if (statusCode === 404 || !seo.indexable) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      }
      return res.status(statusCode).type('text/html; charset=utf-8').send(seoHtml);
    });
  }

  rootApp.use(globalErrorHandler);

  initSocketServer(httpServer);
  startEmailSequenceWorker();

  const server = httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`SoSapient CRM (MongoDB + Socket.IO) listening on http://0.0.0.0:${PORT}`);
  });

  const shutdown = async () => {
    stopEmailSequenceWorker();
    await closeSocketServer().catch(() => {});
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('[SoSapient CRM] Failed to start server:', err);
  process.exit(1);
});
