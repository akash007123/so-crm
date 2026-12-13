import {
  Activity,
  CrmSetting,
  Deal,
  Employee,
  Lead,
  SalesTarget,
  User,
} from '../models/index.js';
import { getTeamUserIds } from '../middleware/auth.middleware.js';
import { DEAL_STAGES, LEAD_STATUSES } from '../constants/scoring.js';

export function safePct(numerator, denominator) {
  if (!denominator || denominator <= 0) return 0;
  return Number(((numerator / denominator) * 100).toFixed(1));
}

export async function buildHrDashboardData() {
  const [employees, departmentsRaw, empTypesRaw, statusRaw, recentJoiners] = await Promise.all([
    Employee.find().select('employment_status').lean(),
    Employee.aggregate([
      { $group: { _id: '$department', count: { $sum: 1 } } },
      { $project: { _id: 0, name: '$_id', count: 1 } },
      { $sort: { count: -1 } },
    ]),
    Employee.aggregate([
      { $group: { _id: '$employment_type', count: { $sum: 1 } } },
      { $project: { _id: 0, name: '$_id', count: 1 } },
      { $sort: { count: -1 } },
    ]),
    Employee.aggregate([
      { $group: { _id: '$employment_status', count: { $sum: 1 } } },
      { $project: { _id: 0, name: '$_id', count: 1 } },
    ]),
    Employee.find()
      .sort({ joining_date: -1 })
      .limit(6)
      .select('employee_code first_name last_name department designation joining_date employment_status onboarding_stage')
      .lean(),
  ]);

  const total = employees.length;
  const active = employees.filter((e) => e.employment_status === 'Active').length;
  const onboarding = employees.filter((e) => e.employment_status === 'Onboarding').length;
  const onLeave = employees.filter((e) => e.employment_status === 'On Leave').length;
  const inactive = employees.filter((e) => e.employment_status === 'Inactive').length;

  return {
    mode: 'hr',
    kpis: {
      totalEmployees: total,
      activeEmployees: active,
      onboardingEmployees: onboarding,
      onLeaveEmployees: onLeave,
      inactiveEmployees: inactive,
      activeRate: safePct(active, total),
    },
    departments: departmentsRaw,
    employmentTypes: empTypesRaw,
    statusBreakdown: statusRaw,
    recentJoiners: recentJoiners.map((j) => ({ ...j, id: String(j._id), _id: undefined })),
  };
}

