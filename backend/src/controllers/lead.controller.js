import crypto from 'crypto';
import mongoose from 'mongoose';
import {
  Activity,
  Customer,
  Deal,
  DealStageHistory,
  EmailLog,
  Lead,
  LeadAssignmentHistory,
  User,
} from '../models/index.js';
import { canAccessScopedRecord, getTeamUserIds } from '../middleware/auth.middleware.js';
import { createNotification, writeAuditLog } from '../services/audit.service.js';
import {
  calculateEngagementMetricsFromRecords,
  predictLeadConversionWithAi,
} from '../services/aiLeadScoring.service.js';
import { getScoringConfig, scoreSingleLead } from '../services/scoring.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildCsvDocument, escapeRegex } from '../utils/csv.js';
import { leadCreateSchema } from '../validators/lead.validator.js';

async function buildLeadScopeFilter(user) {
  if (user.role === 'Admin') return { is_deleted: false };
  if (user.role === 'Manager') {
    const teamIds = await getTeamUserIds(user.id);
    return {
      is_deleted: false,
      $or: [
        { assigned_manager: user._id },
        { assigned_to: { $in: teamIds } },
        { created_by: user._id },
      ],
    };
  }
  return {
    is_deleted: false,
    $or: [{ assigned_to: user._id }, { created_by: user._id }],
  };
}

function formatLeadItem(doc) {
  const owner = doc.assigned_to && typeof doc.assigned_to === 'object' ? doc.assigned_to : null;
  const manager =
    doc.assigned_manager && typeof doc.assigned_manager === 'object' ? doc.assigned_manager : null;

  return {
    ...doc,
    id: String(doc._id || doc.id),
    _id: undefined,
    assigned_to: owner ? String(owner._id) : doc.assigned_to ? String(doc.assigned_to) : null,
    assigned_manager: manager
      ? String(manager._id)
      : doc.assigned_manager
        ? String(doc.assigned_manager)
        : null,
    owner_name: owner ? `${owner.first_name} ${owner.last_name}` : 'Unassigned',
    owner_color: owner?.avatar_color || '#635BDB',
    manager_name: manager ? `${manager.first_name} ${manager.last_name}` : null,
  };
}

export const listLeads = asyncHandler(async (req, res) => {
  const scopeFilter = await buildLeadScopeFilter(req.user);
  const query = { ...scopeFilter };

  const search = String(req.query.search || '').trim();
  const status = String(req.query.status || '').trim();
  const source = String(req.query.source || '').trim();
  const priority = String(req.query.priority || '').trim();
  const tier = String(req.query.tier || '').trim();
  const assignedTo = String(req.query.assigned_to || '').trim();

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    query.$and = [
      ...(query.$and || []),
      {
        $or: [
          { first_name: regex },
          { last_name: regex },
          { company_name: regex },
          { email: regex },
          { lead_code: regex },
        ],
      },
    ];
  }
  if (status && status !== 'All') query.lead_status = status;
  if (source && source !== 'All') query.lead_source = source;
  if (priority && priority !== 'All') query.priority = priority;
  if (tier && ['Hot', 'Warm', 'Cold'].includes(tier)) query.score_tier = tier;
  if (assignedTo && assignedTo !== 'All' && mongoose.isValidObjectId(assignedTo)) {
    query.assigned_to = assignedTo;
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(5, Number(req.query.limit) || 12));
  const skip = (page - 1) * limit;

  const allowedSorts = [
    'created_at',
    'lead_score',
    'conversion_probability',
    'engagement_score',
    'estimated_budget',
    'company_name',
    'first_name',
    'lead_status',
  ];
  const sortField = allowedSorts.includes(String(req.query.sortBy))
    ? String(req.query.sortBy)
    : 'lead_score';
  const sortDir = String(req.query.sortDir || 'desc').toLowerCase() === 'asc' ? 1 : -1;

  const [total, docs, statusAgg] = await Promise.all([
    Lead.countDocuments(query),
    Lead.find(query)
      .sort({ [sortField]: sortDir, created_at: -1 })
      .skip(skip)
      .limit(limit)
      .populate('assigned_to', 'first_name last_name avatar_color')
      .populate('assigned_manager', 'first_name last_name')
      .lean(),
    Lead.aggregate([
      { $match: scopeFilter },
      { $group: { _id: '$lead_status', count: { $sum: 1 } } },
    ]),
  ]);

  const statusCounts = { All: 0 };
  for (const row of statusAgg) {
    statusCounts[row._id] = row.count;
    statusCounts.All += row.count;
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));
  return sendSuccess(
    res,
    {
      items: docs.map(formatLeadItem),
      total,
      page,
      limit,
      totalPages,
      statusCounts,
    },
    { pagination: { total, page, limit, totalPages } }
  );
});

