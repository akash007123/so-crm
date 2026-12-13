import React, { useEffect, useState } from 'react';
import { ArrowRight, Menu, Moon, Sun, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { resetAnalyticsConsent } from '../../utils/analytics';
import { BrandLogo } from '../ui/BrandLogo';

const PUBLIC_NAV_LINKS = [
  { href: '/', label: 'Sosapient CRM' },
  { href: '/features', label: 'Features' },
  { href: '/crm-software-india', label: 'India & MP' },
  { href: '/guides', label: 'CRM Guides' },
  { href: '/faq', label: 'FAQ' },
  { href: '/contact', label: 'Request Demo' },
];

export function PublicLayout({
  currentPath,
  onNavigate,
  children,
}: {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}) {
  const { user, theme, toggleTheme } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(href);
  };

  const isNavActive = (href: string) => {
    if (href === '/') return currentPath === '/';
    if (href === '/crm-software-india') return currentPath.startsWith('/crm-software-');
    if (href === '/guides') return currentPath === '/guides' || currentPath.startsWith('/guides/');
    return currentPath === href;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B1120] text-[#172033] dark:text-[#F1F5F9]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#635BDB] focus:text-white focus:text-xs focus:font-semibold"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className="flex items-center min-w-0 shrink-0"
          >
            <BrandLogo size="md" />
          </a>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
            {PUBLIC_NAV_LINKS.map((item) => {
              const active = isNavActive(item.href);
              return (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  onClick={(e) => handleLinkClick(e, item.href)}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#635BDB]/10 text-[#635BDB] dark:bg-[#635BDB]/20 dark:text-[#A5B4FC]'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <a
              href={user ? '/app/dashboard' : '/login'}
              onClick={(e) => handleLinkClick(e, user ? '/app/dashboard' : '/login')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <span>{user ? 'Open Workspace' : 'Workspace Sign In'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-expanded={mobileMenuOpen}
              aria-controls="public-mobile-nav"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            id="public-mobile-nav"
            aria-label="Mobile navigation"
            className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-3 space-y-1"
          >
            {PUBLIC_NAV_LINKS.map((item) => {
              const active = isNavActive(item.href);
              return (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  onClick={(e) => handleLinkClick(e, item.href)}
                  className={`block px-3 py-2.5 rounded-lg text-sm font-medium ${
                    active
                      ? 'bg-[#635BDB]/10 text-[#635BDB] dark:text-[#A5B4FC]'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-3">
            <a
              href="/"
              onClick={(e) => handleLinkClick(e, '/')}
              className="inline-flex items-center max-w-full"
            >
              <BrandLogo size="sm" />
            </a>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 max-w-sm">
              Smart sales CRM and lead management software by Sosapient CRM for growing businesses in India and Madhya Pradesh—featuring 4-role RBAC, 0–100 automated lead scoring, Kanban deal pipelines, email templates, and MongoDB security.
            </p>
          </div>

          <div className="lg:col-span-3 space-y-2.5">
            <h2 className="text-xs font-semibold tracking-wider text-slate-900 dark:text-slate-100">
              Product &amp; Guides
            </h2>
            <ul className="space-y-2 text-xs">
              <li>
                <a
                  href="/features"
                  onClick={(e) => handleLinkClick(e, '/features')}
                  className="text-slate-600 dark:text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
                >
                  CRM Features, Scoring &amp; RBAC
                </a>
              </li>
              <li>
                <a
                  href="/guides"
                  onClick={(e) => handleLinkClick(e, '/guides')}
                  className="text-slate-600 dark:text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
                >
                  Sales CRM &amp; Pipeline Guides
                </a>
              </li>
              <li>
                <a
                  href="/faq"
                  onClick={(e) => handleLinkClick(e, '/faq')}
                  className="text-slate-600 dark:text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
                >
                  Frequently Asked Questions
                </a>
              </li>
              <li>
                <a
                  href="/contact"
                  onClick={(e) => handleLinkClick(e, '/contact')}
                  className="text-slate-600 dark:text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
                >
                  Request a CRM Demo
                </a>
              </li>
              <li>
                <a
                  href="/login"
                  onClick={(e) => handleLinkClick(e, '/login')}
                  className="text-slate-600 dark:text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
                >
                  Employee Workspace Sign In
                </a>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-2.5">
            <h2 className="text-xs font-semibold tracking-wider text-slate-900 dark:text-slate-100">
              Regional CRM Solutions
            </h2>
            <ul className="space-y-2 text-xs">
              <li>
                <a
                  href="/crm-software-india"
                  onClick={(e) => handleLinkClick(e, '/crm-software-india')}
                  className="text-slate-600 dark:text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
                >
                  CRM Software in India
                </a>
              </li>
              <li>
                <a
                  href="/crm-software-madhya-pradesh"
                  onClick={(e) => handleLinkClick(e, '/crm-software-madhya-pradesh')}
                  className="text-slate-600 dark:text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
                >
                  CRM Software in Madhya Pradesh
                </a>
              </li>
              <li>
                <a
                  href="/crm-software-indore"
                  onClick={(e) => handleLinkClick(e, '/crm-software-indore')}
                  className="text-slate-600 dark:text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
                >
                  Sales CRM Software in Indore
                </a>
              </li>
              <li>
                <a
                  href="/crm-software-bhopal"
                  onClick={(e) => handleLinkClick(e, '/crm-software-bhopal')}
                  className="text-slate-600 dark:text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
                >
                  CRM Software in Bhopal
                </a>
              </li>
              <li>
                <a
                  href="/crm-software-ujjain"
                  onClick={(e) => handleLinkClick(e, '/crm-software-ujjain')}
                  className="text-slate-600 dark:text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
                >
                  CRM Solutions in Ujjain
                </a>
              </li>
              <li>
                <a
                  href="/crm-software-dewas"
                  onClick={(e) => handleLinkClick(e, '/crm-software-dewas')}
                  className="text-slate-600 dark:text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
                >
                  CRM Software in Dewas
                </a>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-2.5">
            <h2 className="text-xs font-semibold tracking-wider text-slate-900 dark:text-slate-100">
              Privacy &amp; Discovery
            </h2>
            <ul className="space-y-2 text-xs">
              <li>
                <a
                  href="/privacy"
                  onClick={(e) => handleLinkClick(e, '/privacy')}
                  className="text-slate-600 dark:text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
                >
                  Privacy Policy
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={resetAnalyticsConsent}
                  className="text-slate-600 dark:text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC] text-left"
                >
                  Cookie Preferences
                </button>
              </li>
              <li>
                <a
                  href="/sitemap.xml"
                  className="text-slate-600 dark:text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
                >
                  XML Sitemap
                </a>
              </li>
              <li>
                <a
                  href="/llms.txt"
                  className="text-slate-600 dark:text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
                >
                  llms.txt
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800/80 py-4 px-4 sm:px-6 text-center text-xs text-slate-500 dark:text-slate-400">
          Sosapient CRM · Sales CRM, Lead Management &amp; Pipeline Software for India
        </div>
      </footer>
    </div>
  );
}
