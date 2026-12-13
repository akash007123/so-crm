# Vantage CRM — Frontend-to-Backend REST API Mapping

All endpoints are versioned under `/api/v1` (configured on the frontend via `VITE_API_BASE_URL`, defaulting to `/api/v1` or `http://localhost:5000/api/v1` when running the standalone MongoDB backend).

### Standard Response Envelope (Standalone Express + MongoDB Backend)

```json
{
  "success": true,
  "message": "Success",
  "data": { ... },
  "pagination": {
    "total": 42,
    "page": 1,
    "limit": 12,
    "totalPages": 4
  }
}
```

Errors follow a consistent format:

```json
{
  "success": false,
  "error": "Human-readable error message",
  "details": []
}
```

---

## 1. System Health

| Frontend / Ops Action | Method | Endpoint | Auth / Permission | Mongoose Models |
| --- | --- | --- | --- | --- |
| Health & DB readiness check | `GET` | `/api/v1/health` | Public | MongoDB connection status |

---

## 2. Authentication & Session Management (`src/pages/LoginPage.tsx`, `src/context/AuthContext.tsx`, `src/components/layout/CrmLayout.tsx`)

| Frontend Page / Action | Method | Endpoint | Auth / Permission | Mongoose Models |
| --- | --- | --- | --- | --- |
| Sign in with email & password | `POST` | `/api/v1/auth/login` | Public (Rate-limited) | `User`, `RefreshToken`, `LoginHistory`, `RolePermission`, `AuditLog` |
| Invite registration or pending access request | `POST` | `/api/v1/auth/register` | Public (Rate-limited) | `User`, `Invitation`, `AuditLog` |
| Silent session restore / token rotation | `POST` | `/api/v1/auth/refresh` | HttpOnly cookie + `X-Requested-With` | `RefreshToken`, `User`, `RolePermission` |
| Sign out & revoke refresh token | `POST` | `/api/v1/auth/logout` | `X-Requested-With` | `RefreshToken` |
| Request password reset (neutral response) | `POST` | `/api/v1/auth/forgot-password` | Public (Rate-limited) | *(None — non-enumerating)* |
| Fetch active user profile + assignable roster | `GET` | `/api/v1/auth/me` | `requireAuth` | `User`, `RolePermission` |
| Change own password & revoke sessions | `POST` | `/api/v1/auth/change-password` | `requireAuth` | `User`, `RefreshToken`, `AuditLog` |

---

## 3. Leads Management, Scoring & Conversion (`src/pages/LeadsPage.tsx`, `src/components/layout/CrmLayout.tsx`)

| Frontend Page / Action | Method | Endpoint | Auth / Permission | Mongoose Models |
| --- | --- | --- | --- | --- |
| List paginated, filtered, sorted leads + status counts | `GET` | `/api/v1/leads` | `leads:read` (Role-scoped) | `Lead`, `User` |
| Export visible leads to sanitized CSV | `GET` | `/api/v1/leads/export` | `leads:export` (Role-scoped) | `Lead`, `User` |
| Bulk import leads from CSV JSON array | `POST` | `/api/v1/leads/import` | `leads:create` | `Lead`, `LeadAssignmentHistory`, `LeadScoringRule`, `AuditLog` |
| Create single lead (with duplicate guard & auto-score) | `POST` | `/api/v1/leads` | `leads:create` | `Lead`, `LeadAssignmentHistory`, `LeadScoringRule`, `Notification`, `AuditLog` |
| Bulk soft-delete selected leads | `POST` | `/api/v1/leads/bulk-delete` | `leads:delete` | `Lead`, `AuditLog` |
| View full lead profile drawer (score, history, emails, deals) | `GET` | `/api/v1/leads/:id` | `leads:read` + Ownership check | `Lead`, `LeadAssignmentHistory`, `Activity`, `Deal`, `Customer`, `EmailLog`, `CrmSetting` |
| Update lead fields or reassign owner | `PATCH` | `/api/v1/leads/:id` | `leads:update` (+ `leads:assign` on owner change) | `Lead`, `LeadAssignmentHistory`, `Notification`, `LeadScoringRule`, `AuditLog` |
| Recalculate single lead score on demand | `POST` | `/api/v1/leads/:id/rescore` | `leads:update` + Ownership check | `Lead`, `LeadScoringRule`, `EmailLog`, `Activity`, `CrmSetting` |
| Append internal note to lead | `POST` | `/api/v1/leads/:id/notes` | `leads:update` + Ownership check | `Lead` |
| Atomically convert lead to deal (deduplicated Customer) | `POST` | `/api/v1/leads/:id/convert` | `leads:convert` + Ownership check | `Lead`, `Customer`, `Deal`, `DealStageHistory`, `AuditLog` |
| Soft-delete single lead | `DELETE` | `/api/v1/leads/:id` | `leads:delete` + Ownership check | `Lead`, `AuditLog` |