export const exportLeadsCsv = asyncHandler(async (req, res) => {
  const scopeFilter = await buildLeadScopeFilter(req.user);
  const docs = await Lead.find(scopeFilter)
    .sort({ lead_score: -1, created_at: -1 })
    .populate('assigned_to', 'first_name last_name')
    .lean();

  const headers = [
    'Lead ID',
    'First Name',
    'Last Name',
    'Company',
    'Email',
    'Phone',
    'Source',
    'Status',
    'Priority',
    'Lead Score',
    'Score Tier',
    'Estimated Budget',
    'Service',
    'Owner',
    'Created At',
  ];

  const rows = docs.map((l) => [
    l.lead_code,
    l.first_name,
    l.last_name,
    l.company_name,
    l.email,
    l.phone,
    l.lead_source,
    l.lead_status,
    l.priority,
    l.lead_score,
    l.score_tier,
    l.estimated_budget,
    l.interested_service,
    l.assigned_to ? `${l.assigned_to.first_name} ${l.assigned_to.last_name}` : '',
    l.created_at?.toISOString?.() || '',
  ]);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="vantage_leads.csv"');
  return res.send(buildCsvDocument(headers, rows));
});

export const importLeads = asyncHandler(async (req, res) => {
  const records = req.body.leads || [];
  const user = req.user;
  let imported = 0;
  let skippedDuplicates = 0;

  for (const raw of records) {
    const parsed = leadCreateSchema.safeParse(raw);
    if (!parsed.success) continue;
    const d = parsed.data;

    const dup = await Lead.findOne({
      is_deleted: false,
      email: d.email.toLowerCase(),
      company_name: new RegExp(`^${escapeRegex(d.company_name)}$`, 'i'),
    })
      .select('_id')
      .lean();

    if (dup) {
      skippedDuplicates += 1;
      continue;
    }

    const ownerId =
      user.role === 'Sales Executive' || !d.assigned_to || !mongoose.isValidObjectId(d.assigned_to)
        ? user._id
        : d.assigned_to;
    const ownerDoc = await User.findById(ownerId).select('manager_id').lean();
    const leadCode = `LD-${Math.floor(3100 + Math.random() * 6800)}`;

    const created = await Lead.create({
      ...d,
      lead_code: leadCode,
      email: d.email.toLowerCase(),
      assigned_to: ownerId,
      assigned_manager: ownerDoc?.manager_id || (user.role === 'Manager' ? user._id : null),
      created_by: user._id,
      updated_by: user._id,
    });

    await LeadAssignmentHistory.create({
      lead_id: created._id,
      previous_owner_id: null,
      new_owner_id: ownerId,
      reassigned_by: user._id,
      reason: 'CSV import assignment',
    });

    await scoreSingleLead(created._id);
    imported += 1;
  }

  await writeAuditLog({
    userId: user._id,
    userName: `${user.first_name} ${user.last_name}`,
    userRole: user.role,
    action: 'IMPORT_LEADS',
    module: 'Leads',
    newValue: { imported, skippedDuplicates },
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { imported, skippedDuplicates }, { statusCode: 201 });
});

export const createLead = asyncHandler(async (req, res) => {
  const d = req.body;
  const user = req.user;

  const duplicate = await Lead.findOne({
    is_deleted: false,
    email: d.email.toLowerCase(),
    company_name: new RegExp(`^${escapeRegex(d.company_name)}$`, 'i'),
  })
    .select('lead_code company_name')
    .lean();

  if (duplicate && !d.allowDuplicate) {
    throw new AppError(
      `Duplicate lead detected (${duplicate.lead_code} for ${duplicate.company_name}).`,
      409
    );
  }

  let ownerId = user._id;
  if (d.assigned_to && user.permissions.includes('leads:assign')) {
    if (!mongoose.isValidObjectId(d.assigned_to)) {
      throw new AppError('Invalid assigned owner ID.', 400);
    }
    if (user.role === 'Manager') {
      const teamIds = await getTeamUserIds(user.id);
      if (!teamIds.includes(String(d.assigned_to))) {
        throw new AppError('Managers can only assign leads to their own sales team.', 403);
      }
    }
    ownerId = d.assigned_to;
  }

  const ownerDoc = await User.findById(ownerId).select('manager_id').lean();
  const managerId = ownerDoc?.manager_id || (user.role === 'Manager' ? user._id : null);
  const count = await Lead.countDocuments();
  const leadCode = `LD-${3001 + count + Math.floor(Math.random() * 90)}`;

  const created = await Lead.create({
    ...d,
    lead_code: leadCode,
    email: d.email.toLowerCase(),
    assigned_to: ownerId,
    assigned_manager: managerId,
    created_by: user._id,
    updated_by: user._id,
  });

  await LeadAssignmentHistory.create({
    lead_id: created._id,
    previous_owner_id: null,
    new_owner_id: ownerId,
    reassigned_by: user._id,
    reason: 'Initial lead assignment',
  });

  if (String(ownerId) !== user.id) {
    await createNotification({
      userId: ownerId,
      title: 'New Lead Assigned',
      message: `${user.first_name} ${user.last_name} assigned ${d.first_name} ${d.last_name} (${d.company_name}) to you.`,
      type: 'info',
      entityType: 'lead',
      entityId: created._id,
    });
  }

  await writeAuditLog({
    userId: user._id,
    userName: `${user.first_name} ${user.last_name}`,
    userRole: user.role,
    action: 'CREATE_LEAD',
    module: 'Leads',
    recordId: created._id,
    newValue: { lead_code: leadCode, company_name: d.company_name, assigned_to: String(ownerId) },
    ipAddress: req.ip || '',
  });

  const scored = await scoreSingleLead(created._id);
  return sendSuccess(res, scored?.lead?.toJSON() || created.toJSON(), { statusCode: 201 });
});

export const getLeadDetail = asyncHandler(async (req, res) => {
  const lead = await Lead.findOne({ _id: req.params.id, is_deleted: false })
    .populate('assigned_to', 'first_name last_name avatar_color')
    .populate('assigned_manager', 'first_name last_name')
    .lean();

  if (!lead) throw new AppError('Lead not found.', 404);
  if (!(await canAccessScopedRecord(req.user, lead))) {
    throw new AppError('You do not have permission to view this lead.', 403);
  }

  const [historyDocs, activityDocs, dealDocs, customerDoc, emailDocs, scoringConfig] =
    await Promise.all([
      LeadAssignmentHistory.find({ lead_id: lead._id })
        .sort({ reassigned_at: -1 })
        .populate('previous_owner_id', 'first_name last_name')
        .populate('new_owner_id', 'first_name last_name')
        .populate('reassigned_by', 'first_name last_name')
        .lean(),
      Activity.find({ lead_id: lead._id })
        .sort({ due_date: -1 })
        .populate('assigned_to', 'first_name last_name')
        .lean(),
      Deal.find({ lead_id: lead._id, is_deleted: false })
        .select('deal_code deal_title deal_value pipeline_stage deal_status expected_closing_date')
        .lean(),
      lead.customer_id
        ? Customer.findById(lead.customer_id)
            .select('customer_code company_name primary_contact_name primary_email')
            .lean()
        : null,
      EmailLog.find({ lead_id: lead._id })
        .sort({ sent_at: -1 })
        .populate('sent_by', 'first_name last_name avatar_color')
        .lean(),
      getScoringConfig(),
    ]);

  const engagementMetrics = calculateEngagementMetricsFromRecords(lead, emailDocs, activityDocs);

  return sendSuccess(res, {
    ...formatLeadItem(lead),
    engagement_score: engagementMetrics.engagement_score,
    engagementMetrics,
    scoreBreakdown: lead.score_breakdown || [],
    scoringConfig,
    assignmentHistory: historyDocs.map((h) => ({
      id: String(h._id),
      lead_id: String(h.lead_id),
      previous_owner_name: h.previous_owner_id
        ? `${h.previous_owner_id.first_name} ${h.previous_owner_id.last_name}`
        : null,
      new_owner_name: h.new_owner_id
        ? `${h.new_owner_id.first_name} ${h.new_owner_id.last_name}`
        : 'Unknown',
      reassigned_by_name: h.reassigned_by
        ? `${h.reassigned_by.first_name} ${h.reassigned_by.last_name}`
        : 'System',
      reason: h.reason,
      reassigned_at: h.reassigned_at,
    })),
    activities: activityDocs.map((a) => ({
      ...a,
      id: String(a._id),
      _id: undefined,
      owner_name: a.assigned_to ? `${a.assigned_to.first_name} ${a.assigned_to.last_name}` : '',
    })),
    relatedDeals: dealDocs.map((d) => ({ ...d, id: String(d._id), _id: undefined })),
    customer: customerDoc ? { ...customerDoc, id: String(customerDoc._id), _id: undefined } : null,
    emailLogs: emailDocs.map((e) => ({
      ...e,
      id: String(e._id),
      _id: undefined,
      sent_by_name: e.sent_by ? `${e.sent_by.first_name} ${e.sent_by.last_name}` : 'System',
      sent_by_color: e.sent_by?.avatar_color || '#635BDB',
    })),
  });
});

export const updateLead = asyncHandler(async (req, res) => {
  const existing = await Lead.findOne({ _id: req.params.id, is_deleted: false });
  if (!existing) throw new AppError('Lead not found.', 404);
  if (!(await canAccessScopedRecord(req.user, existing))) {
    throw new AppError('You do not have permission to edit this lead.', 403);
  }

  const user = req.user;
  const body = req.body;
  const previousOwner = existing.assigned_to ? String(existing.assigned_to) : null;
  const ownerChanged =
    typeof body.assigned_to === 'string' &&
    body.assigned_to.length > 0 &&
    body.assigned_to !== previousOwner;

  if (ownerChanged) {
    if (!user.permissions.includes('leads:assign')) {
      throw new AppError('You do not have permission to reassign leads.', 403);
    }
    if (!mongoose.isValidObjectId(body.assigned_to)) {
      throw new AppError('Invalid owner ID.', 400);
    }
    if (user.role === 'Manager') {
      const teamIds = await getTeamUserIds(user.id);
      if (!teamIds.includes(body.assigned_to)) {
        throw new AppError('Managers can only reassign leads within their team.', 403);
      }
    }
    const targetUser = await User.findOne({ _id: body.assigned_to, status: 'active' }).lean();
    if (!targetUser) {
      throw new AppError('Selected owner does not exist or is inactive.', 400);
    }
    existing.assigned_to = targetUser._id;
    existing.assigned_manager = targetUser.manager_id || existing.assigned_manager;
  }

  const prevStatus = existing.lead_status;
  const updatableFields = [
    'first_name',
    'last_name',
    'company_name',
    'email',
    'phone',
    'alternate_phone',
    'website',
    'industry',
    'designation',
    'country',
    'state',
    'city',
    'address',
    'lead_source',
    'lead_status',
    'priority',
    'estimated_budget',
    'interested_service',
    'expected_closing_date',
    'description',
    'next_follow_up_date',
    'tags',
  ];

  for (const field of updatableFields) {
    if (body[field] !== undefined) {
      existing[field] = field === 'email' ? String(body[field]).toLowerCase() : body[field];
    }
  }
  existing.updated_by = user._id;
  await existing.save();

  if (ownerChanged) {
    await LeadAssignmentHistory.create({
      lead_id: existing._id,
      previous_owner_id: previousOwner,
      new_owner_id: existing.assigned_to,
      reassigned_by: user._id,
      reason: body.reassign_reason || 'Owner reassigned',
    });

    await createNotification({
      userId: existing.assigned_to,
      title: 'Lead Reassigned to You',
      message: `${existing.first_name} ${existing.last_name} (${existing.company_name}) was reassigned to you by ${user.first_name} ${user.last_name}.`,
      type: 'info',
      entityType: 'lead',
      entityId: existing._id,
    });
  }

  await writeAuditLog({
    userId: user._id,
    userName: `${user.first_name} ${user.last_name}`,
    userRole: user.role,
    action: ownerChanged ? 'REASSIGN_LEAD' : 'UPDATE_LEAD',
    module: 'Leads',
    recordId: existing._id,
    previousValue: { lead_status: prevStatus, assigned_to: previousOwner },
    newValue: { lead_status: existing.lead_status, assigned_to: String(existing.assigned_to) },
    ipAddress: req.ip || '',
  });

  const scored = await scoreSingleLead(existing._id);
  return sendSuccess(res, scored?.lead?.toJSON() || existing.toJSON());
});

export const rescoreLead = asyncHandler(async (req, res) => {
  const existing = await Lead.findOne({ _id: req.params.id, is_deleted: false });
  if (!existing) throw new AppError('Lead not found.', 404);
  if (!(await canAccessScopedRecord(req.user, existing))) {
    throw new AppError('You do not have permission to score this lead.', 403);
  }

  const evaluation = await scoreSingleLead(existing._id);
  return sendSuccess(res, {
    lead_score: evaluation.score,
    score_tier: evaluation.tier,
    engagement_score: evaluation.engagementMetrics?.engagement_score ?? evaluation.lead.engagement_score ?? 0,
    engagementMetrics: evaluation.engagementMetrics,
    priority: evaluation.lead.priority,
    last_scored_at: evaluation.lead.last_scored_at,
    scoreBreakdown: evaluation.breakdown,
    scoringConfig: evaluation.config,
  });
});

export const predictLeadConversion = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new AppError('Invalid lead ID.', 400);
  }
  const existing = await Lead.findOne({ _id: req.params.id, is_deleted: false });
  if (!existing) throw new AppError('Lead not found.', 404);
  if (!(await canAccessScopedRecord(req.user, existing))) {
    throw new AppError('You do not have permission to predict conversion for this lead.', 403);
  }

  const result = await predictLeadConversionWithAi(existing._id, req.user, req.ip || '');
  return sendSuccess(res, result);
});

