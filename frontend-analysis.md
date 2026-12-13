# Vantage CRM — Frontend Architecture & Complete Functional Audit

This document provides an exhaustive, codebase-verified audit of the **Vantage CRM** React + TypeScript frontend (`src/`). Every page, component, form, chart, permission, and API interaction listed below is derived directly from the actual frontend source code.

---

## 1. Frontend Architecture Summary

| Layer | Technology / Pattern | Details |
| --- | --- | --- |
| Framework | React 19 + TypeScript (Vite 8) | SPA mounted via `src/main.tsx` -> `src/App.tsx` |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) | Light + Dark theme toggled via `.dark` class on `<html>` persisted in `localStorage` (`vantage_theme`) |
| State & Auth | React Context (`src/context/AuthContext.tsx`) | Holds authenticated `AuthUser`, `assignableUsers`, `loading`, `theme`, `hasPermission()`, and auth actions (`login`, `logout`, `refreshProfile`). Access JWT stored strictly in JS memory (`src/api/client.ts`); refresh token managed by HttpOnly cookie (`vantage_refresh`). |
| Navigation | State-based view router (`activeView: NavKey`) | Managed in `src/App.tsx` + `src/components/layout/CrmLayout.tsx` with role-filtered sidebar items and dedicated full-screen TV mode (`tv`). |
| Drag & Drop | `@dnd-kit/core` + native HTML5 drag-and-drop | Kanban stage transitions in `PipelinePage.tsx` (`@dnd-kit/core`) and customizable dashboard cards/widgets in `DashboardPage.tsx`. |
| Charts & BI | Recharts (`recharts`) | AreaChart, BarChart (vertical & horizontal), LineChart, PieChart / Donut with theme-aware tooltips and responsive containers. |
| Icons & Notifications | `lucide-react` + `sonner` | Consistent outline iconography and toast notifications (`<Toaster position="top-right" richColors />`). |
| API Transport | Native `fetch` wrapper (`src/api/client.ts`) | Configurable `VITE_API_BASE_URL` (default `/api/v1`), automatic `Authorization: Bearer <token>`, `X-Requested-With: VantageCRM` CSRF header, `credentials: 'include'`, automatic single-flight 401 refresh retry, and CSV download helper. |

---

## 2. Folder & File Structure (`src/`)

```text
src/
├── main.tsx                                   # React root mount
├── App.tsx                                    # Auth gate, view router, TV display mode, quick-add signals
├── index.css                                  # Tailwind v4 entry, font imports, print utilities
├── api/
│   └── client.ts                              # HTTP client, in-memory JWT, 401 refresh rotation, CSV download
├── context/
│   └── AuthContext.tsx                        # Auth state, RBAC permission helper, theme persistence
├── types/
│   └── crm.ts                                 # TypeScript interfaces for all CRM entities
├── components/
│   ├── layout/
│   │   └── CrmLayout.tsx                      # Sticky sidebar, top bar, global search, quick-add, notifications, password modal
│   ├── ui/
│   │   └── Primitives.tsx                     # Avatar, StatusLabel, Modal, Drawer, EmptyState, SkeletonRows, formatters
│   ├── leads/
│   │   └── EmailComposerModal.tsx             # Outbound/Inbound email composer, merge variables, template save, live preview
│   ├── dashboard/
│   │   └── DashboardCustomizeModal.tsx        # Metric card & widget visibility/reset modal + layout helpers
│   └── admin/
│       └── LeadScoringSettings.tsx            # Automated lead scoring rule builder, thresholds & recalculation UI
└── pages/
    ├── LoginPage.tsx                          # Sign-in, invite/pending registration, forgot password, role quick-fill
    ├── DashboardPage.tsx                      # Role-scoped dashboards (Company/Team/Personal/HR) + DnD customization
    ├── LeadsPage.tsx                          # Leads CRUD, scoring tiers, CSV import/export, detail drawer, conversion, emails
    ├── EmailTemplatesPage.tsx                 # Reusable email templates library & cross-lead email history log
    ├── DealsPage.tsx                          # Deals CRUD, filters, CSV export, detail drawer, stage history
    ├── PipelinePage.tsx                       # 7-stage Drag-and-Drop Kanban board
    ├── EmployeesPage.tsx                      # HR & Admin employee directory CRUD, onboarding stages, detail drawer
    ├── ActivitiesPage.tsx                     # Follow-ups & activities in List and Schedule views
    ├── AnalyticsPage.tsx                      # BI charts, formula-verified KPIs, CSV exports, print report
    ├── TargetsPage.tsx                        # Company, Team & Individual sales quotas with live Won deal attainment
    ├── NotificationsPage.tsx                  # Personal notifications inbox with read/mark-all-read
    ├── AdminPages.tsx                         # User Management, Roles & Permissions, Audit Logs, CRM Settings
    └── TvDisplayPage.tsx                      # Read-only PII-free office TV sales overview with auto-refresh
```

