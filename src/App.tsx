import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Toaster } from 'sonner';
import { CrmLayout } from './components/layout/CrmLayout';
import { ForcePasswordChangeScreen } from './components/auth/ForcePasswordChangeScreen';
import { ConsentBanner } from './components/public/ConsentBanner';
import { PublicLayout } from './components/public/PublicLayout';
import { BrandLogo } from './components/ui/BrandLogo';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CRM_GUIDE_ARTICLES, REGIONAL_CRM_PAGES } from './data/crmContentData';
import { GuideArticlePage, GuidesHubPage } from './pages/GuidePages';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PrivacyPage } from './pages/PrivacyPage';
import {
  PublicContactPage,
  PublicFaqPage,
  PublicFeaturesPage,
  PublicHomePage,
  ThankYouPage,
} from './pages/PublicPages';
import { RegionalCrmPage } from './pages/RegionalCrmPage';
import type { NotificationItem, PageId } from './types/crm';
import { initGa4IfConsented, trackPageView } from './utils/analytics';
import { applyRouteSeo } from './utils/seo';

// Route-level code splitting for heavy authenticated workspace modules (Recharts, dnd-kit)
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const LeadsPage = lazy(() => import('./pages/LeadsPage').then((m) => ({ default: m.LeadsPage })));
const DealsPage = lazy(() => import('./pages/DealsPage').then((m) => ({ default: m.DealsPage })));
const PipelinePage = lazy(() =>
  import('./pages/PipelinePage').then((m) => ({ default: m.PipelinePage }))
);
const EmailTemplatesPage = lazy(() =>
  import('./pages/EmailTemplatesPage').then((m) => ({ default: m.EmailTemplatesPage }))
);
const LeadAssignmentsPage = lazy(() =>
  import('./pages/LeadAssignmentsPage').then((m) => ({ default: m.LeadAssignmentsPage }))
);
const ActivitiesPage = lazy(() =>
  import('./pages/ActivitiesPage').then((m) => ({ default: m.ActivitiesPage }))
);
const AnalyticsPage = lazy(() =>
  import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const TargetsPage = lazy(() =>
  import('./pages/TargetsPage').then((m) => ({ default: m.TargetsPage }))
);
const NotificationsPage = lazy(() =>
  import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const TvDisplayPage = lazy(() =>
  import('./pages/TvDisplayPage').then((m) => ({ default: m.TvDisplayPage }))
);
const UsersAdminPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.UsersAdminPage }))
);
const RolesPermissionsPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.RolesPermissionsPage }))
);
const AuditLogsPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AuditLogsPage }))
);
const CrmSettingsPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.CrmSettingsPage }))
);

const VALID_PAGE_IDS = new Set<PageId>([
  'dashboard',
  'leads',
  'lead-assignments',
  'emails',
  'deals',
  'pipeline',
  'activities',
  'analytics',
  'targets',
  'notifications',
  'users',
  'roles',
  'audit',
  'settings',
  'tv',
]);

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: 'Dashboard',
  leads: 'Leads',
  'lead-assignments': 'Lead Assignments',
  emails: 'Email Templates & History',
  deals: 'Deals',
  pipeline: 'Sales Pipeline',
  activities: 'Activities & Follow-ups',
  analytics: 'Analytics & Reports',
  targets: 'Sales Targets',
  notifications: 'Notifications',
  users: 'User Management',
  roles: 'Roles & Permissions',
  audit: 'Audit Logs',
  settings: 'CRM Settings',
  tv: 'Office TV Sales Display',
};

function normalizePath(raw: string): string {
  const clean = (raw || '/').split('?')[0].split('#')[0];
  if (clean === '/') return '/';
  return clean.replace(/\/+$/, '') || '/';
}

function parseAppPageFromPath(pathname: string): PageId | null {
  if (pathname === '/app') return 'dashboard';
  if (!pathname.startsWith('/app/')) return null;
  const seg = pathname.slice('/app/'.length) as PageId;
  return VALID_PAGE_IDS.has(seg) ? seg : null;
}

function WorkspaceLoader() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center">
      <div className="text-center space-y-2">
        <div className="h-8 w-8 mx-auto rounded-lg bg-[#635BDB] text-white flex items-center justify-center font-display font-bold text-xs">
          S
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">Loading module...</p>
      </div>
    </div>
  );
}

