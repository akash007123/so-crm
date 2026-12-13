# SoSapient CRM — AI Assistant Database & Vector Mapping

## 1. Existing Operational Collections Queried Live (Real-Time MongoDB Tools)

| Collection / Model | Key Fields Exposed to AI Tools | RBAC Scoping Rule | Indexed / Vectorized for RAG? |
|---|---|---|---|
| `Lead` | `lead_code`, `first_name`, `last_name`, `company_name`, `email`, `phone`, `lead_source`, `lead_status`, `priority`, `lead_score`, `score_tier`, `assigned_to`, `assigned_manager`, `estimated_budget`, `interested_service`, `expected_closing_date`, `next_follow_up_date`, `description`, `notes[]`, `is_deleted` | Admin: all; Manager: team + self; Sales Executive: own assigned/created; **HR: DENIED** | Selective: `description` & `notes[]` text only |
| `LeadAssignmentHistory` | `lead_id`, `previous_owner`, `new_owner`, `changed_by`, `reason`, `created_at` | Follows parent `Lead` access | No (live query only) |
| `Deal` | `deal_code`, `deal_title`, `lead_id`, `customer_id`, `company_name`, `contact_person`, `deal_value`, `currency`, `pipeline_stage`, `deal_status`, `health_status`, `probability`, `expected_closing_date`, `assigned_to`, `assigned_manager`, `product_service`, `priority`, `description`, `notes[]`, `closed_at`, `is_deleted` | Admin: all; Manager: team + self; Sales Executive: own assigned/created; **HR: DENIED** | Selective: `description` & `notes[]` text only |
| `DealStageHistory` | `deal_id`, `previous_stage`, `new_stage`, `changed_by`, `notes`, `created_at` | Follows parent `Deal` access | No (live query only) |
| `Activity` | `activity_type`, `title`, `description`, `lead_id`, `deal_id`, `assigned_to`, `due_date`, `priority`, `status`, `outcome`, `created_by` | Admin: all; Manager: team + self; Sales Executive: own assigned/created; **HR: DENIED** | Selective: `title`, `description`, `outcome` |
| `Customer` | `customer_code`, `company_name`, `primary_contact_name`, `primary_email`, `phone`, `industry`, `city`, `country` | Admin/Manager/Sales (scoped); **HR: DENIED** | No (live query only) |
| `EmailLog` | `lead_id`, `customer_id`, `contact_name`, `company_name`, `subject`, `body`, `direction`, `status`, `sent_by`, `sent_at` | Admin: all; Manager: team + self; Sales Executive: own; **HR: DENIED** | Selective: `subject` + truncated summary |
| `SalesTarget` | `title`, `scope`, `period`, `period_label`, `start_date`, `end_date`, `target_amount`, `assigned_user_id`, `assigned_manager_id` | Admin: all; Manager: team + self; Sales Executive: own; **HR: DENIED** | No (live query only) |
| `Employee` | `employee_code`, `user_id`, `first_name`, `last_name`, `email`, `department`, `designation`, `reporting_manager_id`, `joining_date`, `employment_type`, `employment_status`, `assigned_role`, `onboarding_stage` | Admin & HR: full; Manager/Sales: non-sensitive directory | No (live query only) |

### Explicitly Excluded / Never Indexed Fields
- `User.password_hash`, `RefreshToken`, `Invitation.token`, `LoginHistory.ip_address`, raw API keys/secrets, soft-deleted (`is_deleted: true`) records.

---

## 2. New AI Assistant MongoDB Models (5 Collections)
1. **`AIKnowledgeDocument`**: Source tracking, SHA-256 content deduplication, RBAC visibility (`public_crm`, `role_scoped`, `owner_scoped`), `allowedRoles[]`, `ownerId`, `managerId`, indexing status.
2. **`AIKnowledgeChunk`**: Chunked text segments, dense vector embeddings (`embedding: [Number]`, `embeddingModel`, `embeddingDimensions`), and RBAC pre-filter metadata copied from parent document.
3. **`AIConversation`**: Strictly per-user conversation threads (`userId`, `title`, `contextPage`, `lastRecordRef`, `messageCount`, `lastMessageAt`).
4. **`AIMessage`**: Grounded user/assistant turns, verified clickable `sources[]`, `pendingAction` confirmation payloads, `toolsUsed[]`, user `feedback`, `tokenUsage`, `latencyMs`.
5. **`AIUsageLog`**: Admin-only usage telemetry (provider, model, intent, tools, tokens, latency, status, errorMessage).