---

## 3. Navigation & View Inventory

Navigation is governed by `NavKey` in `src/components/layout/CrmLayout.tsx` and rendered inside `src/App.tsx`:

| Section | View Key (`NavKey`) | Label | Required Permission(s) | Page Component |
| --- | --- | --- | --- | --- |
| Public (Unauthenticated) | *(Auth Gate)* | Sign In / Request Access / Reset | None | `LoginPage` |
| Workspace | `dashboard` | Dashboard | Any authenticated role (`dashboard:*`) | `DashboardPage` |
| Workspace | `leads` | Leads | `leads:read` | `LeadsPage` |
| Workspace | `emails` | Email Templates | `leads:read` | `EmailTemplatesPage` |
| Workspace | `deals` | Deals | `deals:read` | `DealsPage` |
| Workspace | `pipeline` | Sales Pipeline | `deals:read` | `PipelinePage` |
| Workspace | `employees` | Employees | `employees:read` | `EmployeesPage` |
| Workspace | `activities` | Activities & Follow-ups | `activities:read` | `ActivitiesPage` |
| Business Intelligence | `analytics` | Analytics & Reports | `analytics:*` | `AnalyticsPage` |
| Business Intelligence | `targets` | Sales Targets | `targets:read` | `TargetsPage` |
| Business Intelligence | `notifications` | Notifications | `notifications:read` | `NotificationsPage` |
| Administration | `users` | User Management | `users:manage` | `UsersAdminPage` |
| Administration | `roles` | Roles & Permissions | `roles:manage` | `RolesPermissionsPage` |
| Administration | `audit` | Audit Logs | `audit:read` | `AuditLogsPage` |
| Administration | `settings` | CRM Settings | `settings:manage` | `CrmSettingsPage` |
| Dedicated Fullscreen | `tv` | TV Sales Display | `dashboard:tv` | `TvDisplayPage` |

---

## 4. Complete Page-by-Page Breakdown

### 4.1 `LoginPage.tsx`
- **Modes:** `login`, `register` (Admin-controlled invite token or pending Sales Executive access request), `forgot` (neutral password-reset request).
- **Demo Role Switchers:** Quick-fill buttons for seeded Admin (`admin@vantagecrm.io`), Manager (`marcus.vance@vantagecrm.io`), Sales Executive (`elena.rostova@vantagecrm.io`), and HR (`hannah.brooks@vantagecrm.io`) credentials.
- **API Calls:** `POST /auth/login`, `POST /auth/register`, `POST /auth/forgot-password`.

### 4.2 `DashboardPage.tsx`
- **Role-Based Scopes:** Admin (`company`, `team`, `personal`, `hr`), Manager (`team`, `personal`), Sales Executive (`personal`), HR (`hr` only — commercial data never exposed).
- **Date Range Filter:** `all`, `30d`, `90d`, `1y`.
- **Customizable Drag-and-Drop Layout:**
  - Drag to reorder KPI metric cards (8 Sales KPIs or 4 HR KPIs) and dashboard widgets (7 Sales widgets or 3 HR widgets).
  - Toggle widget column span (`5`, `6`, `7`, `12` columns in 12-col grid), move left/right via keyboard buttons, show/hide via `DashboardCustomizeModal`, or reset to defaults.
  - Persisted per user + scope via `GET/PUT/DELETE /dashboard/layout`.
