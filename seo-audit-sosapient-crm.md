# Pre-Implementation SEO, AEO, GEO & LLM Audit — SoSapient CRM

- **Target Domain:** `https://sosapient.in`
- **Product:** SoSapient CRM
- **Target Market:** India — with regional focus on Madhya Pradesh (Indore, Ujjain, Bhopal, Dewas)
- **Audit Date:** December 12, 2026
- **Stack Audited:** React 19 + TypeScript + Vite 8 + Tailwind CSS 4 + Express 4 + MongoDB (Mongoose 9)

---

## 1. Existing Architecture & Technical Baseline

| Component | Current State | Assessment |
|---|---|---|
| **Routing Architecture** | Native History API in `src/App.tsx` backed by Express custom HTML handler in `server.ts` (`appType: 'custom'`). | Strong foundation — allows true `HTTP/1.1 404` responses and server-side `<head>` metadata + JSON-LD injection per route. |
| **Public Pages** | `/`, `/features`, `/faq`, `/contact`, `/privacy`, `/thank-you`, `/login`. | Good baseline separation between public discovery pages and authenticated `/app/*` workspace. |
| **Private Workspace** | `/app/*` (15 authenticated modules: dashboard, leads, emails, deals, pipeline, employees, activities, analytics, targets, notifications, users, roles, audit, settings, tv) with `React.lazy` code splitting and `noindex,nofollow`. | Properly isolated from search indexing and protected by backend JWT + RBAC. |
| **Brand & Entity Identity** | All public titles, copy, JSON-LD, `robots.txt`, `sitemap.xml`, `llms.txt`, `favicon.svg`, and `og-image.svg` currently reference **"Vantage CRM"** instead of **SoSapient / SoSapient CRM (`https://sosapient.in`)**. | **Critical gap** — search engines and AI systems cannot associate this platform with `SoSapient` or `SoSapient CRM`. |
| **Canonical Domain** | `server.ts` falls back to request host unless `SITE_URL` is configured. No default `https://sosapient.in` entity identity in structured data or static fallback assets. | **High priority** — static `robots.txt`, `sitemap.xml`, `llms.txt`, and structured data must consistently align with `https://sosapient.in` (while respecting `SITE_URL` override). |
| **Metadata Duplication** | Route SEO metadata is duplicated between `server.ts` and `src/utils/seo.ts`. | **Medium priority** — consolidate into a single shared config module (`src/seo/sosapientSeoConfig.ts`) imported by both server and client. |
| **Primary Product Page (`/`)** | Brief overview targeting generic "Internal Sales CRM" keywords. Missing structured commercial coverage for Sales CRM Software, Lead Management Software, Sales Pipeline Management, Customer Management, Sales Team Management, Indian business context, and AEO definitions. | **Critical gap** for commercial and informational search visibility in India. |
| **Structured Data (`@graph`)** | Includes `Organization`, `WebSite`, `SoftwareApplication`, `WebPage`, `BreadcrumbList`. Missing `Product` schema, `areaServed` (India / Madhya Pradesh), `FAQPage` schema on `/faq`, and `Article` schema on educational guides. | **High priority** — enrich `@graph` cleanly without fabricating prices, ratings, or fake addresses. |
| **Local SEO Coverage** | Zero regional landing pages or Madhya Pradesh / Indore / Ujjain / Bhopal / Dewas commercial context. | **High priority** — add 6 unique, substantive regional landing pages (`/crm-software-india`, `/crm-software-madhya-pradesh`, `/crm-software-indore`, `/crm-software-ujjain`, `/crm-software-bhopal`, `/crm-software-dewas`) without thin city-name duplication or fake office addresses. |
| **Educational & Long-Tail Content** | Zero blog/resource hub or long-tail guides answering buyer and operational queries ("How to manage sales leads efficiently", "What is sales CRM software", "Sales pipeline management guide", "How to choose CRM software in India"). | **High priority** — add a crawlable `/guides` hub + 4 flagship in-depth guides + complete 15-article editorial roadmap. |
| **AI Feature Accuracy** | Current codebase implements deterministic 0–100 rule-based automated lead scoring (Intent, Firmographic, Engagement, Behavioral, Negative rules), NOT generative AI/ML scoring. | **Compliance rule** — never claim unimplemented AI features; transparently document rule-based automation today and clearly label future AI capabilities as planned roadmap items. |
| **Crawlability & Discovery Files** | `/robots.txt`, `/sitemap.xml`, `/llms.txt`, and `/:keyFile.txt` (IndexNow) exist and return valid HTTP 200 responses, but need brand alignment and updated URL lists for local pages and guides. | **High priority** — synchronize dynamic routes, static fallbacks, and IndexNow allowlist with all new canonical public routes. |
| **Performance & Core Web Vitals** | Authenticated workspace modules (`Recharts`, `@dnd-kit`) are lazy-loaded via `React.lazy`. Public pages use lightweight Tailwind + Lucide icons with zero heavy JS dependencies, `preconnect` for Google Fonts, and immutable production `/assets` caching. | **Good** — keep public pages lean and lazy-load new regional/guide views if appropriate so initial bundle stays fast. |
| **Mobile & Accessibility** | Skip-to-content link, `aria-current="page"`, Escape-closable mobile menu, `:focus-visible` styles, semantic headings, and `htmlFor`/`id` form labels are present. | **Good** — preserve and extend to all newly added pages and navigation menus. |

