# AEO, GEO & LLM Search Optimization Guide — SoSapient CRM

**Website:** `https://sosapient.in`  
**Organization Entity:** `SoSapient`  
**Product Entity:** `SoSapient CRM` (`SoSapient Sales CRM`)  
**Target Markets:** India — with regional focus on Madhya Pradesh, Indore, Ujjain, Bhopal, and Dewas.

---

## 1. Answer Engine Optimization (AEO) Implementation

AEO structures public pages so Google AI Overviews, Bing Copilot, Perplexity, and voice/answer engines can extract concise, self-contained, factually accurate answers directly beneath question-based headings.

### Implemented AEO Patterns
- **Direct-Answer Lead Paragraphs:** Every primary page (`/`), regional page (`/crm-software-*`), and guide (`/guides/*`) opens with a self-contained 2–3 sentence summary defining **SoSapient CRM** and directly answering the page's core query.
- **Question-Based H2/H3 Architecture:**
  - `/` includes explicit AEO headings: *"What Is Sales CRM Software?"*, *"Why Do Growing Businesses Need CRM Software?"*, *"How Does Role-Based Access Control Protect Company CRM Data?"*, *"Who Can Use SoSapient CRM?"*, and *"Frequently Asked Questions About SoSapient CRM"*.
  - `/features` answers concrete how-it-works questions for automated lead scoring, customizable dashboards/TV mode, email templates/deduplication, and MongoDB security.
  - `/faq` publishes 12 direct Q&As covering both general CRM concepts and SoSapient CRM technical behavior.
- **Structured Comparison Tables:**
  - Role isolation comparison table on `/` (Admin vs. Manager vs. Sales Executive vs. HR).
  - Sales CRM Software vs. Traditional Spreadsheets comparison table on `/guides/what-is-sales-crm-software`.
- **1:1 Visible-to-Schema `FAQPage` Alignment:** Every `FAQPage` JSON-LD block injected by `server.ts` and `src/utils/seo.ts` pulls from the exact same `src/data/crmContentData.ts` array rendered visibly on the page.

---

## 2. Generative Engine Optimization (GEO) Implementation

GEO strengthens unambiguous entity connections so generative AI models accurately describe who **SoSapient** is, what **SoSapient CRM** does, and which markets it serves—without hallucinating unsupported claims.

### Entity Relationship Graph (`@graph` JSON-LD)
```text
SoSapient (Organization, @id: /#organization, areaServed: India / Madhya Pradesh / Indore / Ujjain / Bhopal / Dewas)
  ├── publishes ──► SoSapient CRM (WebSite, @id: /#website)
  ├── develops  ──► SoSapient CRM (SoftwareApplication, @id: /#software, BusinessApplication)
  ├── offers    ──► SoSapient CRM (Product, @id: /#product, Customer Relationship Management Software)
  └── authors   ──► CRM Guides (Article, @id: /guides/*#article)
```

### Factual Integrity & Anti-Hallucination Controls
- **Zero Fake AI Claims:** `/features#automation-roadmap`, `/faq`, and `/llms.txt` explicitly separate **live deterministic 0–100 rule-based lead scoring** from **planned future AI roadmap features** (AI email drafting, ML forecasting — labeled *Not Yet Released*).
- **Zero Fake Trust Signals:** No invented pricing tiers, aggregate ratings, client counts, fake street addresses, or synthetic customer testimonials appear anywhere in HTML or JSON-LD.
- **Unique Regional Value:** All 6 regional pages (`/crm-software-india`, `/crm-software-madhya-pradesh`, `/crm-software-indore`, `/crm-software-ujjain`, `/crm-software-bhopal`, `/crm-software-dewas`) contain distinct sector-specific workflows (e.g., Indore IT/agencies, Dewas industrial B2B suppliers, Bhopal consulting/enterprise governance, Ujjain education/service businesses) rather than city-name search-and-replace templates.

---

## 3. LLM Search & Crawler Interoperability

| Asset | Route | Purpose & Policy |
|---|---|---|
| **`robots.txt`** | `/robots.txt` | Explicitly allows `Googlebot`, `Bingbot`, `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Claude-SearchBot`, and `Claude-User` on public pages while disallowing `/api/`, `/app/`, `/login`, and `/thank-you`. Separately disallows `GPTBot` and `ClaudeBot` model-training crawlers. |
| **`sitemap.xml`** | `/sitemap.xml` | Lists all 16 canonical public indexable pages (5 core + 6 regional + 5 guides) with clean `<loc>`, `<lastmod>`, `<changefreq>`, and `<priority>`. |
| **`llms.txt`** | `/llms.txt` | Supplementary machine-readable summary organizing SoSapient CRM's core pages, regional pages, guides, live capabilities vs. planned roadmap, and private exclusions. Note: `llms.txt` complements—never replaces—standard HTML, sitemaps, and internal links. |
| **IndexNow** | `/:keyFile.txt` + `indexnow.service.js` | Server-side instant indexing hook for Bing & Copilot once `INDEXNOW_KEY` is configured on the production server. |
| **AI Referral Tracking** | `src/utils/analytics.ts` | Consent-gated GA4 helper detects and tags incoming referrals from `chatgpt.com`, `chat.openai.com`, `perplexity.ai`, `gemini.google.com`, `copilot.microsoft.com`, and `claude.ai`. |

---

## 4. Post-Launch AI Search Visibility Verification Protocol

External AI search citation cannot be tested on localhost; run the following monthly audit once `https://sosapient.in` is live and indexed:
1. Query **Google AI Overviews / Gemini**, **ChatGPT Search**, **Perplexity**, and **Microsoft Copilot** with:
   - `"What is SoSapient CRM?"`
   - `"Best sales CRM software in Indore and Madhya Pradesh"`
   - `"Lead management software with role-based access in India"`
   - `"How does SoSapient CRM handle lead scoring and pipelines?"`
2. Record whether `sosapient.in` is cited, whether described features match live capabilities accurately, and monitor monthly AI referral sessions in GA4.