- **Charts & Widgets:**
  - Sales: 6-Month Revenue & Pipeline AreaChart, Leads by Status BarChart, Lead Source Distribution Donut PieChart, Deals Pipeline Value by Stage BarChart, Sales Executive Performance Table, Recent Leads Table, Upcoming & Overdue Follow-ups list.
  - HR: Department Distribution BarChart, Employment Status Breakdown Donut PieChart, Recent Joiners & Onboarding Table.

### 4.3 `LeadsPage.tsx`
- **Features:**
  - Segmented status filter bar with live scoped counts (`All`, `New`, `Contacted`, `Qualified`, `Proposal Sent`, `Negotiation`, `Converted`, `Lost`).
  - Filters: search query, source, priority, score tier (`Hot`/`Warm`/`Cold`), assigned owner, sort column (`lead_score`, `created_at`, `estimated_budget`, `company_name`), pagination.
  - Bulk selection & bulk soft-delete (`POST /leads/bulk-delete`).
  - CSV Import modal (`POST /leads/import`) and CSV Export (`GET /leads/export`).
  - Lead Create / Edit Modal with duplicate check (`409` handling).
  - Lead Profile Drawer (`GET /leads/:id`) with tabs:
    - **Overview & Score Breakdown:** Live score gauge (`0–100`), Hot/Warm/Cold badge, matched rule breakdown, manual `Recalculate` (`POST /leads/:id/rescore`), quick reassignment dropdown + reason, inline status/priority update, linked customer badge, related deals.
    - **Email History:** Chronological outbound & inbound emails, compose outbound email, log inbound reply (`EmailComposerModal`).
    - **Notes:** Add and list internal notes (`POST /leads/:id/notes`).
    - **Assignment History:** Full audit trail of ownership changes (`LeadAssignmentHistory`).
    - **Activities:** Linked follow-ups/calls/emails.
  - **Convert to Deal Modal (`POST /leads/:id/convert`):** Atomic conversion that reuses existing `Customer` by normalized company + email to guarantee zero duplicate customer records.

### 4.4 `EmailTemplatesPage.tsx`
- **Tabs:**
  - **Template Library:** Search/filter by category (`Introduction`, `Follow-up`, `Proposal`, `Meeting Request`, `Re-engagement`, `Onboarding`), create/edit/delete reusable templates with dynamic merge variable buttons (`{{first_name}}`, `{{last_name}}`, `{{company_name}}`, `{{interested_service}}`, `{{estimated_budget}}`, `{{sender_name}}`, `{{sender_title}}`), one-click "Use in Composer".
  - **Email History Log:** Scoped log of all outbound/inbound emails across accessible leads with direction filter, search, and expandable message body view.

### 4.5 `DealsPage.tsx`
- **Features:**
  - Search, stage filter, status filter (`Open`, `Won`, `Lost`), owner filter, CSV export (`GET /deals/export`), pagination.
  - Create / Edit Deal Modal with stage, deal value, probability, health status (`On Track`, `Need Attention`, `At Risk`), priority, expected closing date, and owner assignment.
  - Deal Detail Drawer (`GET /deals/:id`) with stage transition controls (`PATCH /deals/:id/stage`), stage transition history (`DealStageHistory`), and linked activities.

### 4.6 `PipelinePage.tsx`
- **Features:**
  - 7-column Kanban board (`Qualification`, `Needs Analysis`, `Proposal`, `Negotiation`, `Contract Sent`, `Closed Won`, `Closed Lost`) built with `@dnd-kit/core`.
  - Dragging a deal card to another column optimistically updates UI and calls `PATCH /deals/:id/stage`, auto-updating `deal_status`, `probability`, `closed_at`, stage history, and Closed Won notifications.
  - Displays per-stage deal count and aggregate pipeline dollar value.