---

## 4. Email Templates & Lead Email History (`src/pages/EmailTemplatesPage.tsx`, `src/components/leads/EmailComposerModal.tsx`)

| Frontend Page / Action | Method | Endpoint | Auth / Permission | Mongoose Models |
| --- | --- | --- | --- | --- |
| List shared & personal email templates | `GET` | `/api/v1/emails/templates` | `leads:read` | `EmailTemplate`, `User` |
| Create reusable email template | `POST` | `/api/v1/emails/templates` | `leads:read` | `EmailTemplate`, `AuditLog` |
| Update email template (author or Admin) | `PATCH` | `/api/v1/emails/templates/:id` | `leads:read` + Author/Admin check | `EmailTemplate`, `AuditLog` |
| Delete email template (author or Admin) | `DELETE` | `/api/v1/emails/templates/:id` | `leads:read` + Author/Admin check | `EmailTemplate`, `AuditLog` |
| List email history logs (all scoped or `?lead_id=`) | `GET` | `/api/v1/emails/logs` | `leads:read` + Role/Lead check | `EmailLog`, `Lead`, `User` |
| Send outbound email or log inbound reply (+ optional SMTP & auto-score) | `POST` | `/api/v1/emails/send` | `leads:update` + Lead ownership | `EmailLog`, `EmailTemplate`, `Lead`, `Activity`, `LeadScoringRule`, `AuditLog` |

---

## 5. Deals & Sales Pipeline Kanban (`src/pages/DealsPage.tsx`, `src/pages/PipelinePage.tsx`)

| Frontend Page / Action | Method | Endpoint | Auth / Permission | Mongoose Models |
| --- | --- | --- | --- | --- |
| List paginated deals + stage value summary | `GET` | `/api/v1/deals` | `deals:read` (Role-scoped) | `Deal`, `User` |
| Export visible deals to sanitized CSV | `GET` | `/api/v1/deals/export` | `deals:export` (Role-scoped) | `Deal`, `User` |
| Create new deal (links existing Customer if matched) | `POST` | `/api/v1/deals` | `deals:create` | `Deal`, `Customer`, `DealStageHistory`, `AuditLog` |
| View deal detail drawer (stage history + activities) | `GET` | `/api/v1/deals/:id` | `deals:read` + Ownership check | `Deal`, `DealStageHistory`, `Activity`, `User` |
| Drag-and-drop Kanban stage transition | `PATCH` | `/api/v1/deals/:id/stage` | `deals:stage` + Ownership check | `Deal`, `DealStageHistory`, `Notification`, `AuditLog` |
| Update deal properties | `PATCH` | `/api/v1/deals/:id` | `deals:update` + Ownership check | `Deal`, `DealStageHistory`, `AuditLog` |
| Soft-delete deal | `DELETE` | `/api/v1/deals/:id` | `deals:delete` + Ownership check | `Deal`, `AuditLog` |

---

## 6. Dashboards, Analytics, TV Display & Layout Persistence (`src/pages/DashboardPage.tsx`, `AnalyticsPage.tsx`, `TvDisplayPage.tsx`)

| Frontend Page / Action | Method | Endpoint | Auth / Permission | Mongoose Models |
| --- | --- | --- | --- | --- |
| Role-scoped dashboard KPIs, charts & tables (`?scope=&range=`) | `GET` | `/api/v1/dashboard/overview` | `requireAuth` (Backend scope lock) | `Lead`, `Deal`, `Activity`, `SalesTarget`, `Employee`, `User` |
| Privacy-hardened Office TV Sales Overview (zero PII) | `GET` | `/api/v1/dashboard/tv-overview` | `dashboard:tv` | `Deal`, `Lead`, `SalesTarget`, `User`, `CrmSetting` |
| Fetch saved per-user dashboard card/widget layout | `GET` | `/api/v1/dashboard/layout` | `requireAuth` | `UserDashboardLayout` |
| Save customized drag-and-drop dashboard layout | `PUT` | `/api/v1/dashboard/layout` | `requireAuth` (Scope RBAC) | `UserDashboardLayout` |
| Reset dashboard layout to defaults | `DELETE` | `/api/v1/dashboard/layout` | `requireAuth` | `UserDashboardLayout` |

---

## 7. Employees, Activities, Sales Targets & Notifications (`EmployeesPage`, `ActivitiesPage`, `TargetsPage`, `NotificationsPage`)