function CrmShell() {
  const { user, loading, hasPermission } = useAuth();
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? normalizePath(window.location.pathname) : '/'
  );
  const [globalSearch, setGlobalSearch] = useState('');
  const [lastSubmission, setLastSubmission] = useState<{
    referenceId?: string;
    topic?: string;
  } | null>(null);
  const [createSignals, setCreateSignals] = useState({
    lead: 0,
    deal: 0,
    activity: 0,
  });
  const [focusedLeadTarget, setFocusedLeadTarget] = useState<{
    leadId: string;
    signal: number;
  } | null>(null);

  const navigate = useCallback((nextPath: string, replace = false) => {
    const normalized = normalizePath(nextPath);
    if (typeof window !== 'undefined' && window.location.pathname !== normalized) {
      if (replace) {
        window.history.replaceState({}, '', normalized);
      } else {
        window.history.pushState({}, '', normalized);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    setPathname(normalized);
  }, []);

  useEffect(() => {
    initGa4IfConsented();
    const onPopState = () => {
      setPathname(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const appPage = parseAppPageFromPath(pathname);

  // Sync per-route document title, meta description, canonical, OG tags, JSON-LD, and consent-gated GA4 page_view
  useEffect(() => {
    const customTitle = appPage ? PAGE_TITLES[appPage] : undefined;
    applyRouteSeo(pathname, customTitle);
    trackPageView(pathname, document.title);
  }, [pathname, appPage]);

  // Redirect signed-in users away from /login into the CRM workspace
  useEffect(() => {
    if (user && pathname === '/login') {
      navigate('/app/dashboard', true);
    }
  }, [user, pathname, navigate]);

  // Redirect unauthenticated users requesting /app/* to /login
  useEffect(() => {
    if (!loading && !user && appPage) {
      navigate('/login', true);
    }
  }, [loading, user, appPage, navigate]);

  // Reset search when switching authenticated accounts
  useEffect(() => {
    setGlobalSearch('');
  }, [user?.id]);

  const navigateAppPage = useCallback(
    (page: PageId) => {
      navigate(`/app/${page}`);
    },
    [navigate]
  );

  const openNotificationRecord = useCallback(
    (notif: Pick<NotificationItem, 'entity_type' | 'entity_id'>) => {
      if (notif.entity_type === 'lead' && notif.entity_id) {
        setFocusedLeadTarget((prev) => ({
          leadId: notif.entity_id,
          signal: (prev?.signal || 0) + 1,
        }));
        navigateAppPage('leads');
        return;
      }
      if (notif.entity_type === 'deal') {
        navigateAppPage('deals');
        return;
      }
      if (notif.entity_type === 'user') {
        navigateAppPage('users');
        return;
      }
      if (notif.entity_type === 'activity') {
        navigateAppPage('activities');
        return;
      }
      if (notif.entity_type === 'sales_target') {
        navigateAppPage('dashboard');
      }
    },
    [navigateAppPage]
  );

  // Public routes (crawlable & accessible without authentication)
  const renderPublicRoute = () => {
    if (REGIONAL_CRM_PAGES[pathname]) {
      return (
        <PublicLayout currentPath={pathname} onNavigate={navigate}>
          <RegionalCrmPage pathname={pathname} onNavigate={navigate} />
        </PublicLayout>
      );
    }

    if (CRM_GUIDE_ARTICLES[pathname]) {
      return (
        <PublicLayout currentPath={pathname} onNavigate={navigate}>
          <GuideArticlePage pathname={pathname} onNavigate={navigate} />
        </PublicLayout>
      );
    }

    switch (pathname) {
      case '/':
        return (
          <PublicLayout currentPath={pathname} onNavigate={navigate}>
            <PublicHomePage onNavigate={navigate} />
          </PublicLayout>
        );
      case '/features':
        return (
          <PublicLayout currentPath={pathname} onNavigate={navigate}>
            <PublicFeaturesPage onNavigate={navigate} />
          </PublicLayout>
        );
      case '/guides':
        return (
          <PublicLayout currentPath={pathname} onNavigate={navigate}>
            <GuidesHubPage onNavigate={navigate} />
          </PublicLayout>
        );
      case '/faq':
        return (
          <PublicLayout currentPath={pathname} onNavigate={navigate}>
            <PublicFaqPage onNavigate={navigate} />
          </PublicLayout>
        );
      case '/contact':
        return (
          <PublicLayout currentPath={pathname} onNavigate={navigate}>
            <PublicContactPage onNavigate={navigate} onSubmitted={setLastSubmission} />
          </PublicLayout>
        );
      case '/privacy':
        return (
          <PublicLayout currentPath={pathname} onNavigate={navigate}>
            <PrivacyPage onNavigate={navigate} />
          </PublicLayout>
        );
      case '/thank-you':
        return (
          <PublicLayout currentPath={pathname} onNavigate={navigate}>
            <ThankYouPage submission={lastSubmission} onNavigate={navigate} />
          </PublicLayout>
        );
      case '/login':
        return (
          <LoginPage
            onNavigate={navigate}
            onAccessRequested={(topic) => setLastSubmission({ topic })}
          />
        );
      default:
        return (
          <PublicLayout currentPath={pathname} onNavigate={navigate}>
            <NotFoundPage pathname={pathname} onNavigate={navigate} />
          </PublicLayout>
        );
    }
  };

  // Serve public pages & 404 immediately without waiting for auth session check
  if (!appPage) {
    return (
      <>
        {renderPublicRoute()}
        <ConsentBanner onNavigate={navigate} />
      </>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0B1120] px-4">
        <div className="flex flex-col items-center text-center gap-3">
          <BrandLogo size="md" />
          <p className="text-xs text-slate-500 dark:text-slate-400">Loading Sosapient CRM...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginPage
        onNavigate={navigate}
        onAccessRequested={(topic) => setLastSubmission({ topic })}
      />
    );
  }

  if (user.must_change_password) {
    return <ForcePasswordChangeScreen />;
  }

  if (appPage === 'tv' && hasPermission('dashboard:tv')) {
    return (
      <Suspense fallback={<WorkspaceLoader />}>
        <TvDisplayPage onExit={() => navigateAppPage('dashboard')} />
      </Suspense>
    );
  }

  const handleQuickAdd = (type: 'lead' | 'deal' | 'activity') => {
    const targetPage: Record<typeof type, PageId> = {
      lead: 'leads',
      deal: 'deals',
      activity: 'activities',
    };
    navigateAppPage(targetPage[type]);
    setCreateSignals((prev) => ({ ...prev, [type]: prev[type] + 1 }));
  };

  const renderWorkspacePage = () => {
    switch (appPage) {
      case 'dashboard':
        return (
          <DashboardPage
            onNavigate={navigateAppPage}
            onOpenNotification={openNotificationRecord}
          />
        );
      case 'leads':
        return hasPermission('leads:read') ? (
          <LeadsPage
            externalSearch={globalSearch}
            openCreateSignal={createSignals.lead}
            focusedLeadTarget={focusedLeadTarget}
          />
        ) : (
          <DashboardPage
            onNavigate={navigateAppPage}
            onOpenNotification={openNotificationRecord}
          />
        );
      case 'lead-assignments':
        return hasPermission('leads:assign') ? (
          <LeadAssignmentsPage externalSearch={globalSearch} onNavigate={navigateAppPage} />
        ) : (
          <DashboardPage
            onNavigate={navigateAppPage}
            onOpenNotification={openNotificationRecord}
          />
        );
      case 'emails':
        return hasPermission('leads:read') ? (
          <EmailTemplatesPage externalSearch={globalSearch} />
        ) : (
          <DashboardPage
            onNavigate={navigateAppPage}
            onOpenNotification={openNotificationRecord}
          />
        );
      case 'deals':
        return hasPermission('deals:read') ? (
          <DealsPage externalSearch={globalSearch} openCreateSignal={createSignals.deal} />
        ) : (
          <DashboardPage
            onNavigate={navigateAppPage}
            onOpenNotification={openNotificationRecord}
          />
        );
      case 'pipeline':
        return hasPermission('deals:read') ? (
          <PipelinePage onQuickAddDeal={() => handleQuickAdd('deal')} />
        ) : (
          <DashboardPage
            onNavigate={navigateAppPage}
            onOpenNotification={openNotificationRecord}
          />
        );
      case 'activities':
        return hasPermission('activities:read') ? (
          <ActivitiesPage openCreateSignal={createSignals.activity} />
        ) : (
          <DashboardPage
            onNavigate={navigateAppPage}
            onOpenNotification={openNotificationRecord}
          />
        );
      case 'analytics':
        return <AnalyticsPage />;
      case 'targets':
        return hasPermission('targets:read') ? (
          <TargetsPage />
        ) : (
          <DashboardPage
            onNavigate={navigateAppPage}
            onOpenNotification={openNotificationRecord}
          />
        );
      case 'notifications':
        return <NotificationsPage onOpenNotification={openNotificationRecord} />;
      case 'users':
        return hasPermission('users:manage') ? (
          <UsersAdminPage />
        ) : (
          <DashboardPage
            onNavigate={navigateAppPage}
            onOpenNotification={openNotificationRecord}
          />
        );
      case 'roles':
        return hasPermission('roles:manage') ? (
          <RolesPermissionsPage />
        ) : (
          <DashboardPage
            onNavigate={navigateAppPage}
            onOpenNotification={openNotificationRecord}
          />
        );
      case 'audit':
        return hasPermission('audit:read') ? (
          <AuditLogsPage />
        ) : (
          <DashboardPage
            onNavigate={navigateAppPage}
            onOpenNotification={openNotificationRecord}
          />
        );
      case 'settings':
        return hasPermission('settings:manage') ? (
          <CrmSettingsPage />
        ) : (
          <DashboardPage
            onNavigate={navigateAppPage}
            onOpenNotification={openNotificationRecord}
          />
        );
      default:
        return (
          <DashboardPage
            onNavigate={navigateAppPage}
            onOpenNotification={openNotificationRecord}
          />
        );
    }
  };

  return (
    <CrmLayout
      activePage={appPage}
      onNavigate={navigateAppPage}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
      onQuickAdd={handleQuickAdd}
      onOpenNotification={openNotificationRecord}
    >
      <Suspense fallback={<WorkspaceLoader />}>{renderWorkspacePage()}</Suspense>
    </CrmLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" richColors closeButton />
      <CrmShell />
    </AuthProvider>
  );
}