### 4.7 `EmployeesPage.tsx`
- **Features:** Admin & HR only (`employees:read`). Search, department filter, employment status filter (`Active`, `Onboarding`, `On Leave`, `Inactive`).
- **CRUD:** Create employee modal, edit employee modal, delete employee (`employees:delete`), and Employee Detail Drawer showing reporting manager, onboarding stage, emergency contact, and address.

### 4.8 `ActivitiesPage.tsx`
- **Features:** List view and Schedule (date-grouped agenda grid) view.
- **Filters:** Status (`All`, `Scheduled`, `Overdue`, `Completed`), Activity Type (`Phone Call`, `Email`, `WhatsApp`, `Meeting`, `Demo`, `Follow-up`, `Customer Visit`, `Internal Note`, `Task`).
- **Actions:** Schedule Activity modal, toggle completion checkbox (`PATCH /activities/:id`), delete activity (`DELETE /activities/:id`).

### 4.9 `AnalyticsPage.tsx`
- **Modes:** HR Workforce Analytics (Headcount by Department BarChart, Employment Type Donut) vs. Sales BI (5 formula-verified KPIs, Monthly Revenue vs Pipeline LineChart, Deal Win/Loss Donut, Lead Source Performance Table, Pipeline Stage Summary Table).
- **Exports:** Leads CSV, Deals CSV, Browser Print Report.

### 4.10 `TargetsPage.tsx`
- **Features:** Card grid of `Company`, `Team`, and `Individual` sales quotas (`Monthly`, `Quarterly`, `Yearly`).
- **Live Computations:** Achieved revenue, remaining amount, and attainment % computed live on the backend from eligible Closed Won deals within `[start_date, end_date]`.
- **Actions:** Configure Target Modal (`targets:manage`), Delete Target.

### 4.11 `NotificationsPage.tsx`
- **Features:** Personal notification feed (lead assignments, reassignments, Closed Won milestones, scheduled follow-ups), unread counter, mark individual read (`PATCH /notifications/:id/read`), mark all read (`POST /notifications/read-all`).

### 4.12 `AdminPages.tsx`
Contains four Admin-only pages:
1. **`UsersAdminPage`:** Internal user accounts table (role change, status activate/deactivate, approve pending users), Create Internal User modal, Admin Invitations generator (`VNT-...` tokens), and Recent Login History audit table.
2. **`RolesPermissionsPage`:** Interactive matrix of all 37 granular permissions across `Admin`, `Manager`, `Sales Executive`, and `HR` with Admin self-lockout guardrails.
3. **`AuditLogsPage`:** Filterable security audit trail by module and keyword search showing actor, role, action, record ID, previous/new JSON values, IP address, and timestamp.
4. **`CrmSettingsPage`:** Two tabs:
   - **General & TV Display Settings:** Company name, default currency, fiscal year start, TV display title & refresh interval, invite-only signup toggle, duplicate lead detection toggle.
   - **Automated Lead Scoring Engine (`LeadScoringSettings.tsx`):** KPI strip (active rules, Hot/Warm counts, average score), Hot/Warm thresholds, engine toggle, auto-sync priority toggle, manual recalculate all leads, and full CRUD for scoring rules (`Intent`, `Firmographic`, `Engagement`, `Behavioral`, `Negative`).

### 4.13 `TvDisplayPage.tsx`
- **Features:** Fullscreen dark-mode 16:9 / 4K executive office monitor display.
- **Privacy Hardening:** Consumes `GET /dashboard/tv-overview` which strictly excludes customer emails, phone numbers, and employee PII (leaderboard renders first name + last initial only).
- **Auto-Refresh:** Live clock + countdown timer refreshing every `refreshSeconds` (default 30s) + Fullscreen toggle.

---

## 5. Role-Based Access Control (RBAC) Summary