export const predictLeadsConversionBatch = asyncHandler(async (req, res) => {
  const { leadIds } = req.body;
  const uniqueIds = [...new Set(leadIds)].filter((id) => mongoose.isValidObjectId(id));
  if (uniqueIds.length === 0) {
    throw new AppError('Provide at least one valid lead ID.', 400);
  }

  const leads = await Lead.find({ _id: { $in: uniqueIds }, is_deleted: false });
  const authorized = [];
  for (const lead of leads) {
    if (await canAccessScopedRecord(req.user, lead)) {
      authorized.push(lead);
    }
  }

  if (authorized.length === 0) {
    throw new AppError('No authorized leads found for AI prediction.', 403);
  }

  const items = [];
  const errors = [];

  for (const lead of authorized) {
    try {
      const resItem = await predictLeadConversionWithAi(lead._id, req.user, req.ip || '');
      items.push(resItem);
    } catch (err) {
      if (err?.code === 'AI_KEY_MISSING' || err?.statusCode === 503 || err?.statusCode === 429) {
        throw err;
      }
      errors.push({ lead_id: String(lead._id), error: err?.message || 'Prediction failed' });
    }
  }

  return sendSuccess(res, {
    succeeded: items.length,
    failed: errors.length,
    items,
    errors,
  });
});

