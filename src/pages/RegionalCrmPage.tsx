import React from 'react';
import { ArrowRight, Building2, CheckCircle2, ChevronRight, MapPin } from 'lucide-react';
import { REGIONAL_CRM_PAGES, type RegionalCrmPageData } from '../data/crmContentData';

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

export function RegionalCrmPage({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate: (path: string) => void;
}) {
  const page: RegionalCrmPageData | undefined = REGIONAL_CRM_PAGES[pathname];
  if (!page) return null;

  const isIndiaRoot = page.slug === '/crm-software-india';
  const isMp = page.slug === '/crm-software-madhya-pradesh';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-12">
      {/* Visible Breadcrumbs matching BreadcrumbList JSON-LD */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <SpaLink href="/" onNavigate={onNavigate} className="hover:text-[#635BDB] dark:hover:text-[#A5B4FC]">
          Home
        </SpaLink>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        {!isIndiaRoot && (
          <>
            <SpaLink
              href={isMp ? '/crm-software-india' : '/crm-software-madhya-pradesh'}
              onNavigate={onNavigate}
              className="hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
            >
              {isMp ? 'CRM Software in India' : 'Madhya Pradesh'}
            </SpaLink>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </>
        )}
        <span className="text-slate-800 dark:text-slate-200 font-medium">{page.regionName}</span>
      </nav>

      {/* Hero with Direct AEO Answer */}
      <header className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-7 sm:p-10 space-y-5">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#635BDB] dark:text-[#A5B4FC]">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{page.eyebrow}</span>
        </p>
        <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight max-w-4xl">
          {page.h1}
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
          {page.directAnswer}
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <SpaLink
            href="/contact"
            onNavigate={onNavigate}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-sm font-semibold transition-colors"
          >
            <span>Request a Demo for {page.regionName} Teams</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </SpaLink>
          <SpaLink
            href="/"
            onNavigate={onNavigate}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#635BDB] text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors"
          >
            <span>Explore Full SoSapient CRM Overview</span>
          </SpaLink>
        </div>
      </header>

      {/* Regional Business Context */}
      <section className="max-w-4xl space-y-4">
        <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
          {page.localContextHeading}
        </h2>
        {page.localContextParagraphs.map((paragraph) => (
          <p key={paragraph.slice(0, 32)} className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {paragraph}
          </p>
        ))}
      </section>

      {/* Regional Business Use Cases */}
      <section className="space-y-5">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
            {page.useCasesHeading}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Practical sales, lead management, and team governance workflows tailored to businesses operating in {page.regionName}.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {page.useCases.map((uc) => (
            <article
              key={uc.sector}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3"
            >
              <div className="flex items-center gap-2 text-[#635BDB] dark:text-[#A5B4FC]">
                <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
                  {uc.sector}
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                <strong className="text-slate-800 dark:text-slate-200">Common challenge:</strong> {uc.challenge}
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong className="text-slate-800 dark:text-slate-200">SoSapient CRM workflow:</strong> {uc.crmWorkflow}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Highlighted Modules */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-7 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
              Core CRM Capabilities for {page.regionName} Sales Organizations
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Verified capabilities implemented in the SoSapient CRM platform today.
            </p>
          </div>
          <SpaLink
            href="/features"
            onNavigate={onNavigate}
            className="text-xs sm:text-sm font-semibold text-[#635BDB] dark:text-[#A5B4FC] hover:underline whitespace-nowrap"
          >
            View complete technical features →
          </SpaLink>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {page.highlightedModules.map((mod) => (
            <div
              key={mod.title}
              className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] p-5 space-y-2"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
                  {mod.title}
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed pl-6">
                {mod.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Regional FAQs (Matched 1:1 with FAQPage JSON-LD) */}
      <section className="space-y-4">
        <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
          Frequently Asked Questions — CRM Software in {page.regionName}
        </h2>
        <div className="space-y-3">
          {page.faqs.map((faq) => (
            <article
              key={faq.question}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-2"
            >
              <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
                {faq.question}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {faq.answer}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Internal Linking to Related Regions & Resources */}
      <section className="border-t border-slate-200 dark:border-slate-800 pt-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <h2 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
            Explore SoSapient CRM Across Nearby Regions &amp; Guides
          </h2>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs sm:text-sm">
            {page.relatedRegions.map((rel) => (
              <SpaLink
                key={rel.href}
                href={rel.href}
                onNavigate={onNavigate}
                className="text-[#635BDB] dark:text-[#A5B4FC] hover:underline font-medium"
              >
                {rel.label}
              </SpaLink>
            ))}
            <SpaLink
              href="/guides/how-to-choose-crm-software-in-india"
              onNavigate={onNavigate}
              className="text-[#635BDB] dark:text-[#A5B4FC] hover:underline font-medium"
            >
              Guide: How to Choose CRM Software in India
            </SpaLink>
          </div>
        </div>
        <SpaLink
          href="/contact"
          onNavigate={onNavigate}
          className="px-5 py-2.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-sm font-semibold whitespace-nowrap self-start md:self-auto"
        >
          Contact SoSapient Sales
        </SpaLink>
      </section>
    </div>
  );
}