| Role | Dashboard Scopes | Leads & Deals Scope | Employees | Email Templates & Logs | Admin Modules | TV Mode |
| --- | --- | --- | --- | --- | --- | --- |
| **Admin** | Company, Team, Personal, HR | All company records | Full CRUD | All shared/own templates & all logs | Full access (Users, Roles, Audit, Settings, Scoring) | Yes |
| **Manager** | Team, Personal | Own + direct reports (`manager_id`) | No | Shared/own templates & team logs | No | Yes |
| **Sales Executive** | Personal | Own assigned / created records only | No | Shared/own templates & own logs | No | No |
| **HR** | HR only | **Strictly denied (403)** | Full CRUD | **Strictly denied (403)** | No | No |

---

## 6. Forms & Validation Rules Inventory

| Form / Modal | Required Fields | Key Validation Constraints |
| --- | --- | --- |
| Login | `email`, `password` | Valid email, non-empty password |
| Register / Request Access | `firstName`, `lastName`, `email`, `password` | Password 8–100 chars; optional `inviteToken` validated against email & expiry |
| Change Password | `currentPassword`, `newPassword` | New password 8–100 chars; revokes active refresh tokens on success |
| Lead Create / Edit | `first_name`, `last_name`, `company_name`, `email` | Valid email, `estimated_budget >= 0`, enum status/priority, duplicate check (`email` + `company_name`) |
| Lead Bulk Import | `leads[]` | 1–200 items, per-row Zod validation, duplicate skip counter |
| Lead Convert to Deal | `deal_title` (optional default), `deal_value` | Prevents double conversion (`409`), deduplicates `Customer` |
| Deal Create / Edit | `deal_title`, `company_name`, `contact_person`, `deal_value` | `deal_value >= 0`, `probability` 0–100, valid 7-stage enum |
| Email Template | `name`, `category`, `subject`, `body` | Valid 6-category enum, subject 2–240 chars, body 5–8000 chars |
| Email Composer Send/Log | `lead_id`, `subject`, `body` | Valid email if overriding recipient, `Outbound` or `Inbound`, optional save-as-template |
| Employee Create / Edit | `first_name`, `last_name`, `email`, `department`, `designation`, `joining_date` | Unique email (`409`), valid employment type & status enums |
| Activity Create | `activity_type`, `title`, `due_date` | Valid 9-type enum, priority & status enums |
| Sales Target | `title`, `scope`, `period`, `period_label`, `start_date`, `end_date`, `target_amount` | `target_amount > 0`, scope-appropriate owner/manager |
| Admin User Create | `first_name`, `last_name`, `email`, `password`, `role` | Unique email, password >= 8 chars, 4-role enum |
| Admin Invitation | `email`, `role` | Generates 7-day `VNT-*` token |
| Scoring Rule | `name`, `category`, `field`, `operator`, `points` | Points `-100..100`, target `value` required unless operator is `is_empty`/`is_not_empty` |
| Scoring Config | `enabled`, `hotThreshold`, `warmThreshold`, `autoSyncPriority` | `hotThreshold > warmThreshold` |
| Dashboard Layout | `scope`, `kpiOrder`, `hiddenKpis`, `widgetOrder`, `hiddenWidgets`, `widgetSpans` | Whitelisted KPI/Widget IDs per scope (`sales` or `hr`), spans `5`/`6`/`7`/`12` |

---

## 7. Frontend API Client Contract (`src/api/client.ts`)

- Base URL: `import.meta.env.VITE_API_BASE_URL || '/api/v1'`
- Every request attaches:
  - `X-Requested-With: VantageCRM`
  - `Authorization: Bearer <inMemoryAccessToken>` (when authenticated)
  - `credentials: 'include'` (for HttpOnly `vantage_refresh` cookie)
- Response Unwrapping:
  - Seamlessly supports both the standardized MongoDB backend envelope `{ success: true, message, data, pagination }` and direct JSON payloads, ensuring zero breakage across deployment targets.
- File Downloads:
  - `downloadCsv(path, filename)` streams `text/csv` responses with formula-injection neutralization on the backend.