export async function buildSalesDashboardData(user, requestedScope = '', range = 'all') {
  let effectiveScope = 'personal';
  if (user.role === 'Admin') {
    effectiveScope =
      requestedScope === 'personal' ? 'personal' : requestedScope === 'team' ? 'team' : 'company';
  } else if (user.role === 'Manager') {
    effectiveScope = requestedScope === 'personal' ? 'personal' : 'team';
  }

  const leadFilter = { is_deleted: false };
  const dealFilter = { is_deleted: false };
  const actFilter = {};

  if (effectiveScope === 'team') {
    const teamIds = await getTeamUserIds(user.id);
    leadFilter.$or = [{ assigned_manager: user._id }, { assigned_to: { $in: teamIds } }];
    dealFilter.$or = [{ assigned_manager: user._id }, { assigned_to: { $in: teamIds } }];
    actFilter.assigned_to = { $in: teamIds };
  } else if (effectiveScope === 'personal') {
    leadFilter.assigned_to = user._id;
    dealFilter.assigned_to = user._id;
    actFilter.assigned_to = user._id;
  }

  if (range === '30d' || range === '90d' || range === '1y') {
    const days = range === '30d' ? 30 : range === '90d' ? 90 : 365;
    const cutoff = new Date(Date.now() - days * 86400000);
    leadFilter.created_at = { $gte: cutoff };
    dealFilter.created_at = { $gte: cutoff };
  }

  const [leads, deals, recentLeadsDocs, upcomingActsDocs] = await Promise.all([
    Lead.find(leadFilter)
      .select('lead_status lead_source assigned_to created_at')
      .lean(),
    Deal.find(dealFilter)
      .select('deal_status deal_value pipeline_stage assigned_to closed_at updated_at created_at')
      .lean(),
    Lead.find(leadFilter)
      .sort({ created_at: -1 })
      .limit(6)
      .populate('assigned_to', 'first_name last_name')
      .lean(),
    Activity.find({ ...actFilter, status: { $in: ['Scheduled', 'Overdue'] } })
      .sort({ due_date: 1 })
      .limit(6)
      .populate('assigned_to', 'first_name last_name')
      .lean(),
  ]);

  const nowMs = Date.now();
  const d30 = nowMs - 30 * 86400000;
  const d60 = nowMs - 60 * 86400000;

  const totalLeads = leads.length;
  const newLeads = leads.filter((l) => l.lead_status === 'New').length;
  const activeLeads = leads.filter((l) =>
    ['Contacted', 'Qualified', 'Proposal Sent', 'Negotiation'].includes(l.lead_status)
  ).length;
  const qualifiedLeads = leads.filter((l) => l.lead_status === 'Qualified').length;
  const convertedLeads = leads.filter((l) => l.lead_status === 'Converted').length;
  const lostLeads = leads.filter((l) => l.lead_status === 'Lost').length;

  const totalDeals = deals.length;
  const openDeals = deals.filter((d) => d.deal_status === 'Open').length;
  const wonDealsList = deals.filter((d) => d.deal_status === 'Won');
  const wonDeals = wonDealsList.length;
  const lostDeals = deals.filter((d) => d.deal_status === 'Lost').length;
  const totalRevenue = wonDealsList.reduce((acc, d) => acc + Number(d.deal_value || 0), 0);
  const openPipelineValue = deals
    .filter((d) => d.deal_status === 'Open')
    .reduce((acc, d) => acc + Number(d.deal_value || 0), 0);

  let current30dRevenue = 0;
  let prev30dRevenue = 0;
  for (const d of wonDealsList) {
    const ts = new Date(d.closed_at || d.updated_at || d.created_at).getTime();
    if (ts >= d30) current30dRevenue += Number(d.deal_value || 0);
    else if (ts >= d60 && ts < d30) prev30dRevenue += Number(d.deal_value || 0);
  }

  const avgDealValue = wonDeals > 0 ? Math.round(totalRevenue / wonDeals) : 0;
  const conversionRate = safePct(convertedLeads, totalLeads);
  const winRate = safePct(wonDeals, wonDeals + lostDeals);
  const revenueGrowthPct =
    prev30dRevenue > 0
      ? Number((((current30dRevenue - prev30dRevenue) / prev30dRevenue) * 100).toFixed(1))
      : current30dRevenue > 0
        ? 100
        : 0;

  let targetAmount = 0;
  if (effectiveScope === 'company') {
    const t = await SalesTarget.findOne({ scope: 'Company', period: 'Yearly' })
      .sort({ start_date: -1 })
      .lean();
    targetAmount = t?.target_amount || 0;
  } else if (effectiveScope === 'team') {
    const tDocs = await SalesTarget.find({ scope: 'Team', assigned_manager_id: user._id }).lean();
    targetAmount = tDocs.reduce((s, t) => s + Number(t.target_amount || 0), 0);
  } else {
    const tDocs = await SalesTarget.find({ scope: 'Individual', assigned_user_id: user._id }).lean();
    targetAmount = tDocs.reduce((s, t) => s + Number(t.target_amount || 0), 0);
  }

  const leadsByStatus = LEAD_STATUSES.map((status) => ({
    status,
    count: leads.filter((l) => l.lead_status === status).length,
  }));

  const sourceMap = new Map();
  for (const l of leads) {
    const src = l.lead_source || 'Website';
    sourceMap.set(src, (sourceMap.get(src) || 0) + 1);
  }
  const leadsBySource = Array.from(sourceMap.entries())
    .map(([source, count]) => ({ source, count, percentage: safePct(count, totalLeads) }))
    .sort((a, b) => b.count - a.count);

  const dealsPipeline = DEAL_STAGES.map((stage) => {
    const matching = deals.filter((d) => d.pipeline_stage === stage);
    return {
      stage,
      count: matching.length,
      value: matching.reduce((s, d) => s + Number(d.deal_value || 0), 0),
    };
  });

  // Last 6 months rolling series
  const now = new Date();
  const monthlySeries = [];
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const y = dt.getFullYear();
    const m = dt.getMonth();
    const label = dt.toLocaleString('en-US', { month: 'short' });

    let rev = 0;
    let pipe = 0;
    let closed = 0;
    for (const d of deals) {
      const refDate = new Date(d.closed_at || d.created_at);
      if (refDate.getFullYear() === y && refDate.getMonth() === m) {
        pipe += Number(d.deal_value || 0);
        if (d.deal_status === 'Won') {
          rev += Number(d.deal_value || 0);
          closed += 1;
        }
      }
    }
    monthlySeries.push({ month: label, revenue: rev, pipeline: pipe, dealsClosed: closed });
  }

  let executivePerformance = [];
  if (effectiveScope === 'company' || effectiveScope === 'team') {
    const repQuery =
      effectiveScope === 'company'
        ? { role: 'Sales Executive', status: 'active' }
        : { manager_id: user._id, status: 'active' };
    const reps = await User.find(repQuery)
      .select('first_name last_name designation avatar_color')
      .lean();

    executivePerformance = await Promise.all(
      reps.map(async (rep) => {
        const [assigned, converted, wonRepDeals, targets] = await Promise.all([
          Lead.countDocuments({ is_deleted: false, assigned_to: rep._id }),
          Lead.countDocuments({ is_deleted: false, assigned_to: rep._id, lead_status: 'Converted' }),
          Deal.find({ is_deleted: false, assigned_to: rep._id, deal_status: 'Won' })
            .select('deal_value')
            .lean(),
          SalesTarget.find({ scope: 'Individual', assigned_user_id: rep._id })
            .select('target_amount')
            .lean(),
        ]);

        const revenue = wonRepDeals.reduce((s, d) => s + Number(d.deal_value || 0), 0);
        const target = targets.reduce((s, t) => s + Number(t.target_amount || 0), 0);

        return {
          id: String(rep._id),
          name: `${rep.first_name} ${rep.last_name}`,
          designation: rep.designation,
          avatar_color: rep.avatar_color,
          leadsAssigned: assigned,
          leadsConverted: converted,
          conversionRate: safePct(converted, assigned),
          dealsClosed: wonRepDeals.length,
          revenue,
          target,
          targetAchievement: safePct(revenue, target),
        };
      })
    );
    executivePerformance.sort((a, b) => b.revenue - a.revenue);
  }

  return {
    mode: effectiveScope,
    allowedScopes:
      user.role === 'Admin'
        ? ['company', 'team', 'personal', 'hr']
        : user.role === 'Manager'
          ? ['team', 'personal']
          : ['personal'],
    kpis: {
      totalLeads,
      newLeads,
      activeLeads,
      qualifiedLeads,
      convertedLeads,
      lostLeads,
      totalDeals,
      openDeals,
      wonDeals,
      lostDeals,
      totalRevenue,
      openPipelineValue,
      monthlyRevenue: current30dRevenue,
      previousMonthlyRevenue: prev30dRevenue,
      revenueGrowthPct,
      conversionRate,
      winRate,
      avgDealValue,
      targetAmount,
      targetAchievementPct: safePct(totalRevenue, targetAmount),
    },
    monthlySeries,
    leadsByStatus,
    leadsBySource,
    dealsPipeline,
    winLoss: [
      { name: 'Won', value: wonDeals },
      { name: 'Open', value: openDeals },
      { name: 'Lost', value: lostDeals },
    ],
    executivePerformance,
    recentLeads: recentLeadsDocs.map((l) => ({
      id: String(l._id),
      lead_code: l.lead_code,
      first_name: l.first_name,
      last_name: l.last_name,
      company_name: l.company_name,
      lead_status: l.lead_status,
      estimated_budget: l.estimated_budget,
      created_at: l.created_at,
      owner_name: l.assigned_to ? `${l.assigned_to.first_name} ${l.assigned_to.last_name}` : 'Unassigned',
    })),
    upcomingActivities: upcomingActsDocs.map((a) => ({
      id: String(a._id),
      activity_type: a.activity_type,
      title: a.title,
      due_date: a.due_date,
      status: a.status,
      priority: a.priority,
      owner_name: a.assigned_to ? `${a.assigned_to.first_name} ${a.assigned_to.last_name}` : 'Unassigned',
    })),
  };
}

