# Vantage CRM — MongoDB (Mongoose) Database Schema Architecture

This schema is designed for MongoDB using Mongoose ODM in `/backend/src/models/`. Every collection directly supports the audited React frontend, enforces relational integrity via `ObjectId` references, uses compound/unique indexes for query performance and deduplication, and maps `_id` cleanly to `id` in JSON responses.

---

## 1. Entity Relationship Overview

```text
User (1) ──< (M) User [manager_id self-reference for Sales Teams]
User (1) ──< (M) RefreshToken
User (1) ──< (M) LoginHistory
User (1) ──< (M) Invitation [invited_by, manager_id]
User (1) ──< (M) UserDashboardLayout [unique: user_id + scope]
User (1) ──< (M) Notification
User (1) ──< (M) AuditLog
User (1) ──< (M) EmailTemplate [created_by]

Employee (1) ──< (M) Employee [reporting_manager_id]
Employee (0..1) ── (0..1) User [linked_user_id]

Lead (M) ──> (1) User [assigned_to, assigned_manager, created_by, updated_by]
Lead (M) ──> (0..1) Customer [customer_id — deduplicated on conversion]
Lead (1) ──< (M) LeadAssignmentHistory [complete ownership audit trail]
Lead (1) ──< (M) EmailLog [outbound & inbound email history]
Lead (1) ──< (M) Activity
Lead (1) ──> (0..1) Deal [converted_deal_id]

Customer (1) ──< (M) Deal [unique normalized_company + primary_email]
Deal (1) ──< (M) DealStageHistory
Deal (1) ──< (M) Activity

SalesTarget (M) ──> (0..1) User [assigned_user_id, assigned_manager_id]
LeadScoringRule (M) ──> (0..1) User [created_by]
RolePermission (4 docs: Admin, Manager, Sales Executive, HR)
CrmSetting (Key-Value config documents)
```

---

## 2. Collection Specifications (20 Collections)

### 2.1 `users` (`User.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `first_name` | `String` | Required, trimmed, max 60 |
| `last_name` | `String` | Required, trimmed, max 60 |
| `email` | `String` | Required, unique, lowercase, trimmed |
| `mobile` | `String` | Default `""` |
| `password_hash` | `String` | Required, `select: false` (bcrypt cost 12) |
| `role` | `String` | Enum: `Admin`, `Manager`, `Sales Executive`, `HR` |
| `status` | `String` | Enum: `active`, `inactive`, `pending`, default `pending` |
| `manager_id` | `ObjectId` | Ref `User`, default `null` |
| `department` | `String` | Default `Sales` |
| `designation` | `String` | Default `Sales Executive` |
| `avatar_color` | `String` | Default `#635BDB` |
| `last_login_at` | `Date` | Default `null` |
| `created_at` / `updated_at` | `Date` | Mongoose timestamps |
- **Indexes:** `{ email: 1 }` (unique), `{ manager_id: 1, status: 1 }`, `{ role: 1, status: 1 }`.

### 2.2 `invitations` (`Invitation.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `token` | `String` | Required, unique (`VNT-...`) |
| `email` | `String` | Required, lowercase |
| `role` | `String` | Enum: `Admin`, `Manager`, `Sales Executive`, `HR` |
| `department` | `String` | Default `Sales` |
| `designation` | `String` | Default `Sales Executive` |
| `manager_id` | `ObjectId` | Ref `User`, default `null` |
| `invited_by` | `ObjectId` | Ref `User`, required |
| `expires_at` | `Date` | Required |
| `used_at` | `Date` | Default `null` |
- **Indexes:** `{ token: 1 }` (unique), `{ email: 1, used_at: 1 }`.

### 2.3 `refreshtokens` (`RefreshToken.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `user_id` | `ObjectId` | Ref `User`, required |
| `token_hash` | `String` | Required, unique (SHA-256 hex digest) |
| `expires_at` | `Date` | Required (TTL index cleans up expired sessions) |
| `revoked_at` | `Date` | Default `null` |
| `user_agent` | `String` | Default `""` |
- **Indexes:** `{ token_hash: 1 }` (unique), `{ user_id: 1, revoked_at: 1 }`, `{ expires_at: 1 }` (TTL `expireAfterSeconds: 0`).

