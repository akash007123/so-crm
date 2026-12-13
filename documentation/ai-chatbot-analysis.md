# SoSapient CRM — Production AI CRM Assistant: Codebase Analysis & Architecture Audit

## 1. Executive Summary
This document captures the pre-implementation engineering discovery of the **SoSapient CRM** web application prior to adding the real-time, role-aware **AI CRM Assistant** backed by LLM tool calling, Hybrid RAG + Vector Search, and Live MongoDB Integration.

---

## 2. Project Structure & Runtime Separation
- **Active Frontend (`/src/`)**: React 19 + TypeScript + Vite 8 + Tailwind CSS 4 SPA.
  - API client: `/src/api/client.ts` (`API_BASE = '/api/v1'`, in-memory JWT access token via `getAccessToken()`, `X-Requested-With: VantageCRM`, `credentials: 'include'`, automatic refresh flow).
  - Authenticated CRM Shell: `/src/components/layout/CrmLayout.tsx` (wraps all `/app/*` views with navigation, global search, quick-add triggers, and role-aware permissions via `hasPermission`).
  - Admin Configuration: `/src/pages/AdminPages.tsx` (`CrmSettingsPage` gated by `settings:manage`).
- **Active Backend (`/backend/src/`)**: Node.js + Express + ES Modules + MongoDB/Mongoose, mounted on port 3000 by root `/server.ts`.
  - Routes mounted under `/api/v1` via `/backend/src/routes/index.js`: `/public`, `/auth`, `/leads`, `/deals`, `/emails`, `/dashboard`, `/admin`, `/ai`, and `/` (`workspaceRouter`).
  - Existing analytics reuse: `/backend/src/services/dashboard.service.js` exposes `buildSalesDashboardData(user, scope, range)` and `buildHrDashboardData()`.
- **Strict Separation Rule**:
  - All LLM SDK usage (`@google/genai` and OpenAI HTTP adapter), embeddings, vector retrieval, prompt assembly, and MongoDB queries execute strictly inside `/backend/src/`.
  - API keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`) reside strictly in server-side `process.env` and are never exposed to the browser or rendered in UI input fields.

---

## 3. Authentication & Role-Based Access Control (RBAC)
Implemented in `/backend/src/middleware/auth.middleware.js` and `/backend/src/constants/rbac.js`:
- **`Admin`**: Full visibility across all leads, deals, customers, activities, emails, sales targets, employees, analytics, plus AI administration (`settings:manage`: AI config, knowledge sources, reindexing, usage metrics).
- **`Manager`**: Own records plus direct-report team records (`assigned_to` or `created_by` in `[user.id, ...teamIds]`, or `assigned_manager === user.id`). Can view team performance and team targets.
- **`Sales Executive`**: Own assigned or created leads, deals, activities, emails, and individual targets only. Cannot view other executives' records or company-wide financials.
- **`HR`**: Employee directory and HR dashboard ONLY. **Strictly blocked** from leads, customers, deals, sales revenue, sales targets, email logs, and commercial RAG knowledge chunks.

---

## 4. Existing MongoDB Schema Inventory (21 Pre-Existing Models + 5 AI Models = 26)
- **Identity & Access**: `User`, `Invitation`, `RefreshToken`, `LoginHistory`, `RolePermission`.
- **HR & Team**: `Employee`.
- **Commercial Core**: `Customer`, `Lead`, `LeadAssignmentHistory`, `Deal`, `DealStageHistory`, `Activity`, `SalesTarget`, `EmailTemplate`, `EmailLog`.
- **Operations & Config**: `Notification`, `AuditLog`, `CrmSetting`, `LeadScoringRule`, `UserDashboardLayout`, `Inquiry`.
- **AI Assistant Layer**: `AIKnowledgeDocument`, `AIKnowledgeChunk`, `AIConversation`, `AIMessage`, `AIUsageLog`.