export async function buildTvOverviewData() {
  const [settingsDocs, deals, leads, companyTarget, reps] = await Promise.all([
    CrmSetting.find().lean(),
    Deal.find({ is_deleted: false })
      .select('deal_status deal_value pipeline_stage assigned_to closed_at updated_at created_at')
      .lean(),
    Lead.find({ is_deleted: false }).select('lead_status').lean(),
    SalesTarget.findOne({ scope: 'Company', period: 'Yearly' }).sort({ start_date: -1 }).lean(),
    User.find({ role: 'Sales Executive', status: 'active' })
      .select('first_name last_name department')
      .lean(),
  ]);

  const settings = {};
  for (const s of settingsDocs) settings[s.key] = s.value;

  const d30 = Date.now() - 30 * 86400000;
  const wonDeals = deals.filter((d) => d.deal_status === 'Won');
  const openDeals = deals.filter((d) => d.deal_status === 'Open');
  const lostDeals = deals.filter((d) => d.deal_status === 'Lost');

  const totalRevenue = wonDeals.reduce((s, d) => s + Number(d.deal_value || 0), 0);
  const activePipeline = openDeals.reduce((s, d) => s + Number(d.deal_value || 0), 0);
  const monthRevenue = wonDeals
    .filter((d) => new Date(d.closed_at || d.updated_at || d.created_at).getTime() >= d30)
    .reduce((s, d) => s + Number(d.deal_value || 0), 0);

  const stageOrder = DEAL_STAGES.filter((s) => s !== 'Closed Lost');
  const pipeline = stageOrder.map((stage) => {
    const matching = deals.filter((d) => d.pipeline_stage === stage);
    return {
      stage,
      count: matching.length,
      value: matching.reduce((s, d) => s + Number(d.deal_value || 0), 0),
    };
  });

  const now = new Date();
  const revenueTrend = [];
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const matching = wonDeals.filter((d) => {
      const ref = new Date(d.closed_at || d.created_at);
      return ref.getFullYear() === dt.getFullYear() && ref.getMonth() === dt.getMonth();
    });
    revenueTrend.push({
      month: dt.toLocaleString('en-US', { month: 'short' }),
      revenue: matching.reduce((s, d) => s + Number(d.deal_value || 0), 0),
      deals: matching.length,
    });
  }

  // Privacy hardened: first name + last initial only (no emails, phones, or customer PII)
  const teamMomentum = (
    await Promise.all(
      reps.map(async (r) => {
        const repWon = wonDeals.filter((d) => String(d.assigned_to) === String(r._id));
        const revenue = repWon.reduce((s, d) => s + Number(d.deal_value || 0), 0);
        const targets = await SalesTarget.find({ scope: 'Individual', assigned_user_id: r._id })
          .select('target_amount')
          .lean();
        const targetSum = targets.reduce((s, t) => s + Number(t.target_amount || 0), 0);
        const lastInitial = r.last_name ? `${r.last_name[0]}.` : '';
        return {
          label: `${r.first_name} ${lastInitial}`.trim(),
          department: r.department || 'Sales',
          wonCount: repWon.length,
          revenue,
          attainmentPct: safePct(revenue, targetSum),
        };
      })
    )
  ).sort((a, b) => b.revenue - a.revenue);

  const targetAmt = companyTarget?.target_amount || 850000;
  const convertedLeads = leads.filter((l) => l.lead_status === 'Converted').length;

  return {
    title: settings.tv_display_title || 'Vantage Live Sales Floor Overview',
    companyName: settings.company_name || 'Vantage Technologies Inc.',
    refreshSeconds: Number(settings.tv_refresh_seconds) || 30,
    updatedAt: new Date().toISOString(),
    periodLabel: companyTarget?.period_label || `FY ${now.getFullYear()}`,
    metrics: {
      totalRevenue,
      monthRevenue,
      activePipeline,
      targetAmount: targetAmt,
      targetAchievementPct: safePct(totalRevenue, targetAmt),
      wonDeals: wonDeals.length,
      openDeals: openDeals.length,
      winRate: safePct(wonDeals.length, wonDeals.length + lostDeals.length),
      conversionRate: safePct(convertedLeads, leads.length),
      totalLeads: leads.length,
    },
    pipeline,
    revenueTrend,
    teamMomentum,
  };
}
