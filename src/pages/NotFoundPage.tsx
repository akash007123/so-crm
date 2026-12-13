import React from 'react';
import { ArrowLeft, Compass, Home, LogIn } from 'lucide-react';

export function NotFoundPage({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate: (path: string) => void;
}) {
  const linkProps = (href: string) => ({
    href,
    onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      onNavigate(href);
    },
  });

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 sm:p-10 text-center space-y-5">
        <div className="h-12 w-12 mx-auto rounded-xl bg-[#635BDB]/10 dark:bg-[#635BDB]/20 text-[#635BDB] dark:text-[#A5B4FC] flex items-center justify-center">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-xs font-mono font-semibold tracking-wider text-[#635BDB] dark:text-[#A5B4FC]">
          ERROR 404 · PAGE NOT FOUND
        </p>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-slate-100">
          We couldn’t find that page
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          The URL <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{pathname}</code> does not match any SoSapient CRM page. It may have moved or been mistyped.
        </p>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <a
            {...linkProps('/')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-sm font-semibold transition-colors"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Back to Home</span>
          </a>
          <a
            {...linkProps('/login')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BDB] transition-colors"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>Workspace Sign In</span>
          </a>
        </div>

        <nav
          aria-label="Helpful destination links"
          className="pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium"
        >
          <a {...linkProps('/features')} className="text-[#635BDB] dark:text-[#A5B4FC] hover:underline">
            Explore CRM Features
          </a>
          <a {...linkProps('/crm-software-india')} className="text-[#635BDB] dark:text-[#A5B4FC] hover:underline">
            CRM Software in India
          </a>
          <a {...linkProps('/guides')} className="text-[#635BDB] dark:text-[#A5B4FC] hover:underline">
            CRM Guides
          </a>
          <a {...linkProps('/faq')} className="text-[#635BDB] dark:text-[#A5B4FC] hover:underline">
            FAQ
          </a>
          <a {...linkProps('/contact')} className="text-[#635BDB] dark:text-[#A5B4FC] hover:underline">
            Request a Demo
          </a>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Previous page</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