### 2.4 `loginhistories` (`LoginHistory.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `user_id` | `ObjectId` | Ref `User`, default `null` |
| `email` | `String` | Required, lowercase |
| `status` | `String` | Enum: `success`, `failed` |
| `ip_address` | `String` | Default `""` |
| `user_agent` | `String` | Default `""` |
- **Indexes:** `{ created_at: -1 }`, `{ user_id: 1, created_at: -1 }`.

### 2.5 `rolepermissions` (`RolePermission.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `role` | `String` | Unique enum: `Admin`, `Manager`, `Sales Executive`, `HR` |
| `permissions` | `[String]` | Validated subset of 37 canonical permission keys |
| `updated_by` | `ObjectId` | Ref `User`, default `null` |
- **Indexes:** `{ role: 1 }` (unique).

### 2.6 `employees` (`Employee.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `employee_code` | `String` | Unique (`EMP-1001`, ...) |
| `user_id` | `ObjectId` | Ref `User`, default `null` |
| `first_name`, `last_name` | `String` | Required |
| `email` | `String` | Required, unique, lowercase |
| `mobile` | `String` | Default `""` |
| `department`, `designation` | `String` | Required |
| `reporting_manager_id` | `ObjectId` | Ref `Employee`, default `null` |
| `joining_date` | `String` | Required (`YYYY-MM-DD`) |
| `employment_type` | `String` | Enum: `Full-Time`, `Contract`, `Intern`, `Part-Time` |
| `employment_status` | `String` | Enum: `Active`, `Onboarding`, `On Leave`, `Inactive` |
| `assigned_role` | `String` | Default `None` |
| `address`, `emergency_contact` | `String` | Default `""` |
| `onboarding_stage` | `String` | Default `Completed` |
- **Indexes:** `{ employee_code: 1 }` (unique), `{ email: 1 }` (unique), `{ department: 1, employment_status: 1 }`.

### 2.7 `customers` (`Customer.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `customer_code` | `String` | Unique (`CUS-2001`, ...) |
| `company_name` | `String` | Required |
| `normalized_company` | `String` | Required, lowercase trimmed |
| `primary_contact_name` | `String` | Required |
| `primary_email` | `String` | Required, lowercase trimmed |
| `phone`, `industry`, `website`, `city`, `country` | `String` | Optional metadata |
| `created_from_lead_id` | `ObjectId` | Ref `Lead`, default `null` |
- **Indexes:** `{ customer_code: 1 }` (unique), `{ normalized_company: 1, primary_email: 1 }` (**unique** — guarantees zero duplicate customers during lead conversion).

### 2.8 `leads` (`Lead.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `lead_code` | `String` | Unique (`LD-3001`, ...) |
| `first_name`, `last_name`, `company_name`, `email` | `String` | Required |
| `phone`, `alternate_phone`, `website`, `industry`, `designation` | `String` | Contact & firmographic attributes |
| `country`, `state`, `city`, `address` | `String` | Location metadata |
| `lead_source` | `String` | Default `Website` |
| `lead_status` | `String` | Enum: `New`, `Contacted`, `Qualified`, `Proposal Sent`, `Negotiation`, `Converted`, `Lost` |
| `priority` | `String` | Enum: `Low`, `Medium`, `High`, `Urgent` |
| `lead_score` | `Number` | Min `0`, Max `100`, default `0` |
| `score_tier` | `String` | Enum: `Hot`, `Warm`, `Cold`, default `Cold` |
| `score_breakdown` | `[ScoreBreakdownSubschema]` | Matched rule audit array (`rule_id`, `rule_name`, `category`, `points`, `matched_reason`) |
| `last_scored_at` | `Date` | Default `null` |
| `assigned_to`, `assigned_manager` | `ObjectId` | Ref `User` |
| `estimated_budget` | `Number` | Min `0`, default `0` |
| `interested_service`, `expected_closing_date`, `next_follow_up_date`, `description` | `String` | Qualification context |
| `tags` | `[String]` | Default `[]` |
| `notes` | `[LeadNoteSubschema]` | Embedded `{ id, text, author, created_at }` |
| `customer_id` | `ObjectId` | Ref `Customer`, default `null` |
| `converted_deal_id` | `ObjectId` | Ref `Deal`, default `null` |
| `is_deleted` | `Boolean` | Soft-delete flag, default `false` |
| `created_by`, `updated_by` | `ObjectId` | Ref `User` |
- **Indexes:** `{ lead_code: 1 }` (unique), `{ is_deleted: 1, assigned_to: 1, lead_score: -1 }`, `{ is_deleted: 1, assigned_manager: 1, lead_status: 1 }`, `{ is_deleted: 1, score_tier: 1 }`, `{ email: 1, company_name: 1 }`.