| Frontend Page / Action | Method | Endpoint | Auth / Permission | Mongoose Models |
| --- | --- | --- | --- | --- |
| List employees + department list | `GET` | `/api/v1/employees` | `employees:read` | `Employee` |
| Create employee profile | `POST` | `/api/v1/employees` | `employees:create` | `Employee`, `AuditLog` |
| Update employee profile | `PATCH` | `/api/v1/employees/:id` | `employees:update` | `Employee`, `AuditLog` |
| Delete employee profile | `DELETE` | `/api/v1/employees/:id` | `employees:delete` | `Employee`, `AuditLog` |
| List scoped activities & follow-ups | `GET` | `/api/v1/activities` | `activities:read` | `Activity`, `User`, `Lead`, `Deal` |
| Schedule activity / follow-up (+ rescore linked lead) | `POST` | `/api/v1/activities` | `activities:create` | `Activity`, `Notification`, `Lead`, `LeadScoringRule` |
| Update / toggle activity completion | `PATCH` | `/api/v1/activities/:id` | `activities:update` + Ownership | `Activity` |
| Delete activity | `DELETE` | `/api/v1/activities/:id` | `activities:delete` | `Activity` |
| List sales targets with live Closed Won attainment | `GET` | `/api/v1/targets` | `targets:read` (Role-scoped) | `SalesTarget`, `Deal`, `User` |
| Create company/team/individual target | `POST` | `/api/v1/targets` | `targets:manage` | `SalesTarget`, `AuditLog` |
| Delete sales target | `DELETE` | `/api/v1/targets/:id` | `targets:manage` | `SalesTarget` |
| List personal notifications + unread count | `GET` | `/api/v1/notifications` | `notifications:read` | `Notification` |
| Mark single notification read | `PATCH` | `/api/v1/notifications/:id/read` | `notifications:read` | `Notification` |
| Mark all notifications read | `POST` | `/api/v1/notifications/read-all` | `notifications:read` | `Notification` |

---

## 8. Administration, RBAC, Audit Logs & Lead Scoring Engine (`src/pages/AdminPages.tsx`, `src/components/admin/LeadScoringSettings.tsx`)

| Frontend Page / Action | Method | Endpoint | Auth / Permission | Mongoose Models |
| --- | --- | --- | --- | --- |
| List users, active invitations & login history | `GET` | `/api/v1/admin/users` | `users:manage` | `User`, `Invitation`, `LoginHistory` |
| Create internal user directly | `POST` | `/api/v1/admin/users` | `users:manage` | `User`, `AuditLog` |
| Update user role, status, manager or approve pending | `PATCH` | `/api/v1/admin/users/:id` | `users:manage` | `User`, `RefreshToken`, `AuditLog` |
| Generate Admin invitation token (`VNT-*`) | `POST` | `/api/v1/admin/invitations` | `users:manage` | `Invitation`, `AuditLog` |
| Get full permission matrix across all 4 roles | `GET` | `/api/v1/admin/roles` | `roles:manage` | `RolePermission` |
| Update role permission list (with Admin lock guard) | `PATCH` | `/api/v1/admin/roles/:role` | `roles:manage` | `RolePermission`, `AuditLog` |
| Query filterable audit logs + distinct modules | `GET` | `/api/v1/admin/audit-logs` | `audit:read` | `AuditLog` |
| Get CRM configuration settings | `GET` | `/api/v1/admin/settings` | `settings:manage` | `CrmSetting` |
| Update whitelisted CRM settings | `PATCH` | `/api/v1/admin/settings` | `settings:manage` | `CrmSetting`, `AuditLog` |
| List lead scoring rules, config & tier summary | `GET` | `/api/v1/admin/scoring-rules` | `settings:manage` | `LeadScoringRule`, `CrmSetting`, `Lead` |
| Create scoring rule & rescore all leads | `POST` | `/api/v1/admin/scoring-rules` | `settings:manage` | `LeadScoringRule`, `Lead`, `AuditLog` |
| Update/toggle scoring rule & rescore all leads | `PATCH` | `/api/v1/admin/scoring-rules/:id` | `settings:manage` | `LeadScoringRule`, `Lead`, `AuditLog` |
| Delete scoring rule & rescore all leads | `DELETE` | `/api/v1/admin/scoring-rules/:id` | `settings:manage` | `LeadScoringRule`, `Lead`, `AuditLog` |
| Update scoring thresholds & automation flags | `PATCH` | `/api/v1/admin/scoring-config` | `settings:manage` | `CrmSetting`, `Lead`, `AuditLog` |
| Manually recalculate all active lead scores | `POST` | `/api/v1/admin/scoring-rules/recalculate` | `settings:manage` | `LeadScoringRule`, `Lead`, `AuditLog` |
