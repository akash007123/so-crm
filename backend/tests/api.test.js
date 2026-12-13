import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { DEFAULT_SCORING_RULES } from '../src/constants/scoring.js';
import { sanitizeLayoutForScope } from '../src/controllers/analytics.controller.js';
import { interpolateEmailTemplate } from '../src/controllers/email.controller.js';
import * as models from '../src/models/index.js';
import { evaluateLeadAgainstRules } from '../src/services/scoring.service.js';
import { sanitizeCsvCell } from '../src/utils/csv.js';
import { sanitizeNoSqlPayload } from '../src/utils/sanitize.js';

const app = createApp();

describe('Vantage CRM Standalone Express + MongoDB Backend', () => {
  describe('HTTP App, Health Check & Security Middleware', () => {
    it('GET /api/v1/health returns 200 OK with structured envelope and Helmet headers', async () => {
      const res = await request(app).get('/api/v1/health');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.status, 'ok');
      assert.equal(res.body.data.service, 'vantage-crm-backend');
      assert.equal(res.headers['x-content-type-options'], 'nosniff');
    });

    it('rejects unauthenticated access to protected CRM routes with 401', async () => {
      const endpoints = [
        '/api/v1/leads',
        '/api/v1/deals',
        '/api/v1/employees',
        '/api/v1/dashboard/overview',
        '/api/v1/dashboard/tv-overview',
        '/api/v1/admin/users',
        '/api/v1/admin/scoring-rules',
        '/api/v1/ai/health',
        '/api/v1/ai/conversations',
        '/api/v1/ai/admin/config',
      ];
      for (const path of endpoints) {
        const res = await request(app).get(path);
        assert.equal(res.status, 401, `Expected 401 for ${path}`);
        assert.equal(res.body.success, false);
      }
    });

    it('enforces CSRF header X-Requested-With on refresh and logout endpoints', async () => {
      const refreshRes = await request(app).post('/api/v1/auth/refresh');
      assert.equal(refreshRes.status, 403);
      assert.match(refreshRes.body.error, /CSRF/i);

      const logoutRes = await request(app).post('/api/v1/auth/logout');
      assert.equal(logoutRes.status, 403);
    });

    it('validates login & registration payloads strictly via Zod (400 on invalid input)', async () => {
      const badLogin = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'not-an-email', password: '' });
      assert.equal(badLogin.status, 400);
      assert.equal(badLogin.body.success, false);

      const weakRegister = await request(app)
        .post('/api/v1/auth/register')
        .send({ firstName: 'A', lastName: 'B', email: 'a@b.com', password: '123' });
      assert.equal(weakRegister.status, 400);
      assert.match(weakRegister.body.error, /at least 8/i);
    });

    it('returns neutral non-enumerating 200 response for forgot-password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'unknown@company.io' });
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.match(res.body.data.message, /If an active internal account exists/i);
    });

    it('blocks disallowed CORS origins with 403', async () => {
      const res = await request(app)
        .get('/api/v1/health')
        .set('Origin', 'https://malicious-site.example');
      assert.equal(res.status, 403);
    });

    it('returns structured 404 for unknown API routes', async () => {
      const res = await request(app).get('/api/v1/does-not-exist');
      assert.equal(res.status, 404);
      assert.equal(res.body.success, false);
    });

    it('validates public inquiry payloads via Zod and rejects honeypot spam with 400', async () => {
      const invalidRes = await request(app)
        .post('/api/v1/public/inquiries')
        .send({ fullName: 'A', email: 'bad-email', message: 'short' });
      assert.equal(invalidRes.status, 400);
      assert.equal(invalidRes.body.success, false);

      const spamRes = await request(app).post('/api/v1/public/inquiries').send({
        fullName: 'Bot User',
        email: 'bot@example.com',
        message: 'Automated spam message body with sufficient length.',
        website: 'https://spam-link.example',
      });
      assert.equal(spamRes.status, 400);
      assert.equal(spamRes.body.success, false);

      const forgotSpam = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'bot@example.com', website: 'https://spam.example' });
      assert.equal(forgotSpam.status, 400);
    });
  });

  describe('Security Utilities & Sanitizers', () => {
    it('strips NoSQL operator keys ($ne, $gt, dotted paths, __proto__)', () => {
      const dirty = {
        email: { $ne: null },
        'profile.role': 'Admin',
        safe: 'hello',
        nested: { $where: '1==1', ok: true },
      };
      const clean = sanitizeNoSqlPayload(dirty);
      assert.deepEqual(clean, { email: {}, safe: 'hello', nested: { ok: true } });
    });

    it('neutralizes CSV formula injection payloads (=, +, -, @)', () => {
      assert.equal(sanitizeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
      assert.equal(sanitizeCsvCell('+1+1'), `"'` + `+1+1"`);
      assert.equal(sanitizeCsvCell('Normal Corp'), '"Normal Corp"');
    });
  });

  describe('Mongoose Models & Domain Services', () => {
    it('exports all 26 compiled Mongoose models including AI Assistant collections', () => {
      const modelNames = Object.keys(models);
      assert.equal(modelNames.length, 26);
      assert.ok(modelNames.includes('User'));
      assert.ok(modelNames.includes('Lead'));
      assert.ok(modelNames.includes('Customer'));
      assert.ok(modelNames.includes('Deal'));
      assert.ok(modelNames.includes('LeadScoringRule'));
      assert.ok(modelNames.includes('UserDashboardLayout'));
      assert.ok(modelNames.includes('Inquiry'));
      assert.ok(modelNames.includes('AIKnowledgeDocument'));
      assert.ok(modelNames.includes('AIKnowledgeChunk'));
      assert.ok(modelNames.includes('AIConversation'));
      assert.ok(modelNames.includes('AIMessage'));
      assert.ok(modelNames.includes('AIUsageLog'));
    });

    it('evaluates automated lead scoring rules accurately across Hot, Warm, and Lost leads', () => {
      const config = { enabled: true, hotThreshold: 70, warmThreshold: 40, autoSyncPriority: false };

      const hotEval = evaluateLeadAgainstRules(
        {
          estimated_budget: 150000,
          designation: 'VP of Engineering',
          lead_source: 'Referral',
          lead_status: 'Negotiation',
          phone: '+1 415 555 0100',
        },
        { emailCount: 2, inboundEmailCount: 1, activityCount: 2 },
        DEFAULT_SCORING_RULES,
        config
      );
      assert.equal(hotEval.score, 100);
      assert.equal(hotEval.tier, 'Hot');
      assert.ok(hotEval.breakdown.length >= 6);

      const lostEval = evaluateLeadAgainstRules(
        {
          estimated_budget: 10000,
          designation: 'Analyst',
          lead_source: 'Cold Outreach',
          lead_status: 'Lost',
          phone: '',
        },
        { emailCount: 0, inboundEmailCount: 0, activityCount: 0 },
        DEFAULT_SCORING_RULES,
        config
      );
      assert.equal(lostEval.score, 0);
      assert.equal(lostEval.tier, 'Cold');
    });

    it('interpolates email template merge variables cleanly', () => {
      const rendered = interpolateEmailTemplate(
        'Hi {{first_name}} at {{ company_name }} — {{interested_service}}',
        { first_name: 'Sarah', company_name: 'Meridian', interested_service: 'Cloud CRM' }
      );
      assert.equal(rendered, 'Hi Sarah at Meridian — Cloud CRM');
    });

    it('sanitizes and whitelists user dashboard layouts per scope', () => {
      const clean = sanitizeLayoutForScope('sales', {
        kpiOrder: ['kpi_won_revenue', 'injected_malicious_id'],
        hiddenKpis: ['kpi_open_deals', 'fake_id'],
        widgetOrder: ['w_recent_leads'],
        hiddenWidgets: [],
        widgetSpans: { w_recent_leads: '12', w_leads_status: '999' },
      });
      assert.equal(clean.kpiOrder[0], 'kpi_won_revenue');
      assert.ok(!clean.kpiOrder.includes('injected_malicious_id'));
      assert.deepEqual(clean.hiddenKpis, ['kpi_open_deals']);
      assert.deepEqual(clean.widgetSpans, { w_recent_leads: '12' });
    });
  });
});