### 2.9 `leadassignmenthistories` (`LeadAssignmentHistory.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `lead_id` | `ObjectId` | Ref `Lead`, required |
| `previous_owner_id` | `ObjectId` | Ref `User`, default `null` |
| `new_owner_id` | `ObjectId` | Ref `User`, required |
| `reassigned_by` | `ObjectId` | Ref `User`, required |
| `reason` | `String` | Default `"Owner reassigned"` |
| `reassigned_at` | `Date` | Default `Date.now` |
- **Indexes:** `{ lead_id: 1, reassigned_at: -1 }`.

### 2.10 `deals` (`Deal.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `deal_code` | `String` | Unique (`DL-4001`, ...) |
| `deal_title`, `company_name`, `contact_person` | `String` | Required |
| `lead_id` | `ObjectId` | Ref `Lead`, default `null` |
| `customer_id` | `ObjectId` | Ref `Customer`, default `null` |
| `deal_value` | `Number` | Min `0`, required |
| `currency` | `String` | Default `USD` |
| `pipeline_stage` | `String` | Enum: `Qualification`, `Needs Analysis`, `Proposal`, `Negotiation`, `Contract Sent`, `Closed Won`, `Closed Lost` |
| `deal_status` | `String` | Enum: `Open`, `Won`, `Lost` |
| `health_status` | `String` | Enum: `On Track`, `Need Attention`, `At Risk` |
| `probability` | `Number` | `0..100` |
| `expected_closing_date`, `product_service`, `description` | `String` | Deal context |
| `priority` | `String` | Enum: `Low`, `Medium`, `High`, `Urgent` |
| `assigned_to`, `assigned_manager` | `ObjectId` | Ref `User` |
| `notes` | `[DealNoteSubschema]` | Embedded notes |
| `closed_at` | `Date` | Set when moved to `Closed Won` / `Closed Lost` |
| `is_deleted` | `Boolean` | Soft-delete flag, default `false` |
| `created_by`, `updated_by` | `ObjectId` | Ref `User` |
- **Indexes:** `{ deal_code: 1 }` (unique), `{ is_deleted: 1, assigned_to: 1, pipeline_stage: 1 }`, `{ is_deleted: 1, deal_status: 1, closed_at: -1 }`, `{ lead_id: 1 }`.

### 2.11 `dealstagehistories` (`DealStageHistory.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `deal_id` | `ObjectId` | Ref `Deal`, required |
| `from_stage` | `String` | Default `null` |
| `to_stage` | `String` | Required |
| `changed_by` | `ObjectId` | Ref `User`, required |
| `changed_at` | `Date` | Default `Date.now` |
- **Indexes:** `{ deal_id: 1, changed_at: -1 }`.

### 2.12 `activities` (`Activity.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `activity_type` | `String` | Enum: `Phone Call`, `Email`, `WhatsApp`, `Meeting`, `Demo`, `Follow-up`, `Customer Visit`, `Internal Note`, `Task` |
| `title` | `String` | Required |
| `description`, `outcome` | `String` | Optional details |
| `lead_id` | `ObjectId` | Ref `Lead`, default `null` |
| `deal_id` | `ObjectId` | Ref `Deal`, default `null` |
| `assigned_to`, `created_by` | `ObjectId` | Ref `User` |
| `due_date` | `String` | Required (`YYYY-MM-DD`) |
| `priority` | `String` | Enum: `Low`, `Medium`, `High`, `Urgent` |
| `status` | `String` | Enum: `Scheduled`, `Completed`, `Overdue`, `Cancelled` |
- **Indexes:** `{ assigned_to: 1, status: 1, due_date: 1 }`, `{ lead_id: 1 }`, `{ deal_id: 1 }`.

### 2.13 `salestargets` (`SalesTarget.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `title`, `period_label` | `String` | Required |
| `scope` | `String` | Enum: `Company`, `Team`, `Individual` |
| `period` | `String` | Enum: `Monthly`, `Quarterly`, `Yearly` |
| `start_date`, `end_date` | `String` | Required (`YYYY-MM-DD`) |
| `target_amount` | `Number` | Required, min `1` |
| `assigned_user_id`, `assigned_manager_id`, `created_by` | `ObjectId` | Ref `User` |
- **Indexes:** `{ scope: 1, start_date: -1 }`, `{ assigned_user_id: 1 }`, `{ assigned_manager_id: 1 }`.

