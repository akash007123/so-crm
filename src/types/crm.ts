export type UserRole = 'Admin' | 'Manager' | 'Sales Executive' | 'HR';

export type PageId =
  | 'dashboard'
  | 'leads'
  | 'lead-assignments'
  | 'emails'
  | 'deals'
  | 'pipeline'
  | 'activities'
  | 'analytics'
  | 'targets'
  | 'notifications'
  | 'users'
  | 'roles'
  | 'audit'
  | 'settings'
  | 'tv';

export interface AuthUser {
  id: string;
  first_name: string;
  last_name: string;
  username?: string;
  email: string;
  mobile: string;
  role: UserRole;
  status: 'active' | 'inactive' | 'pending';
  must_change_password?: boolean;
  manager_id: string | null;
  department: string;
  designation: string;
  avatar_color: string;
  permissions: string[];
}

export interface AssignableUser {
  id: string;
  user_id?: string;
  employee_id?: string | null;
  employee_code?: string | null;
  first_name: string;
  last_name: string;
  full_name?: string;
  email?: string;
  role: UserRole;
  department: string;
  designation?: string;
  status?: 'active' | 'inactive' | 'pending';
  employment_status?: string;
  manager_id: string | null;
  avatar_color: string;
  assigned_lead_count?: number;
  active_lead_count?: number;
}

export type LeadLabelColor =
  | 'indigo'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'sky'
  | 'violet'
  | 'teal'
  | 'orange'
  | 'slate';

export interface LeadLabel {
  id?: string;
  name: string;
  color: LeadLabelColor;
}

export interface WorkspaceLeadLabel {
  id: string;
  name: string;
  color: LeadLabelColor;
  usage_count?: number;
}

export interface Lead {
  id: string;
  lead_code: string;
  first_name: string;
  last_name: string;
  company_name: string;
  email: string;
  phone: string;
  alternate_phone?: string;
  website?: string;
  industry: string;
  designation: string;
  country: string;
  state: string;
  city: string;
  address?: string;
  lead_source: string;
  lead_status: 'New' | 'Contacted' | 'Qualified' | 'Proposal Sent' | 'Negotiation' | 'Converted' | 'Lost';
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  assigned_to: string | null;
  assigned_manager: string | null;
  assigned_by?: string | null;
  assigned_by_name?: string | null;
  assigned_at?: string | null;
  assignment_status?: 'UNASSIGNED' | 'ASSIGNED' | 'REASSIGNED';
  owner_name?: string;
  owner_color?: string;
  manager_name?: string;
  estimated_budget: number;
  currency?: string;
  interested_service: string;
  expected_closing_date: string;
  description: string;
  tags?: string[];
  labels?: LeadLabel[];
  next_follow_up_date: string;
  customer_id: string | null;
  converted_deal_id: string | null;
  converted_at?: string | null;
  lead_score?: number;
  score_tier?: ScoreTier;
  last_scored_at?: string;
  engagement_score?: number;
  conversion_probability?: number | null;
  ai_prediction?: AiLeadPrediction | null;
  created_at: string;
  updated_at: string;
}

export interface LeadEngagementMetrics {
  total_emails: number;
  inbound_emails: number;
  outbound_emails: number;
  replied_emails?: number;
  email_reply_rate: number;
  total_activities: number;
  completed_activities: number;
  overdue_activities: number;
  high_intent_activities: number;
  notes_count: number;
  days_since_last_touch: number | null;
  lead_age_days: number;
  has_upcoming_follow_up?: boolean;
  follow_up_overdue?: boolean;
  engagement_score: number;
}

export interface AiLeadPredictionFactor {
  factor: string;
  impact: 'high' | 'medium' | 'low';
  evidence: string;
}

export interface AiLeadPrediction {
  conversion_probability: number | null;
  confidence: 'High' | 'Medium' | 'Low';
  predicted_days_to_close: number | null;
  summary: string;
  positive_factors: AiLeadPredictionFactor[];
  risk_factors: AiLeadPredictionFactor[];
  next_best_action: string;
  model?: string;
  provider?: string;
  predicted_at?: string | null;
  engagement_snapshot?: LeadEngagementMetrics;
}

export interface LeadAssignmentEntry {
  id: string;
  lead_id: string;
  previous_owner_id: string | null;
  new_owner_id: string | null;
  previous_owner_name: string | null;
  new_owner_name: string | null;
  reassigned_by_name: string | null;
  action_type?: 'ASSIGNED' | 'REASSIGNED';
  batch_id?: string | null;
  reason: string;
  reassigned_at: string;
}