export const addLeadNote = asyncHandler(async (req, res) => {
  const existing = await Lead.findOne({ _id: req.params.id, is_deleted: false });
  if (!existing) throw new AppError('Lead not found.', 404);
  if (!(await canAccessScopedRecord(req.user, existing))) {
    throw new AppError('Access denied.', 403);
  }

  const note = {
    id: `note_${crypto.randomBytes(6).toString('hex')}`,
    text: req.body.text,
    author: `${req.user.first_name} ${req.user.last_name}`,
    created_at: new Date().toISOString(),
  };

  existing.notes.unshift(note);
  existing.updated_by = req.user._id;
  await existing.save();

  return sendSuccess(res, note, { statusCode: 201 });
});

export const convertLeadToDeal = asyncHandler(async (req, res) => {
  const lead = await Lead.findOne({ _id: req.params.id, is_deleted: false });
  if (!lead) throw new AppError('Lead not found.', 404);
  if (!(await canAccessScopedRecord(req.user, lead))) {
    throw new AppError('You do not have permission to convert this lead.', 403);
  }
  if (lead.lead_status === 'Converted' && lead.converted_deal_id) {
    throw new AppError('This lead has already been converted into a deal.', 409);
  }

  const user = req.user;
  const normalizedCompany = lead.company_name.trim().toLowerCase();
  const normalizedEmail = lead.email.trim().toLowerCase();

  // Deduplicated Customer lookup/creation (compound unique index guarantees zero duplicates)
  let customer = await Customer.findOne({
    normalized_company: normalizedCompany,
    primary_email: normalizedEmail,
  });
  let reusedExistingCustomer = Boolean(customer);

  if (!customer) {
    const custCount = await Customer.countDocuments();
    customer = await Customer.create({
      customer_code: `CUS-${2001 + custCount + Math.floor(Math.random() * 90)}`,
      company_name: lead.company_name,
      normalized_company: normalizedCompany,
      primary_contact_name: `${lead.first_name} ${lead.last_name}`,
      primary_email: normalizedEmail,
      phone: lead.phone,
      industry: lead.industry,
      website: lead.website,
      city: lead.city,
      country: lead.country,
      created_from_lead_id: lead._id,
    });
  }

  const dealCount = await Deal.countDocuments();
  const dealCode = `DL-${4001 + dealCount + Math.floor(Math.random() * 90)}`;
  const pipelineStage = req.body.pipeline_stage || 'Qualification';

  const deal = await Deal.create({
    deal_code: dealCode,
    deal_title:
      req.body.deal_title ||
      `${lead.company_name} — ${lead.interested_service || 'Enterprise Deal'}`,
    lead_id: lead._id,
    customer_id: customer._id,
    company_name: customer.company_name,
    contact_person: `${lead.first_name} ${lead.last_name}`,
    deal_value: req.body.deal_value ?? lead.estimated_budget ?? 0,
    pipeline_stage: pipelineStage,
    deal_status: 'Open',
    health_status: 'On Track',
    probability: 30,
    expected_closing_date: req.body.expected_closing_date || lead.expected_closing_date || '',
    assigned_to: lead.assigned_to || user._id,
    assigned_manager: lead.assigned_manager || user.manager_id,
    product_service: lead.interested_service || 'Enterprise Suite',
    priority: lead.priority,
    description: lead.description,
    created_by: user._id,
    updated_by: user._id,
  });

  await DealStageHistory.create({
    deal_id: deal._id,
    from_stage: null,
    to_stage: pipelineStage,
    changed_by: user._id,
  });

  lead.lead_status = 'Converted';
  lead.customer_id = customer._id;
  lead.converted_deal_id = deal._id;
  lead.updated_by = user._id;
  await lead.save();

  await writeAuditLog({
    userId: user._id,
    userName: `${user.first_name} ${user.last_name}`,
    userRole: user.role,
    action: 'CONVERT_LEAD_TO_DEAL',
    module: 'Leads',
    recordId: lead._id,
    newValue: {
      dealId: String(deal._id),
      customerId: String(customer._id),
      reusedExistingCustomer,
    },
    ipAddress: req.ip || '',
  });

  return sendSuccess(
    res,
    {
      message: reusedExistingCustomer
        ? `Lead converted to deal ${dealCode} and linked to existing customer ${customer.customer_code} (no duplicate created).`
        : `Lead converted to deal ${dealCode} and new customer record ${customer.customer_code} created.`,
      dealId: String(deal._id),
      dealCode,
      customer: customer.toJSON(),
      reusedExistingCustomer,
    },
    { statusCode: 201 }
  );
});

