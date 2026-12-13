import React from 'react';
import { ArrowRight, BookOpen, Calendar, CheckCircle2, ChevronRight, Clock } from 'lucide-react';
import {
  CRM_GUIDE_ARTICLES,
  GUIDE_ARTICLE_LIST,
  REGIONAL_ROUTE_LIST,
  type CrmGuideArticle,
} from '../data/crmContentData';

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

export function GuidesHubPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-12">
      <header className="max-w-3xl space-y-4">
        <p className="text-xs font-semibold tracking-wider text-[#635BDB] dark:text-[#A5B4FC]">
          SOSAPIENT CRM RESOURCE HUB · PLAYBOOKS &amp; GUIDES
        </p>
        <h1 className="text-3xl sm:text-4xl font-display font-bold text-slate-900 dark:text-slate-100">
          Sales CRM, Lead Management &amp; Pipeline Guides
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          Practical, jargon-free guides written by the SoSapient team to help growing businesses in India organize sales leads, run disciplined 7-stage pipelines, track executive targets, and choose reliable CRM software.
        </p>
      </header>

      <section aria-label="Published CRM guides" className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {GUIDE_ARTICLE_LIST.map((article) => (
          <article
            key={article.slug}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between gap-5"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-[#635BDB] dark:text-[#A5B4FC]">
                  {article.category}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {article.readingTime}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-display font-bold text-slate-900 dark:text-slate-100 leading-snug">
                <SpaLink
                  href={article.slug}
                  onNavigate={onNavigate}
                  className="hover:text-[#635BDB] dark:hover:text-[#A5B4FC] transition-colors"
                >
                  {article.title}
                </SpaLink>
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {article.directAnswer}
              </p>
            </div>
            <div>
              <SpaLink
                href={article.slug}
                onNavigate={onNavigate}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#635BDB] dark:text-[#A5B4FC] hover:underline"
              >
                <span>Read full guide: {article.category}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </SpaLink>
            </div>
          </article>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-7 space-y-4">
        <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
          Regional CRM Guides Across India &amp; Madhya Pradesh
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Explore tailored CRM workflows for regional B2B, IT, agency, service, and industrial teams.
        </p>
        <div className="flex flex-wrap gap-3">
          {REGIONAL_ROUTE_LIST.map((region) => (
            <SpaLink
              key={region.slug}
              href={region.slug}
              onNavigate={onNavigate}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-[#635BDB] hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
            >
              CRM Software in {region.regionName}
            </SpaLink>
          ))}
        </div>
      </section>
    </div>
  );
}

export function GuideArticlePage({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate: (path: string) => void;
}) {
  const article: CrmGuideArticle | undefined = CRM_GUIDE_ARTICLES[pathname];
  if (!article) return null;

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
      {/* Visible Breadcrumbs matching BreadcrumbList JSON-LD */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <SpaLink href="/" onNavigate={onNavigate} className="hover:text-[#635BDB] dark:hover:text-[#A5B4FC]">
          Home
        </SpaLink>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <SpaLink href="/guides" onNavigate={onNavigate} className="hover:text-[#635BDB] dark:hover:text-[#A5B4FC]">
          CRM Guides
        </SpaLink>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="text-slate-800 dark:text-slate-200 font-medium">{article.title}</span>
      </nav>

      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1 font-semibold text-[#635BDB] dark:text-[#A5B4FC]">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            {article.category}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {article.readingTime}
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Updated {article.updatedDate}
          </span>
          <span>By SoSapient Editorial Team</span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
          {article.h1}
        </h1>

        {/* Concise AEO Direct Answer Callout */}
        <div className="rounded-xl border border-[#635BDB]/25 bg-[#635BDB]/5 dark:bg-[#635BDB]/10 p-5 space-y-1.5">
          <p className="text-xs font-semibold tracking-wider text-[#635BDB] dark:text-[#A5B4FC]">
            QUICK ANSWER
          </p>
          <p className="text-sm sm:text-base text-slate-800 dark:text-slate-200 leading-relaxed">
            {article.directAnswer}
          </p>
        </div>
      </header>

      {/* Main Article Sections */}
      <div className="space-y-8">
        {article.sections.map((section) => (
          <section key={section.heading} className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
              {section.heading}
            </h2>
            {section.paragraphs.map((p) => (
              <p key={p.slice(0, 32)} className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {p}
              </p>
            ))}
            {section.bullets && (
              <ul className="space-y-2.5 pt-1">
                {section.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-sm sm:text-base text-slate-700 dark:text-slate-300">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-1" aria-hidden="true" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}

        {/* Optional Comparison Table */}
        {article.comparisonTable && (
          <section className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
              {article.comparisonTable.heading}
            </h2>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800">
                    {article.comparisonTable.headers.map((h) => (
                      <th key={h} className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {article.comparisonTable.rows.map((row) => (
                    <tr key={row[0]} className="bg-white dark:bg-[#111827]">
                      {row.map((cell, idx) => (
                        <td
                          key={`${row[0]}-${idx}`}
                          className={`px-4 py-3.5 ${
                            idx === 0
                              ? 'font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Visible FAQs matched 1:1 with FAQPage JSON-LD */}
        <section className="space-y-4 pt-2">
          <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
            Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {article.faqs.map((faq) => (
              <div
                key={faq.question}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-2"
              >
                <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
                  {faq.question}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Conversion CTA & Related Internal Links */}
      <footer className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
              See these workflows live in SoSapient CRM
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Explore role-based dashboards, automated lead scoring, and 7-stage Kanban deal tracking with our team.
            </p>
          </div>
          <SpaLink
            href="/contact"
            onNavigate={onNavigate}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-sm font-semibold whitespace-nowrap self-start sm:self-auto"
          >
            <span>Request a CRM Demo</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </SpaLink>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-2">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Related Resources</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs sm:text-sm">
            {article.relatedLinks.map((link) => (
              <SpaLink
                key={link.href}
                href={link.href}
                onNavigate={onNavigate}
                className="text-[#635BDB] dark:text-[#A5B4FC] hover:underline font-medium"
              >
                {link.label}
              </SpaLink>
            ))}
          </div>
        </div>
      </footer>
    </article>
  );
}
