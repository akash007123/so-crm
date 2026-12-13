export type UserRole = 'Admin' | 'Manager' | 'Sales Executive' | 'HR';

export type PageId =
  | 'dashboard'
  | 'leads'
  | 'emails'
  | 'deals'
  | 'pipeline'
  | 'employees'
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
  email: string;
  mobile: string;
  role: UserRole;
  status: 'active' | 'inactive' | 'pending';
  manager_id: string | null;
  department: string;
  designation: string;
  avatar_color: string;
  permissions: string[];
}

export interface AssignableUser {
  id: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  department: string;
  manager_id: string | null;
  avatar_color: string;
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
  owner_name?: string;
  owner_color?: string;
  manager_name?: string;
  estimated_budget: number;
  interested_service: string;
  expected_closing_date: string;
  description: string;
  next_follow_up_date: string;
  customer_id: string | null;
  converted_deal_id: string | null;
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
  reason: string;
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
  field: string;
  operator: string;
  value: string;
  points: number;
}

export interface ScoringConfig {
  enabled: boolean;
  hotThreshold: number;
  warmThreshold: number;
  autoSyncPriority: boolean;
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

export type DealStage =
  | 'Qualification'
  | 'Needs Analysis'
  | 'Proposal'
  | 'Negotiation'
  | 'Contract Sent'
  | 'Closed Won'
  | 'Closed Lost';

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
  description: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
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
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'alert';
  entity_type: string;
  entity_id: string;
  is_read: number;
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