export const bulkDeleteLeads = asyncHandler(async (req, res) => {
  const validIds = req.body.ids.filter((id) => mongoose.isValidObjectId(id));
  if (validIds.length === 0) throw new AppError('No valid lead IDs supplied.', 400);

  const scopeFilter = await buildLeadScopeFilter(req.user);
  const result = await Lead.updateMany(
    { ...scopeFilter, _id: { $in: validIds } },
    { $set: { is_deleted: true, updated_by: req.user._id } }
  );

  await writeAuditLog({
    userId: req.user._id,
    userName: `${req.user.first_name} ${req.user.last_name}`,
    userRole: req.user.role,
    action: 'BULK_DELETE_LEADS',
    module: 'Leads',
    newValue: { count: result.modifiedCount },
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { deleted: result.modifiedCount });
});

export const deleteLead = asyncHandler(async (req, res) => {
  const existing = await Lead.findOne({ _id: req.params.id, is_deleted: false });
  if (!existing) throw new AppError('Lead not found.', 404);
  if (!(await canAccessScopedRecord(req.user, existing))) {
    throw new AppError('Access denied.', 403);
  }

  existing.is_deleted = true;
  existing.updated_by = req.user._id;
  await existing.save();

  await writeAuditLog({
    userId: req.user._id,
    userName: `${req.user.first_name} ${req.user.last_name}`,
    userRole: req.user.role,
    action: 'DELETE_LEAD',
    module: 'Leads',
    recordId: existing._id,
    previousValue: { lead_code: existing.lead_code, company_name: existing.company_name },
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { deleted: true });
});
