import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  Database,
  Kanban,
  LayoutDashboard,
  Mail,
  MapPin,
  Monitor,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { FaqAccordion } from '../components/public/FaqAccordion';
import {
  GUIDE_ARTICLE_LIST,
  HOME_FAQ_ITEMS,
  MASTER_FAQ_ITEMS,
  REGIONAL_ROUTE_LIST,
} from '../data/crmContentData';
import { trackFormConversion } from '../utils/analytics';

const CORE_CAPABILITY_MODULES = [
  {
    id: 'lead-management',
    icon: Zap,
    title: 'Complete Lead Management Software',
    summary:
      'Capture leads manually or via CSV, assign single-owner accountability with immutable reassignment history, and prioritize prospects using an automated 0–100 rule-based lead scoring engine across Intent, Firmographic, Engagement, Behavioral, and Negative criteria.',
  },
  {
    id: 'sales-pipeline',
    icon: Kanban,
    title: 'Sales Pipeline & Deal Management',
    summary:
      'Run a 7-stage drag-and-drop Kanban sales pipeline from Qualification through Proposal, Negotiation, Closed Won, and Closed Lost—complete with automatic stage probability defaults, stage transition history, and weighted revenue visibility.',
  },
  {
    id: 'customer-management',
    icon: Building2,
    title: 'Customer Relationship Management',
    summary:
      'Maintain one clean, deduplicated Customer Database. Converting a qualified lead automatically checks normalized company and email indexes in MongoDB so repeat deals, contacts, and communication histories link to the same customer profile.',
  },
  {
    id: 'team-management',
    icon: Users,
    title: 'Sales Team & Employee Management',
    summary:
      'Coordinate Admin, Manager, Sales Executive, and HR roles in one workspace. Managers monitor direct-report pipelines and monthly quotas while HR manages employee onboarding and directories strictly isolated from commercial sales revenue.',
  },
  {
    id: 'sales-dashboard',
    icon: LayoutDashboard,
    title: 'Sales Dashboard & Real-Time Analytics',
    summary:
      'Give every stakeholder a role-scoped Company, Team, Personal, or HR dashboard. Users reorder metric cards and charts via drag and drop (saved in MongoDB), track lead source analytics, and display PII-redacted Office TV sales screens.',
  },
  {
    id: 'sales-automation',
    icon: Mail,
    title: 'Sales Automation & Follow-Up Management',
    summary:
      'Automate repetitive sales workflows with live rule-based lead scoring recalculations, merge-variable email templates ({{first_name}}, {{company_name}}, {{estimated_budget}}), per-lead inbound/outbound email logs, and activity reminders.',
  },
];

const ROLE_COMPARISON_ROWS = [
  {
    role: 'Admin',
    dashboardScope: 'Company-wide, Team, Personal, Office TV',
    dataAccess:
      'All leads, customers, deals, sales targets, employees, audit logs, scoring rules, and user administration',
    isolationControl: 'Controls invitations, 37-rule RBAC permission matrix, and pending account approvals',
  },
  {
    role: 'Manager',
    dashboardScope: 'Team & Personal dashboards, Office TV',
    dataAccess: 'Own and direct-report leads, deals, activities, email history, and team sales targets',
    isolationControl: 'Scoped to reporting hierarchy; cannot alter global roles or system security settings',
  },
  {
    role: 'Sales Executive',
    dashboardScope: 'Personal sales dashboard',
    dataAccess: 'Assigned leads, owned deals, personal follow-ups, email templates, and individual quotas',
    isolationControl: 'Cannot view or mutate other executives’ leads, deals, or HR employee records',
  },
  {
    role: 'HR',
    dashboardScope: 'Dedicated HR & Workforce dashboard',
    dataAccess: 'Employee directory, onboarding stages, departments, and headcount metrics',
    isolationControl: 'Strictly isolated from customer records, revenue figures, leads, and deal pipelines',
  },
];