export interface BulkAssignResult {
  batchId: string;
  totalSelected: number;
  assignedCount: number;
  newlyAssignedCount: number;
  reassignedCount: number;
  reassignedLeadIds: string[];
  newlyAssignedLeadIds: string[];
  skippedSameOwnerCount: number;
  failedCount: number;
  invalidLeadIds: string[];
  failedAssignments: Array<{ leadId: string; lead_code?: string; reason: string }>;
  targetExecutive: {
    id: string;
    employee_code: string | null;
    full_name: string;
    department: string;
    designation: string;
  };
}

export interface AssignmentDashboardStats {
  totalLeads: number;
  assignedLeads: number;
  unassignedLeads: number;
  reassignedLeads: number;
  totalSalesExecutives: number;
  convertedLeads: number;
  newLeads: number;
  inProgressLeads: number;
  lostLeads: number;
  pendingFollowUps: number;
  conversionRate: number;
  totalLeadValue: number;
  assignedLeadValue: number;
  convertedDealValue: number;
  currency: string;
}

export interface ExecutiveAssignmentSummary {
  user_id: string;
  employee_id: string | null;
  employee_code: string;
  full_name: string;
  first_name: string;
  last_name: string;
  email: string;
  department: string;
  designation: string;
  status: string;
  employment_status: string;
  avatar_color: string;
  total_assigned: number;
  new_leads: number;
  contacted_leads: number;
  qualified_leads: number;
  in_progress_leads: number;
  converted_leads: number;
  lost_leads: number;
  pending_follow_ups: number;
  conversion_rate: number;
  total_lead_value: number;
  converted_deal_value: number;
  follow_up_completion_rate: number;
  avg_response_hours: number | null;
  last_activity_at: string | null;
  historical_assignments_received: number;
  reassigned_away_count: number;
}

export interface EmployeeLeadItem {
  id: string;
  lead_code: string;
  first_name: string;
  last_name: string;
  full_name: string;
  company_name: string;
  email: string;
  phone: string;
  lead_source: string;
  lead_status: Lead['lead_status'];
  priority: Lead['priority'];
  lead_score?: number;
  score_tier?: ScoreTier;
  estimated_budget: number;
  currency: string;
  assignment_status: 'UNASSIGNED' | 'ASSIGNED' | 'REASSIGNED';
  assigned_at: string;
  assigned_by_name: string | null;
  last_activity_at: string | null;
  next_follow_up_date: string;
  is_converted: boolean;
  converted_deal: {
    id: string;
    deal_code: string;
    deal_title: string;
    deal_value: number;
    pipeline_stage: string;
    deal_status: string;
  } | null;
  created_at: string;
}

export interface AssignmentReportEntry {
  id: string;
  lead_id: string;
  lead_code: string;
  lead_name: string;
  company_name: string;
  lead_status: string;
  lead_source: string;
  estimated_budget: number;
  previous_owner_id: string | null;
  previous_owner_name: string | null;
  new_owner_id: string | null;
  new_owner_name: string;
  new_owner_color: string;
  reassigned_by_id: string | null;
  reassigned_by_name: string;
  reassigned_by_role: string;
  action_type: 'ASSIGNED' | 'REASSIGNED';
  current_assignment_status: 'UNASSIGNED' | 'ASSIGNED' | 'REASSIGNED';
  is_current_owner: boolean;
  reason: string;
  batch_id: string | null;
  reassigned_at: string;
}

export interface LeadNote {
  id: string;
  text: string;
  author: string;
  created_at: string;
}

export interface LeadDetail extends Lead {
  tags: string[];
  notes: LeadNote[];
  assignmentHistory: LeadAssignmentEntry[];
  activities: Activity[];
  relatedDeals: Array<{
    id: string;
    deal_code: string;
    deal_title: string;
    deal_value: number;
    pipeline_stage: string;
    deal_status: string;
    expected_closing_date: string;
  }>;
  customer: {
    id: string;
    customer_code: string;
    company_name: string;
    primary_contact_name: string;
    primary_email: string;
  } | null;
  emailLogs?: EmailLog[];
  scoreBreakdown?: ScoreBreakdownEntry[];
  scoringConfig?: ScoringConfig;
  engagementMetrics?: LeadEngagementMetrics;
}