---

## 2. Detailed Issue Classification

| # | Area | Severity | Current Issue | Planned Fix |
|---|---|---|---|---|
| 1 | Brand & Entity SEO | 🔴 Critical | Public site uses "Vantage CRM" instead of **SoSapient CRM** (`SoSapient`, `https://sosapient.in`). | Align all public pages, metadata, JSON-LD `@graph`, `robots.txt`, `sitemap.xml`, `llms.txt`, `favicon.svg`, and `og-image.svg` to **SoSapient CRM** by **SoSapient**. |
| 2 | Primary Keyword Targeting | 🔴 Critical | Homepage does not target core commercial keywords (`Sales CRM Software`, `Lead Management Software`, `Sales Pipeline Management Software`, `CRM Software India`, `SoSapient CRM`). | Rewrite `/` with the target SEO title, meta description, H1, and 15 structured sections grounded strictly in verified product capabilities. |
| 3 | Local SEO (India & MP) | 🟠 High | No regional pages for India, Madhya Pradesh, Indore, Ujjain, Bhopal, or Dewas. | Build 6 distinct, high-value regional landing pages with unique local business contexts, use cases, regional FAQs, and internal links—zero fake addresses. |
| 4 | Long-Tail & Educational Hub | 🟠 High | No informational hub or long-tail guides to capture top/mid-funnel CRM queries and AI search citations. | Launch `/guides` hub + 4 in-depth educational guides with `Article` + `FAQPage` structured data and natural links to product pages. |
| 5 | Metadata Single Source of Truth | 🟡 Medium | SEO titles/descriptions duplicated across `server.ts` and `src/utils/seo.ts`. | Centralize all public route SEO config in `src/seo/sosapientSeoConfig.ts` imported by both server and client. |
| 6 | Structured Data Coverage | 🟡 Medium | Missing `Product` entity, `areaServed`, and `FAQPage` schema on `/faq`. | Add `Product` + `SoftwareApplication` linked via `@id` to `Organization` (`SoSapient`), plus `FAQPage` matching visible FAQs and `Article` on guides. |
| 7 | Internal Linking Depth | 🟡 Medium | Public navigation and footer only link to 4 core pages. | Add structured navigation and footer sections linking core CRM pages, regional India/MP pages, and CRM guides with natural anchor text. |
| 8 | Conversion CTAs | 🔵 Low | Homepage CTAs focus mainly on employee login rather than B2B buyer conversion (`Request a Demo`, `Contact Sales`). | Elevate `Request a Demo` and `Contact Sales` CTAs alongside `Workspace Sign In`, wired into existing consent-gated GA4 `generate_lead` tracking. |

---

## 3. Verified Product Capabilities Inventory (Source of Truth)

Only the following **implemented** capabilities are permitted in product claims:
1. **Lead Management:** Lead capture/import, status & stage tracking, lead assignment with immutable reassignment history, lead source tracking, search/filtering, and CSV export.
2. **Automated Rule-Based Lead Scoring:** 0–100 score calculated server-side across Intent, Firmographic, Engagement, Behavioral, and Negative rules with Hot, Warm, and Cold tiers. *(Deterministic rule engine — not ML/generative AI.)*
3. **Sales Pipeline & Deal Management:** 7-stage drag-and-drop Kanban pipeline, stage probability defaults, stage transition history, deal ownership, and revenue pipeline visibility.
4. **Customer & Contact Management:** Deduplicated normalized Customer records automatically matched during lead-to-deal conversion.
5. **Email Templates & Communication History:** Shared merge-variable templates (`{{first_name}}`, `{{company_name}}`, `{{estimated_budget}}`), per-lead inbound/outbound email logs, and optional SMTP delivery.
6. **Sales Dashboards & Analytics:** Customizable drag-and-drop dashboards persisted per user and scope (Company, Team, Personal, HR), KPI cards, conversion charts, lead source analytics, sales target/quota tracking, and PII-redacted Office TV Sales Display.
7. **Employee, Team & HR Management:** 4 backend-enforced roles (`Admin`, `Manager`, `Sales Executive`, `HR`), team reporting hierarchy, HR onboarding & employee directory isolated from commercial sales data, activity/follow-up tracking, and immutable audit logs.
8. **Security & Architecture:** Node.js + Express + MongoDB (Mongoose) backend, bcrypt hashing, in-memory JWT access tokens, rotating HttpOnly refresh cookies, Zod validation, NoSQL sanitization, rate limiting, and honeypot form protection.