### 2.14 `notifications` (`Notification.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `user_id` | `ObjectId` | Ref `User`, required |
| `title`, `message` | `String` | Required |
| `type` | `String` | Enum: `info`, `success`, `warning`, `alert` |
| `entity_type`, `entity_id` | `String` | Link metadata |
| `is_read` | `Boolean` | Default `false` (serialized as `0`/`1` or boolean-compatible) |
- **Indexes:** `{ user_id: 1, is_read: 1, created_at: -1 }`.

### 2.15 `auditlogs` (`AuditLog.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `user_id` | `ObjectId` | Ref `User`, default `null` |
| `user_name`, `user_role`, `action`, `module` | `String` | Required audit metadata |
| `record_id` | `String` | Target document ID |
| `previous_value`, `new_value` | `String` | JSON string snapshots |
| `ip_address` | `String` | Client IP |
- **Indexes:** `{ created_at: -1 }`, `{ module: 1, created_at: -1 }`, `{ user_id: 1 }`.

### 2.16 `crmsettings` (`CrmSetting.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `key` | `String` | Required, unique (`company_name`, `tv_refresh_seconds`, `scoring_hot_threshold`, etc.) |
| `value` | `String` | Required |
| `updated_by` | `ObjectId` | Ref `User`, default `null` |
- **Indexes:** `{ key: 1 }` (unique).

### 2.17 `emailtemplates` (`EmailTemplate.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `name` | `String` | Required |
| `category` | `String` | Enum: `Introduction`, `Follow-up`, `Proposal`, `Meeting Request`, `Re-engagement`, `Onboarding` |
| `subject`, `body` | `String` | Required (supports `{{merge_vars}}`) |
| `is_shared` | `Boolean` | Default `true` |
| `created_by` | `ObjectId` | Ref `User`, required |
- **Indexes:** `{ is_shared: 1, category: 1, updated_at: -1 }`, `{ created_by: 1 }`.

### 2.18 `emaillogs` (`EmailLog.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `lead_id` | `ObjectId` | Ref `Lead`, required |
| `customer_id` | `ObjectId` | Ref `Customer`, default `null` |
| `contact_name`, `company_name`, `recipient_email`, `subject`, `body` | `String` | Resolved message snapshot |
| `template_id` | `ObjectId` | Ref `EmailTemplate`, default `null` |
| `template_name` | `String` | Default `""` |
| `direction` | `String` | Enum: `Outbound`, `Inbound` |
| `status` | `String` | Enum: `Sent`, `Logged`, `Replied`, `Draft` |
| `sent_by` | `ObjectId` | Ref `User`, required |
| `sent_at` | `Date` | Default `Date.now` |
- **Indexes:** `{ lead_id: 1, sent_at: -1 }`, `{ sent_by: 1, sent_at: -1 }`, `{ direction: 1 }`.

### 2.19 `leadscoringrules` (`LeadScoringRule.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `name` | `String` | Required |
| `category` | `String` | Enum: `Intent`, `Firmographic`, `Engagement`, `Behavioral`, `Negative` |
| `field` | `String` | Enum of 11 supported lead/engagement signals |
| `operator` | `String` | Enum: `gte`, `gt`, `lte`, `lt`, `equals`, `not_equals`, `contains`, `in`, `is_not_empty`, `is_empty` |
| `value` | `String` | Target value or comma-separated keyword list |
| `points` | `Number` | Integer `-100..100` |
| `is_active` | `Boolean` | Default `true` |
| `description` | `String` | Default `""` |
| `created_by` | `ObjectId` | Ref `User`, default `null` |
- **Indexes:** `{ is_active: 1, points: -1 }`.

### 2.20 `userdashboardlayouts` (`UserDashboardLayout.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `user_id` | `ObjectId` | Ref `User`, required |
| `scope` | `String` | Enum: `sales`, `hr` |
| `kpiOrder` | `[String]` | Whitelisted KPI card IDs |
| `hiddenKpis` | `[String]` | Hidden KPI card IDs |
| `widgetOrder` | `[String]` | Whitelisted widget IDs |
| `hiddenWidgets` | `[String]` | Hidden widget IDs |
| `widgetSpans` | `Map<String, String>` | Values in `5`, `6`, `7`, `12` |
- **Indexes:** `{ user_id: 1, scope: 1 }` (**unique**).
