import { Activity, CrmSetting, EmailLog, Lead, LeadScoringRule } from '../models/index.js';
import { calculateEngagementMetricsFromRecords } from './aiLeadScoring.service.js';

export async function getScoringConfig() {
  const keys = [
    'scoring_enabled',
    'scoring_hot_threshold',
    'scoring_warm_threshold',
    'scoring_auto_priority',
  ];
  const docs = await CrmSetting.find({ key: { $in: keys } }).lean();
  const map = {};
  for (const d of docs) map[d.key] = d.value;

  return {
    enabled: map.scoring_enabled !== 'false',
    hotThreshold: Number(map.scoring_hot_threshold) || 70,
    warmThreshold: Number(map.scoring_warm_threshold) || 40,
    autoSyncPriority: map.scoring_auto_priority === 'true',
  };
}

/**
 * Pure deterministic rule evaluator (unit-testable without a database).
 */
export function evaluateLeadAgainstRules(lead, signals, rules, config) {
  const breakdown = [];
  let rawScore = 0;

  if (config.enabled) {
    for (const rule of rules) {
      if (!rule.is_active) continue;

      let actual = '';
      switch (rule.field) {
        case 'estimated_budget':
          actual = Number(lead.estimated_budget || 0);
          break;
        case 'designation':
          actual = String(lead.designation || '');
          break;
        case 'lead_source':
          actual = String(lead.lead_source || '');
          break;
        case 'lead_status':
          actual = String(lead.lead_status || '');
          break;
        case 'industry':
          actual = String(lead.industry || '');
          break;
        case 'priority':
          actual = String(lead.priority || '');
          break;
        case 'inbound_email_count':
          actual = Number(signals.inboundEmailCount || 0);
          break;
        case 'email_count':
          actual = Number(signals.emailCount || 0);
          break;
        case 'activity_count':
          actual = Number(signals.activityCount || 0);
          break;
        case 'has_phone':
          actual = String(lead.phone || '').trim();
          break;
        case 'has_follow_up':
          actual = String(lead.next_follow_up_date || '').trim();
          break;
        default:
          actual = '';
      }

      const target = String(rule.value || '').trim();
      let matched = false;
      let reason = '';

      if (rule.operator === 'is_not_empty') {
        matched = Boolean(String(actual).trim());
        reason = matched ? `${rule.field} is provided` : '';
      } else if (rule.operator === 'is_empty') {
        matched = !String(actual).trim();
        reason = matched ? `${rule.field} is missing` : '';
      } else if (['gte', 'gt', 'lte', 'lt'].includes(rule.operator)) {
        const numActual = Number(actual);
        const numTarget = Number(target);
        if (!Number.isNaN(numActual) && !Number.isNaN(numTarget)) {
          if (rule.operator === 'gte') matched = numActual >= numTarget;
          if (rule.operator === 'gt') matched = numActual > numTarget;
          if (rule.operator === 'lte') matched = numActual <= numTarget;
          if (rule.operator === 'lt') matched = numActual < numTarget;
          if (matched) reason = `${rule.field} (${numActual}) ${rule.operator} ${numTarget}`;
        }
      } else {
        const normActual = String(actual).trim().toLowerCase();
        const tokens = target
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean);

        if (rule.operator === 'equals') {
          matched = normActual === target.toLowerCase();
        } else if (rule.operator === 'not_equals') {
          matched = normActual !== target.toLowerCase();
        } else if (rule.operator === 'contains') {
          matched = tokens.some((tok) => normActual.includes(tok));
        } else if (rule.operator === 'in') {
          matched = tokens.includes(normActual);
        }
        if (matched) reason = `${rule.field} matched "${actual}"`;
      }

      if (matched) {
        rawScore += Number(rule.points || 0);
        breakdown.push({
          rule_id: String(rule._id || rule.id || rule.name),
          rule_name: rule.name,
          category: rule.category,
          points: Number(rule.points || 0),
          matched_reason: reason,
        });
      }
    }
  }

  const score = Math.max(0, Math.min(100, Math.round(rawScore)));
  const tier =
    score >= config.hotThreshold ? 'Hot' : score >= config.warmThreshold ? 'Warm' : 'Cold';

  return { score, tier, breakdown };
}

export async function scoreSingleLead(leadId) {
  const lead = await Lead.findOne({ _id: leadId, is_deleted: false });
  if (!lead) return null;

  const [rules, config, emailLogs, activities] = await Promise.all([
    LeadScoringRule.find({ is_active: true }).lean(),
    getScoringConfig(),
    EmailLog.find({ lead_id: lead._id }).select('direction status sent_at created_at').lean(),
    Activity.find({ lead_id: lead._id })
      .select('activity_type status due_date created_at updated_at')
      .lean(),
  ]);

  const emailCount = emailLogs.length;
  const inboundEmailCount = emailLogs.filter((e) => e.direction === 'Inbound').length;
  const activityCount = activities.length;

  const evaluation = evaluateLeadAgainstRules(
    lead,
    { emailCount, inboundEmailCount, activityCount },
    rules,
    config
  );
  const engagementMetrics = calculateEngagementMetricsFromRecords(lead, emailLogs, activities);

  lead.lead_score = evaluation.score;
  lead.score_tier = evaluation.tier;
  lead.score_breakdown = evaluation.breakdown;
  lead.engagement_score = engagementMetrics.engagement_score;
  lead.last_scored_at = new Date();

  if (config.autoSyncPriority) {
    lead.priority = evaluation.tier === 'Hot' ? 'High' : evaluation.tier === 'Warm' ? 'Medium' : 'Low';
  }

  await lead.save();
  return { ...evaluation, engagementMetrics, config, lead };
}

export async function recalculateAllLeads() {
  const leads = await Lead.find({ is_deleted: false }).select('_id').lean();
  let updatedCount = 0;
  for (const item of leads) {
    const res = await scoreSingleLead(item._id);
    if (res) updatedCount += 1;
  }
  return { updatedCount };
}

export async function getScoringSummary() {
  const agg = await Lead.aggregate([
    { $match: { is_deleted: false } },
    {
      $group: {
        _id: '$score_tier',
        count: { $sum: 1 },
        totalScore: { $sum: '$lead_score' },
      },
    },
  ]);

  const distribution = { Hot: 0, Warm: 0, Cold: 0 };
  let totalLeads = 0;
  let scoreSum = 0;

  for (const row of agg) {
    if (row._id === 'Hot' || row._id === 'Warm' || row._id === 'Cold') {
      distribution[row._id] = row.count;
    }
    totalLeads += row.count;
    scoreSum += row.totalScore || 0;
  }

  return {
    totalLeads,
    avgScore: totalLeads > 0 ? Math.round(scoreSum / totalLeads) : 0,
    distribution,
  };
}