const TARGET_INDUSTRIES = [
  {
    name: 'IT & Software Companies',
    detail: 'Track multi-stage B2B project RFPs, technical discovery calls, repeat retainers, and developer-friendly MongoDB data ownership.',
  },
  {
    name: 'Marketing & Digital Agencies',
    detail: 'Monitor lead source ROI, prioritize high-budget retainers with 0–100 scoring rules, and standardize proposal follow-up templates.',
  },
  {
    name: 'Startups & Growing SMEs',
    detail: 'Replace fragile Excel sheets with structured lead tracking, visual Kanban deals, and role-scoped visibility as teams expand.',
  },
  {
    name: 'B2B, B2C & Service Businesses',
    detail: 'Unify customer history, call/meeting follow-up logs, and executive sales targets across regional and corporate teams.',
  },
];

function SpaLink({
  href,
  onNavigate,
  className,
  children,
}: {
  href: string;
  onNavigate: (path: string) => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        onNavigate(href);
      }}
      className={className}
    >
      {children}
    </a>
  );
}

export function PublicHomePage({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <div>
      {/* 1. Hero — Introduction to SoSapient CRM */}
      <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <p className="text-xs font-semibold tracking-wider text-[#635BDB] dark:text-[#A5B4FC]">
              SOSAPIENT CRM · SALES CRM &amp; LEAD MANAGEMENT SOFTWARE IN INDIA
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.14]">
              SoSapient CRM – Smart Sales CRM and Lead Management Software
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              <strong>SoSapient CRM</strong> is a cloud-ready sales management and customer relationship management software platform built for growing businesses in India. Centralize lead tracking, automated 0–100 rule-based lead scoring, deduplicated customer profiles, 7-stage Kanban deal pipelines, email templates, employee onboarding, and customizable role-based dashboards in one secure workspace.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <SpaLink
                href="/contact"
                onNavigate={onNavigate}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-sm font-semibold transition-colors"
              >
                <span>Request a Live CRM Demo</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </SpaLink>
              <SpaLink
                href="/features"
                onNavigate={onNavigate}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#635BDB] text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors"
              >
                <span>Explore CRM Features &amp; RBAC</span>
              </SpaLink>
              <SpaLink
                href="/login"
                onNavigate={onNavigate}
                className="inline-flex items-center gap-2 px-3 py-3 rounded-lg text-sm font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline"
              >
                <span>Workspace Sign In</span>
              </SpaLink>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] p-6 space-y-4">
              <h2 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
                Built for Real Sales Discipline — Out of the Box
              </h2>
              <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Lead assignment tracking with immutable owner transfer history</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Automated 0–100 rule-based lead scoring with Hot, Warm &amp; Cold tiers</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Deduplicated lead-to-deal conversion linked to normalized Customers</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>4-role backend RBAC separating Admin, Manager, Sales Executive, and HR</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Customizable drag-and-drop dashboards &amp; PII-redacted Office TV mode</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 2 & 3. What Is Sales CRM Software? + Why Businesses Need CRM Software (AEO Core Block) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-2 gap-6">
        <article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-7 space-y-3">
          <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
            What Is Sales CRM Software?
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Sales CRM (Customer Relationship Management) software is a centralized business platform that organizes every sales lead, customer profile, follow-up task, email thread, and deal stage in one structured database. Instead of juggling spreadsheets and private inboxes, teams share one live source of truth from first inquiry to closed revenue.
          </p>
          <p className="text-xs sm:text-sm pt-1">
            <SpaLink
              href="/guides/what-is-sales-crm-software"
              onNavigate={onNavigate}
              className="font-semibold text-[#635BDB] dark:text-[#A5B4FC] hover:underline"
            >
              Read our complete guide: What Is Sales CRM Software? →
            </SpaLink>
          </p>
        </article>

        <article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-7 space-y-3">
          <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
            Why Do Growing Businesses Need CRM Software?
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            When sales teams scale past spreadsheets, missed follow-ups, duplicate customer accounts, and invisible deal stages quietly erode revenue. A structured business CRM software system enforces clear lead ownership, speeds up prospect response times, protects customer history when staff rotate, and gives managers live visibility into sales targets and conversion rates.
          </p>
          <p className="text-xs sm:text-sm pt-1">
            <SpaLink
              href="/guides/how-to-manage-sales-leads-efficiently"
              onNavigate={onNavigate}
              className="font-semibold text-[#635BDB] dark:text-[#A5B4FC] hover:underline"
            >
              Learn how to manage sales leads efficiently →
            </SpaLink>
          </p>
        </article>
      </section>

      {/* 4–10. Complete Capabilities Grid (Lead, Pipeline, Customer, Team, Dashboard, Automation) */}
      <section className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-8">
          <div className="max-w-3xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-slate-100">
              Complete Sales CRM, Lead Tracking &amp; Pipeline Management Capabilities
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Every module in SoSapient CRM runs on one unified Node.js, Express, and MongoDB architecture so leads, deals, emails, targets, and analytics stay synchronized in real time.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {CORE_CAPABILITY_MODULES.map((cap) => {
              const Icon = cap.icon;
              return (
                <article
                  key={cap.id}
                  id={cap.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] p-6 space-y-3"
                >
                  <div className="h-9 w-9 rounded-lg bg-[#635BDB]/10 dark:bg-[#635BDB]/20 text-[#635BDB] dark:text-[#A5B4FC] flex items-center justify-center">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
                    {cap.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {cap.summary}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Role-Based Access Control Matrix */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-6">
        <div className="max-w-3xl space-y-2">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-slate-100">
            How Does Role-Based Access Control Protect Company CRM Data?
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
            SoSapient CRM enforces 37 granular backend permissions across four roles so multi-user sales and HR teams collaborate safely without exposing unauthorized client or revenue records.
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800">
                <th className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">Role</th>
                <th className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">Dashboard Scope</th>
                <th className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">Authorized Data</th>
                <th className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">Backend Isolation Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {ROLE_COMPARISON_ROWS.map((row) => (
                <tr key={row.role} className="bg-white dark:bg-[#111827]">
                  <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {row.role}
                  </td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">{row.dashboardScope}</td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">{row.dataAccess}</td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">{row.isolationControl}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 11 & 12. Who Can Use SoSapient CRM? + Benefits for Growing Businesses */}
      <section id="who-can-use" className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-8">
          <div className="max-w-3xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-slate-100">
              Who Can Use SoSapient CRM?
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Designed for sales teams, IT companies, software firms, marketing agencies, startups, SMEs, and corporate teams seeking customizable CRM software with lead tracking, sales analytics, and employee management.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {TARGET_INDUSTRIES.map((ind) => (
              <article
                key={ind.name}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] p-5 space-y-2"
              >
                <div className="flex items-center gap-2 text-[#635BDB] dark:text-[#A5B4FC]">
                  <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
                    {ind.name}
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {ind.detail}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 13. SoSapient CRM for Businesses in India & Madhya Pradesh */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-6">
        <div className="max-w-3xl space-y-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#635BDB] dark:text-[#A5B4FC]">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>REGIONAL COVERAGE · INDIA &amp; MADHYA PRADESH</span>
          </p>
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-slate-100">
            SoSapient CRM for Businesses Across India &amp; Madhya Pradesh
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Whether your team sells nationwide or coordinates regional B2B pipelines across Madhya Pradesh—including Indore, Bhopal, Ujjain, and Dewas—explore dedicated regional workflow guides below.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {REGIONAL_ROUTE_LIST.map((region) => (
            <SpaLink
              key={region.slug}
              href={region.slug}
              onNavigate={onNavigate}
              className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-[#635BDB] p-5 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="space-y-1">
                <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#635BDB] dark:group-hover:text-[#A5B4FC]">
                  CRM Software in {region.regionName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                  {region.directAnswer}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-[#635BDB] shrink-0" aria-hidden="true" />
            </SpaLink>
          ))}
        </div>
      </section>

      {/* Supporting CRM Guides Preview */}
      <section className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#635BDB] dark:text-[#A5B4FC]">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>EDUCATIONAL CRM GUIDES</span>
              </p>
              <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
                Practical Playbooks on Lead Tracking &amp; Pipeline Management
              </h2>
            </div>
            <SpaLink
              href="/guides"
              onNavigate={onNavigate}
              className="text-xs sm:text-sm font-semibold text-[#635BDB] dark:text-[#A5B4FC] hover:underline whitespace-nowrap"
            >
              Browse all CRM guides →
            </SpaLink>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {GUIDE_ARTICLE_LIST.map((guide) => (
              <SpaLink
                key={guide.slug}
                href={guide.slug}
                onNavigate={onNavigate}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] hover:border-[#635BDB] p-5 space-y-2 transition-colors"
              >
                <p className="text-[11px] font-semibold text-[#635BDB] dark:text-[#A5B4FC]">
                  {guide.category}
                </p>
                <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100 leading-snug">
                  {guide.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{guide.readingTime}</p>
              </SpaLink>
            ))}
          </div>
        </div>
      </section>

      {/* 14. Frequently Asked Questions — Interactive Accessible Accordion (Matched 1:1 with Validated FAQPage JSON-LD) */}
      <section aria-labelledby="home-faq-heading" className="max-w-4xl mx-auto px-4 sm:px-6 py-14 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h2
              id="home-faq-heading"
              className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-slate-100"
            >
              Frequently Asked Questions About SoSapient CRM
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Direct, transparent answers grounded in our live implementation.
            </p>
          </div>
          <SpaLink
            href="/faq"
            onNavigate={onNavigate}
            className="text-xs sm:text-sm font-semibold text-[#635BDB] dark:text-[#A5B4FC] hover:underline whitespace-nowrap"
          >
            View all 12 FAQs →
          </SpaLink>
        </div>

        <FaqAccordion
          items={HOME_FAQ_ITEMS}
          headingLevel="h3"
          defaultOpenIndices={[0]}
          allowMultiple
          showExpandCollapseAll
          ariaLabel="SoSapient CRM homepage frequently asked questions"
        />
      </section>

      {/* Real Reviews Placeholder Section (Strict zero-fabrication policy) */}
      <section className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-5">
          <div className="max-w-2xl space-y-1.5">
            <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
              Customer &amp; Team Feedback
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Verified customer testimonials will be published here once collected with written permission.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B1120] p-5 space-y-2"
              >
                <p className="text-xs font-mono font-semibold text-[#635BDB] dark:text-[#A5B4FC]">
                  [REAL CUSTOMER REVIEW TO BE ADDED]
                </p>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Placeholder slot #{slot}: Replace with an authentic, verified customer testimonial before publishing reviews.
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 15. Request a Demo / Contact Sales CTA */}
      <section className="border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
              Ready to streamline leads, pipelines, and team targets with SoSapient CRM?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Schedule a live CRM walkthrough or speak with SoSapient sales about deploying for your team in India.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <SpaLink
              href="/features"
              onNavigate={onNavigate}
              className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BDB]"
            >
              Inspect Technical Features
            </SpaLink>
            <SpaLink
              href="/contact"
              onNavigate={onNavigate}
              className="px-5 py-2.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-sm font-semibold"
            >
              Request a CRM Demo
            </SpaLink>
          </div>
        </div>
      </section>
    </div>
  );
}

export function PublicFeaturesPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-12">
      <header className="max-w-3xl space-y-4">
        <p className="text-xs font-semibold tracking-wider text-[#635BDB] dark:text-[#A5B4FC]">
          PLATFORM CAPABILITIES &amp; TECHNICAL ARCHITECTURE
        </p>
        <h1 className="text-3xl sm:text-4xl font-display font-bold text-slate-900 dark:text-slate-100">
          SoSapient CRM Features: Lead Scoring, Kanban Pipeline, Analytics &amp; RBAC
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          SoSapient CRM pairs a responsive React + TypeScript interface with an Express.js + MongoDB REST API. Every sales module—from automated lead scoring and deduplicated customers to customizable dashboards and audit logs—runs against structured Mongoose schemas with backend role enforcement.
        </p>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <article id="lead-management" className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3">
          <div className="flex items-center gap-2.5 text-[#635BDB] dark:text-[#A5B4FC]">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
              How Does Automated Rule-Based Lead Scoring Prioritize Prospects?
            </h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Administrators manage scoring rules across five categories (Intent, Firmographic, Engagement, Behavioral, and Negative). Whenever a lead is created, edited, emailed, or receives a logged activity, the backend recalculates its 0–100 score, classifies it as Hot, Warm, or Cold using configurable thresholds, and displays the exact rule breakdown inside the lead profile.
          </p>
        </article>

        <article id="analytics-dashboards" className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3">
          <div className="flex items-center gap-2.5 text-[#635BDB] dark:text-[#A5B4FC]">
            <BarChart3 className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
              How Do Customizable Dashboards &amp; Office TV Displays Work?
            </h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Company, Team, Personal, and HR dashboards show real-time KPIs, lead source analytics, conversion charts, and quota attainment. Users drag and drop widgets to customize card order and column width with layouts persisted in MongoDB. Office TV mode auto-refreshes anonymized pipeline metrics for sales floor screens without exposing customer or employee PII.
          </p>
        </article>

        <article id="automation-email" className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3">
          <div className="flex items-center gap-2.5 text-[#635BDB] dark:text-[#A5B4FC]">
            <Mail className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
              How Are Email Templates, Lead Assignments &amp; Customer Deduplication Handled?
            </h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Reps compose outreach from shared merge-variable templates with per-lead inbound/outbound email history and optional SMTP delivery. Every lead reassignment records previous owner, new owner, actor, and reason, while lead-to-deal conversion links repeat opportunities to a single normalized Customer record.
          </p>
        </article>

        <article id="rbac-team-management" className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3">
          <div className="flex items-center gap-2.5 text-[#635BDB] dark:text-[#A5B4FC]">
            <Database className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
              How Is the MongoDB Backend Secured for Multi-User Organizations?
            </h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            MongoDB is accessed exclusively by the Express REST API across 21 indexed Mongoose models. Security controls include 4-role backend RBAC (strictly isolating HR from sales revenue), bcrypt password hashing, in-memory JWT access tokens, rotating HttpOnly refresh cookies, Zod validation, NoSQL operator sanitization, formula-safe CSV exports, rate limiting, and audit logs.
          </p>
        </article>
      </section>

      {/* Honest Automation vs. Planned AI Roadmap Disclosure */}
      <section
        id="automation-roadmap"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-8 space-y-4"
      >
        <div className="flex items-center gap-2.5 text-[#635BDB] dark:text-[#A5B4FC]">
          <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
            Transparent Automation &amp; Planned AI Roadmap
          </h2>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          We clearly distinguish production-verified automation from planned future AI enhancements so buyers know exactly what ships today:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/20 p-5 space-y-2">
            <p className="text-xs font-semibold tracking-wider text-emerald-700 dark:text-emerald-400">
              AVAILABLE IN PRODUCTION TODAY
            </p>
            <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 list-disc pl-4">
              <li>Deterministic 0–100 rule-based automated lead scoring engine</li>
              <li>Automatic Hot / Warm / Cold lead tier classification</li>
              <li>Stage-based deal probability defaults and transition tracking</li>
              <li>Merge-variable email templates and per-lead email history logs</li>
              <li>Real-time role-scoped KPI dashboards and Office TV auto-refresh</li>
            </ul>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] p-5 space-y-2">
            <p className="text-xs font-semibold tracking-wider text-slate-600 dark:text-slate-400">
              PLANNED ROADMAP (NOT YET RELEASED)
            </p>
            <ul className="space-y-1.5 text-slate-600 dark:text-slate-400 list-disc pl-4">
              <li>AI-assisted email follow-up drafting and call note summarization</li>
              <li>Machine-learning win-probability forecasting over historical deals</li>
              <li>Predictive churn and next-best-action sales insights</li>
            </ul>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3 pt-2">
        <SpaLink
          href="/contact"
          onNavigate={onNavigate}
          className="px-5 py-2.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-sm font-semibold"
        >
          Request a Live CRM Walkthrough
        </SpaLink>
        <SpaLink
          href="/crm-software-india"
          onNavigate={onNavigate}
          className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BDB]"
        >
          Explore CRM Software in India
        </SpaLink>
        <SpaLink
          href="/faq"
          onNavigate={onNavigate}
          className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BDB]"
        >
          Read CRM FAQ
        </SpaLink>
      </div>
    </div>
  );
}

export function PublicFaqPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-10">
      <header className="space-y-3">
        <p className="text-xs font-semibold tracking-wider text-[#635BDB] dark:text-[#A5B4FC]">
          FREQUENTLY ASKED QUESTIONS · SOSAPIENT CRM
        </p>
        <h1 className="text-3xl sm:text-4xl font-display font-bold text-slate-900 dark:text-slate-100">
          Direct Answers About Sales CRM, Lead Management &amp; SoSapient CRM
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300">
          Clear, independently readable answers grounded in our live SoSapient CRM platform, role permissions, and MongoDB architecture.
        </p>
      </header>

      <FaqAccordion
        items={MASTER_FAQ_ITEMS}
        headingLevel="h2"
        defaultOpenIndices={[0]}
        allowMultiple
        showExpandCollapseAll
        ariaLabel="All SoSapient CRM frequently asked questions"
      />

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
            Have a deployment, custom workflow, or demo question?
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Contact the SoSapient team to schedule a walkthrough for your sales organization.
          </p>
        </div>
        <SpaLink
          href="/contact"
          onNavigate={onNavigate}
          className="px-4 py-2.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs sm:text-sm font-semibold whitespace-nowrap"
        >
          Contact SoSapient Sales
        </SpaLink>
      </div>
    </div>
  );
}