export type ScoreTier = 'Hot' | 'Warm' | 'Cold';

export type ScoringCategory =
  | 'Firmographic'
  | 'Behavioral'
  | 'Intent'
  | 'Engagement'
  | 'Negative';

export type ScoringField =
  | 'estimated_budget'
  | 'lead_source'
  | 'lead_status'
  | 'priority'
  | 'industry'
  | 'designation'
  | 'email_count'
  | 'inbound_email_count'
  | 'outbound_email_count'
  | 'email_reply_rate'
  | 'activity_count'
  | 'has_phone'
  | 'has_follow_up';

export type ScoringOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'in'
  | 'gte'
  | 'gt'
  | 'lte'
  | 'lt'
  | 'is_not_empty'
  | 'is_empty';

export interface LeadScoringRule {
  id: string;
  name: string;
  category: ScoringCategory;
  field: ScoringField;
  operator: ScoringOperator;
  value: string;
  points: number;
  is_active: number;
  description: string;
  author_name?: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ScoreBreakdownEntry {
  rule_id: string;
  rule_name: string;
  category: ScoringCategory;
  field?: string;
  operator?: string;
  value?: string;
  matched_reason?: string;
  points: number;
}

export interface EmailEngagementScoringConfig {
  enabled: boolean;
  outboundEmailPoints: number;
  inboundReplyPoints: number;
  replyRateBonusThresholdPct: number;
  replyRateBonusPoints: number;
  maxEmailPoints: number;
}

export interface DealSizeScoringConfig {
  enabled: boolean;
  useLinkedDealValue: boolean;
  smallThreshold: number;
  smallPoints: number;
  midThreshold: number;
  midPoints: number;
  enterpriseThreshold: number;
  enterprisePoints: number;
  strategicThreshold: number;
  strategicPoints: number;
  maxDealPoints: number;
}

export interface ScoringConfig {
  enabled: boolean;
  urgentThreshold: number;
  hotThreshold: number;
  warmThreshold: number;
  autoSyncPriority: boolean;
  emailEngagement: EmailEngagementScoringConfig;
  dealSize: DealSizeScoringConfig;
}

export type EmailTemplateCategory =
  | 'Introduction'
  | 'Follow-up'
  | 'Proposal'
  | 'Meeting Request'
  | 'Re-engagement'
  | 'Onboarding';

export interface EmailTemplate {
  id: string;
  name: string;
  category: EmailTemplateCategory;
  subject: string;
  body: string;
  is_shared: number;
  created_by: string;
  author_name?: string;
  created_at: string;
  updated_at: string;
}

export interface EmailLog {
  id: string;
  lead_id: string;
  customer_id: string | null;
  contact_name: string;
  company_name: string;
  recipient_email: string;
  subject: string;
  body: string;
  template_id: string | null;
  template_name: string;
  direction: 'Outbound' | 'Inbound';
  status: 'Sent' | 'Logged' | 'Replied' | 'Draft';
  sent_by: string | null;
  sent_by_name?: string;
  sent_by_color?: string;
  lead_code?: string;
  sent_at: string;
  created_at: string;
}

export type EmailSequenceTriggerStage =
  | 'New'
  | 'Contacted'
  | 'Qualified'
  | 'Proposal Sent'
  | 'Negotiation';

export interface EmailSequenceStep {
  step_order: number;
  delay_days: number;
  delay_hours: number;
  template_id?: string | null;
  subject_template: string;
  body_template: string;
}

export interface EmailSequence {
  id: string;
  name: string;
  description: string;
  trigger_stage: EmailSequenceTriggerStage;
  enabled: boolean;
  stop_on_stage_change: boolean;
  stop_on_reply: boolean;
  steps: EmailSequenceStep[];
  enrolled_count: number;
  completed_count: number;
  sent_emails_count: number;
  active_enrollments?: number;
  last_triggered_at?: string | null;
  author_name?: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface EmailSequenceStepHistoryItem {
  step_order: number;
  sent_at: string;
  email_log_id?: string | null;
  subject: string;
  delivery_mode: string;
}

export interface EmailSequenceEnrollment {
  id: string;
  sequence_id: string;
  sequence_name: string;
  lead_id: string;
  lead_code?: string;
  lead_name?: string;
  company_name?: string;
  lead_email?: string;
  lead_status?: string;
  trigger_stage: string;
  status: 'Active' | 'Paused' | 'Completed' | 'Cancelled';
  current_step_index: number;
  total_steps: number;
  next_run_at: string | null;
  enrolled_at: string;
  completed_at?: string | null;
  cancelled_at?: string | null;
  cancel_reason?: string;
  step_history?: EmailSequenceStepHistoryItem[];
  created_at: string;
  updated_at: string;
}

export type DealStage =
  | 'Qualification'
  | 'Needs Analysis'
  | 'Proposal'
  | 'Negotiation'
  | 'Contract Sent'
  | 'Closed Won'
  | 'Closed Lost';

export type DealRiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export interface DealTelemetrySignals {
  days_in_stage: number;
  days_since_touch: number | null;
  overdue_activities: number;
  open_activities: number;
  days_until_close: number | null;
  is_overdue_close: boolean;
  is_stalled: boolean;
  baseline_risk_level: DealRiskLevel;
  baseline_risk_score: number;
  baseline_headline: string;
  baseline_reasons: string[];
}

export interface DealAiRiskAssessment {
  risk_level: DealRiskLevel;
  risk_score: number;
  is_stalled: boolean;
  headline: string;
  bottlenecks: string[];
  recommended_action: string;
  days_in_stage?: number;
  days_since_touch?: number | null;
  overdue_activities?: number;
  mode?: string;
  model?: string;
  assessed_at?: string | null;
}

export interface Deal {
  id: string;
  deal_code: string;
  deal_title: string;
  lead_id: string | null;
  customer_id: string | null;
  company_name: string;
  contact_person: string;
  deal_value: number;
  currency: string;
  pipeline_stage: DealStage;
  deal_status: 'Open' | 'Won' | 'Lost';
  health_status: 'On Track' | 'Need Attention' | 'At Risk';
  probability: number;
  expected_closing_date: string;
  assigned_to: string | null;
  assigned_manager: string | null;
  owner_name?: string;
  owner_color?: string;
  product_service: string;
  lead_source?: string;
  description: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  telemetry_signals?: DealTelemetrySignals | null;
  ai_risk_assessment?: DealAiRiskAssessment | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Employee {
  id: string;
  employee_code: string;
  first_name: string;
  last_name: string;
  email: string;
  mobile: string;
  department: string;
  designation: string;
  reporting_manager_id: string | null;
  reporting_manager_name?: string | null;
  joining_date: string;
  employment_type: 'Full-Time' | 'Contract' | 'Intern' | 'Part-Time';
  employment_status: 'Active' | 'Onboarding' | 'On Leave' | 'Inactive';
  assigned_role: string;
  user_id: string | null;
  address: string;
  emergency_contact: string;
  onboarding_stage: string;
}

export interface Activity {
  id: string;
  activity_type:
    | 'Phone Call'
    | 'Email'
    | 'WhatsApp'
    | 'Meeting'
    | 'Demo'
    | 'Follow-up'
    | 'Customer Visit'
    | 'Internal Note'
    | 'Task';
  title: string;
  description: string;
  lead_id: string | null;
  deal_id: string | null;
  lead_company?: string | null;
  deal_title?: string | null;
  assigned_to: string | null;
  owner_name?: string;
  owner_color?: string;
  due_date: string;
  status: 'Scheduled' | 'Completed' | 'Overdue' | 'Cancelled';
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  outcome: string;
  created_at: string;
}

export interface SalesTarget {
  id: string;
  title: string;
  scope: 'Company' | 'Team' | 'Individual';
  period: 'Monthly' | 'Quarterly' | 'Yearly';
  period_label: string;
  start_date: string;
  end_date: string;
  target_amount: number;
  achieved_amount: number;
  remaining_amount: number;
  achievement_pct: number;
  assigned_user_id: string | null;
  assigned_user_name?: string | null;
  assigned_manager_id: string | null;
  assigned_manager_name?: string | null;
}

export interface NotificationItem {
  id: string;
  recipient_role?: string;
  actor_id?: string | null;
  actor_name?: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'alert';
  event_type?: string;
  priority?: 'normal' | 'high';
  entity_type: string;
  entity_id: string;
  metadata?: Record<string, any>;
  is_read: number;
  read_at?: string | null;
  created_at: string;
}

export interface AuditLogItem {
  id: string;
  user_id: string | null;
  user_name: string;
  user_role: string;
  action: string;
  module: string;
  record_id: string;
  previous_value: string;
  new_value: string;
  ip_address: string;
  created_at: string;
}