export function PublicContactPage({
  onNavigate,
  onSubmitted,
}: {
  onNavigate: (path: string) => void;
  onSubmitted: (summary: { referenceId: string; topic: string }) => void;
}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [teamSize, setTeamSize] = useState('');
  const [topic, setTopic] = useState('Sales Team Demo');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Hidden honeypot field
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid work email address.');
      return;
    }
    if (message.trim().length < 10) {
      setError('Please enter at least 10 characters describing your CRM inquiry.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await apiFetch<{ referenceId: string; topic: string }>(
        '/public/inquiries',
        {
          method: 'POST',
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: email.trim(),
            companyName: companyName.trim(),
            teamSize,
            topic,
            message: message.trim(),
            website,
          }),
        },
        false
      );

      // Track conversion ONLY after confirmed backend 201 success (never on failure)
      trackFormConversion({
        formName: 'public_contact_inquiry',
        topic: result.topic,
        teamSize,
      });

      onSubmitted({ referenceId: result.referenceId, topic: result.topic });
      onNavigate('/thank-you');
    } catch (err: any) {
      setError(err?.message || 'Unable to submit inquiry right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
      <header className="space-y-3">
        <p className="text-xs font-semibold tracking-wider text-[#635BDB] dark:text-[#A5B4FC]">
          REQUEST A DEMO · CONTACT SOSAPIENT SALES
        </p>
        <h1 className="text-3xl sm:text-4xl font-display font-bold text-slate-900 dark:text-slate-100">
          Request a SoSapient CRM Demo or Workspace Setup
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
          Share your sales team size, regional location, and CRM goals below. Submissions are validated on the server, stored securely in MongoDB, and routed to SoSapient CRM administrators for follow-up.
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-8 space-y-5"
      >
        {/* Hidden anti-spam honeypot field */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="contact-website">Leave this field empty</label>
          <input
            id="contact-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="contact-full-name"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Full Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="contact-full-name"
              name="fullName"
              type="text"
              required
              maxLength={100}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]"
            />
          </div>

          <div>
            <label
              htmlFor="contact-email"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Work Email <span className="text-rose-500">*</span>
            </label>
            <input
              id="contact-email"
              name="email"
              type="email"
              required
              maxLength={160}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="contact-company"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Company Name
            </label>
            <input
              id="contact-company"
              name="companyName"
              type="text"
              maxLength={120}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Organization name"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]"
            />
          </div>

          <div>
            <label
              htmlFor="contact-team-size"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Team Size
            </label>
            <select
              id="contact-team-size"
              name="teamSize"
              value={teamSize}
              onChange={(e) => setTeamSize(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]"
            >
              <option value="">Select size</option>
              <option value="1-10">1–10 users</option>
              <option value="11-50">11–50 users</option>
              <option value="51-200">51–200 users</option>
              <option value="200+">200+ users</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="contact-topic"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Inquiry Type
            </label>
            <select
              id="contact-topic"
              name="topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]"
            >
              <option value="Sales Team Demo">Sales Team Demo</option>
              <option value="Workspace Setup">Workspace Setup</option>
              <option value="MongoDB Deployment">Custom Deployment</option>
              <option value="Security & RBAC">Security &amp; RBAC</option>
              <option value="General Inquiry">General Inquiry</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="contact-message"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Tell us about your sales workflow <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="contact-message"
            name="message"
            required
            rows={4}
            minLength={10}
            maxLength={2000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Share your lead volume, city/region (e.g., Indore, Bhopal, pan-India), role structure, or custom CRM requirements..."
            className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            By submitting, you agree to data handling described in our{' '}
            <SpaLink
              href="/privacy"
              onNavigate={onNavigate}
              className="text-[#635BDB] dark:text-[#A5B4FC] hover:underline"
            >
              Privacy Policy
            </SpaLink>
            .
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            {submitting ? 'Submitting Request...' : 'Request Demo / Submit Inquiry'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function ThankYouPage({
  submission,
  onNavigate,
}: {
  submission: { referenceId?: string; topic?: string } | null;
  onNavigate: (path: string) => void;
}) {
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 sm:p-10 text-center space-y-5">
        <div className="h-12 w-12 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-slate-100">
          Thank You — Request Received
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          Your {submission?.topic ? `${submission.topic} ` : ''}submission has been recorded securely in SoSapient CRM. Our team will review your workflow requirements and follow up with next steps.
        </p>
        {submission?.referenceId && (
          <p className="text-xs font-mono text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg py-2 px-3 inline-block">
            Reference ID: {submission.referenceId}
          </p>
        )}
        <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
          <SpaLink
            href="/"
            onNavigate={onNavigate}
            className="px-5 py-2.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-sm font-semibold"
          >
            Return to SoSapient CRM
          </SpaLink>
          <SpaLink
            href="/guides"
            onNavigate={onNavigate}
            className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BDB]"
          >
            Read CRM Guides
          </SpaLink>
          <SpaLink
            href="/login"
            onNavigate={onNavigate}
            className="px-4 py-2.5 rounded-lg text-sm font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline"
          >
            Workspace Sign In
          </SpaLink>
        </div>
      </div>
    </div>
  );
}
