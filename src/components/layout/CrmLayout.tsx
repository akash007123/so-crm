import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  Briefcase,
  CalendarClock,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Kanban,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Monitor,
  Moon,
  Plus,
  Search,
  Settings,
  Shield,
  Sun,
  Target,
  Trash2,
  UserCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, getAccessToken } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import {
  connectCrmSocket,
  disconnectCrmSocket,
  isCrmSocketConnected,
  subscribeCrmSocketEvents,
} from '../../services/socketClient';
import type { NotificationItem, PageId } from '../../types/crm';
import { Avatar, formatDateTime, Modal } from '../ui/Primitives';
import { CRM_BTN_PRIMARY, CRM_BTN_SECONDARY, CRM_INPUT, CRM_LABEL } from '../ui/CrmDesignSystem';
import { BrandLogo } from '../ui/BrandLogo';
import { AiAssistantWidget } from '../ai-assistant/AiAssistantWidget';

const NOTIFICATION_EVENT_LABELS: Record<string, string> = {
  LEAD_STATUS_CHANGED: 'Status Changed',
  LEAD_CONVERTED: 'Lead Converted',
  LEAD_LOST: 'Lead Lost',
  LEAD_ASSIGNED: 'Lead Assigned',
  LEAD_REASSIGNED: 'Lead Reassigned',
  LEAD_UPDATED: 'Lead Updated',
  USER_CREATED: 'New User',
};

interface NavGroup {
  label: string;
  items: Array<{
    id: PageId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconColor: string;
    iconBg: string;
    perm?: string;
    roles?: string[];
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'CRM Modules',
    items: [
      {
        id: 'dashboard',
        label: 'Home Dashboard',
        icon: LayoutDashboard,
        iconColor: 'text-[#635BDB] dark:text-[#A5B4FC]',
        iconBg: 'bg-[#635BDB]/12 dark:bg-[#635BDB]/25',
      },
      {
        id: 'leads',
        label: 'Leads',
        icon: Zap,
        iconColor: 'text-amber-600 dark:text-amber-400',
        iconBg: 'bg-amber-500/12 dark:bg-amber-400/15',
        perm: 'leads:read',
      },
      {
        id: 'lead-assignments',
        label: 'Lead Assignments',
        icon: Users,
        iconColor: 'text-teal-600 dark:text-teal-400',
        iconBg: 'bg-teal-500/12 dark:bg-teal-400/15',
        perm: 'leads:assign',
      },
      {
        id: 'deals',
        label: 'Deals',
        icon: Briefcase,
        iconColor: 'text-emerald-600 dark:text-emerald-400',
        iconBg: 'bg-emerald-500/12 dark:bg-emerald-400/15',
        perm: 'deals:read',
      },
      {
        id: 'pipeline',
        label: 'Sales Pipeline',
        icon: Kanban,
        iconColor: 'text-sky-600 dark:text-sky-400',
        iconBg: 'bg-sky-500/12 dark:bg-sky-400/15',
        perm: 'deals:read',
      },
      {
        id: 'activities',
        label: 'Activities & Tasks',
        icon: CalendarClock,
        iconColor: 'text-orange-600 dark:text-orange-400',
        iconBg: 'bg-orange-500/12 dark:bg-orange-400/15',
        perm: 'activities:read',
      },
      {
        id: 'emails',
        label: 'Emails & Templates',
        icon: Mail,
        iconColor: 'text-violet-600 dark:text-violet-400',
        iconBg: 'bg-violet-500/12 dark:bg-violet-400/15',
        perm: 'leads:read',
      },
    ],
  },
  {
    label: 'Insights & Goals',
    items: [
      {
        id: 'analytics',
        label: 'Analytics & Reports',
        icon: BarChart3,
        iconColor: 'text-blue-600 dark:text-blue-400',
        iconBg: 'bg-blue-500/12 dark:bg-blue-400/15',
      },
      {
        id: 'targets',
        label: 'Sales Targets',
        icon: Target,
        iconColor: 'text-rose-600 dark:text-rose-400',
        iconBg: 'bg-rose-500/12 dark:bg-rose-400/15',
        perm: 'targets:read',
      },
      {
        id: 'notifications',
        label: 'Notifications',
        icon: Bell,
        iconColor: 'text-fuchsia-600 dark:text-fuchsia-400',
        iconBg: 'bg-fuchsia-500/12 dark:bg-fuchsia-400/15',
        perm: 'notifications:read',
      },
    ],
  },
  {
    label: 'Setup & Admin',
    items: [
      {
        id: 'users',
        label: 'User Management',
        icon: UserCheck,
        iconColor: 'text-cyan-600 dark:text-cyan-400',
        iconBg: 'bg-cyan-500/12 dark:bg-cyan-400/15',
        perm: 'users:manage',
      },
      {
        id: 'roles',
        label: 'Roles & Permissions',
        icon: Shield,
        iconColor: 'text-purple-600 dark:text-purple-400',
        iconBg: 'bg-purple-500/12 dark:bg-purple-400/15',
        perm: 'roles:manage',
      },
      {
        id: 'audit',
        label: 'Audit Logs',
        icon: Activity,
        iconColor: 'text-green-600 dark:text-green-400',
        iconBg: 'bg-green-500/12 dark:bg-green-400/15',
        perm: 'audit:read',
      },
      {
        id: 'settings',
        label: 'CRM Settings',
        icon: Settings,
        iconColor: 'text-indigo-600 dark:text-indigo-400',
        iconBg: 'bg-indigo-500/12 dark:bg-indigo-400/15',
        perm: 'settings:manage',
      },
    ],
  },
];

const PAGE_LABELS: Record<PageId, { title: string; group: string }> = {
  dashboard: { title: 'Home Dashboard', group: 'CRM' },
  leads: { title: 'Leads', group: 'CRM Modules' },
  'lead-assignments': { title: 'Lead Assignments', group: 'CRM Modules' },
  emails: { title: 'Emails & Templates', group: 'CRM Modules' },
  deals: { title: 'Deals', group: 'CRM Modules' },
  pipeline: { title: 'Sales Pipeline', group: 'CRM Modules' },
  activities: { title: 'Activities & Tasks', group: 'CRM Modules' },
  analytics: { title: 'Analytics & Reports', group: 'Insights' },
  targets: { title: 'Sales Targets', group: 'Insights' },
  notifications: { title: 'Notifications', group: 'Insights' },
  users: { title: 'User Management', group: 'Setup' },
  roles: { title: 'Roles & Permissions', group: 'Setup' },
  audit: { title: 'Audit Logs', group: 'Setup' },
  settings: { title: 'CRM Settings', group: 'Setup' },
  tv: { title: 'Office TV Sales Display', group: 'Live Display' },
};

export function CrmLayout({
  activePage,
  onNavigate,
  globalSearch,
  onGlobalSearchChange,
  onQuickAdd,
  onOpenNotification,
  children,
}: {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  globalSearch: string;
  onGlobalSearchChange: (q: string) => void;
  onQuickAdd: (type: 'lead' | 'deal' | 'activity') => void;
  onOpenNotification?: (notif: NotificationItem) => void;
  children: React.ReactNode;
}) {
  const { user, theme, toggleTheme, logout, completePasswordChange, hasPermission } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moduleQuery, setModuleQuery] = useState('');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread'>('all');
  const [notifLoading, setNotifLoading] = useState(false);
  const [socketLive, setSocketLive] = useState(() => isCrmSocketConnected());
  const headerMenuRef = useRef<HTMLDivElement>(null);
  const onOpenNotificationRef = useRef(onOpenNotification);
  onOpenNotificationRef.current = onOpenNotification;

  const canReadNotifications = hasPermission('notifications:read');

  const loadNotifications = useCallback(async () => {
    if (!user || user.must_change_password || !canReadNotifications) return;
    setNotifLoading(true);
    try {
      const data = await apiFetch<{ items: NotificationItem[]; unreadCount: number }>(
        '/notifications?limit=12'
      );
      setNotifications((data.items || []).slice(0, 12));
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore transient network errors
    } finally {
      setNotifLoading(false);
    }
  }, [user?.id, user?.must_change_password, canReadNotifications]);

  useEffect(() => {
    loadNotifications();
    const timer = window.setInterval(loadNotifications, 45000);
    return () => window.clearInterval(timer);
  }, [activePage, loadNotifications]);

  useEffect(() => {
    if (!user || user.must_change_password) {
      setSocketLive(false);
      disconnectCrmSocket();
      return;
    }

    const sock = connectCrmSocket(getAccessToken());
    if (sock?.connected) {
      setSocketLive(true);
    }

    const unsubscribe = subscribeCrmSocketEvents({
      onReady: ({ unreadCount: serverUnread }) => {
        setSocketLive(true);
        if (typeof serverUnread === 'number') {
          setUnreadCount(serverUnread);
        }
        loadNotifications();
      },
      onDisconnect: () => {
        setSocketLive(false);
      },
      onConnectError: () => {
        setSocketLive(false);
      },
      onNotificationNew: ({ notification, unreadCount: serverUnread }) => {
        if (!notification?.id) return;
        setSocketLive(true);
        setNotifications((prev) => {
          const exists = prev.some((item) => item.id === notification.id);
          const merged = exists
            ? prev.map((item) => (item.id === notification.id ? notification : item))
            : [notification, ...prev];
          return merged.slice(0, 12);
        });
        if (typeof serverUnread === 'number') {
          setUnreadCount(serverUnread);
        } else {
          setUnreadCount((c) => c + 1);
        }

        const openAction =
          notification.entity_id && onOpenNotificationRef.current
            ? {
                label: notification.entity_type === 'lead' ? 'View Lead' : 'Open',
                onClick: () => {
                  onOpenNotificationRef.current?.(notification);
                },
              }
            : undefined;

        if (notification.priority === 'high' || notification.type === 'success') {
          toast.success(notification.title, {
            description: notification.message,
            action: openAction,
          });
        } else if (notification.type === 'warning' || notification.type === 'alert') {
          toast.warning(notification.title, {
            description: notification.message,
            action: openAction,
          });
        } else {
          toast.info(notification.title, {
            description: notification.message,
            action: openAction,
          });
        }
      },
      onNotificationSync: ({ unreadCount: serverUnread, readId, markAll }) => {
        if (typeof serverUnread === 'number') {
          setUnreadCount(serverUnread);
        }
        if (markAll) {
          setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
        } else if (readId) {
          setNotifications((prev) =>
            prev.map((n) => (n.id === readId ? { ...n, is_read: 1 } : n))
          );
        }
      },
    });

    return () => {
      unsubscribe();
    };
  }, [user?.id, user?.must_change_password, loadNotifications]);

  const handleMarkNotificationRead = async (
    notif: NotificationItem,
    e?: React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    if (notif.is_read === 1) return;
    try {
      const res = await apiFetch<{ unreadCount?: number }>(`/notifications/${notif.id}/read`, {
        method: 'PATCH',
      });
      setNotifications((prev) =>
        prev.map((item) => (item.id === notif.id ? { ...item, is_read: 1 } : item))
      );
      if (typeof res?.unreadCount === 'number') {
        setUnreadCount(res.unreadCount);
      } else {
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteNotification = async (
    notif: NotificationItem,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    try {
      const res = await apiFetch<{ unreadCount?: number }>(`/notifications/${notif.id}`, {
        method: 'DELETE',
      });
      setNotifications((prev) => prev.filter((item) => item.id !== notif.id));
      if (typeof res?.unreadCount === 'number') {
        setUnreadCount(res.unreadCount);
      } else if (notif.is_read === 0) {
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    } catch (err: any) {
      toast.error(err?.message || 'Unable to dismiss notification.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiFetch('/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      setUnreadCount(0);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to mark notifications read.');
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setQuickAddOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (headerMenuRef.current && !headerMenuRef.current.contains(e.target as Node)) {
        setQuickAddOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, []);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await completePasswordChange(currentPassword, newPassword);
      toast.success('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setPwModalOpen(false);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to change password.');
    }
  };

  const normalizedQuery = moduleQuery.trim().toLowerCase();
  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter(
      (item) =>
        (!item.perm || hasPermission(item.perm)) &&
        (!normalizedQuery || item.label.toLowerCase().includes(normalizedQuery))
    ),
  })).filter((g) => g.items.length > 0);

  const canQuickAdd =
    hasPermission('leads:create') ||
    hasPermission('deals:create') ||
    hasPermission('activities:create');

  const pageMeta = PAGE_LABELS[activePage] || { title: 'Workspace', group: 'CRM' };

  const sidebarContent = (isMobile = false) => {
    const isExpanded = !collapsed || isMobile;
    return (
      <div className="flex flex-col h-full">
        {/* Brand Header */}
        <div className="h-14 px-3.5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => {
              onNavigate('dashboard');
              setMobileOpen(false);
            }}
            className="flex items-center min-w-0 text-left"
          >
            <BrandLogo
              size="sm"
              showText={isExpanded}
              subtitle="Enterprise Edition"
            />
          </button>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          )}
        </div>

        {/* Zoho-Style Quick Module Filter */}
        {isExpanded && (
          <div className="px-3 pt-3 pb-1 shrink-0">
            <div className="relative">
              <Search
                className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={moduleQuery}
                onChange={(e) => setModuleQuery(e.target.value)}
                placeholder="Search modules..."
                aria-label="Filter CRM modules"
                className="w-full h-8 pl-8 pr-7 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#635BDB] transition-colors"
              />
              {moduleQuery && (
                <button
                  type="button"
                  onClick={() => setModuleQuery('')}
                  aria-label="Clear module filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Module Navigation Rail */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
          {visibleGroups.length === 0 ? (
            <p className="px-3 py-4 text-xs text-slate-400 text-center">No modules match</p>
          ) : (
            visibleGroups.map((group) => (
              <div key={group.label}>
                {isExpanded && (
                  <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {group.label}
                  </p>
                )}
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activePage === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={active ? 'page' : undefined}
                        onClick={() => {
                          onNavigate(item.id);
                          setMobileOpen(false);
                        }}
                        title={!isExpanded ? item.label : undefined}
                        className={`w-full flex items-center ${
                          isExpanded ? 'gap-2.5 px-2' : 'justify-center px-0'
                        } h-9 rounded-lg text-[13px] font-medium transition-colors ${
                          active
                            ? 'bg-[#635BDB] text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        <span
                          className={`h-6 w-6 rounded-md inline-flex items-center justify-center shrink-0 transition-colors ${
                            active
                              ? 'bg-white/20 text-white'
                              : `${item.iconBg} ${item.iconColor}`
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        </span>
                        {isExpanded && (
                          <span className="truncate flex-1 text-left">{item.label}</span>
                        )}
                        {isExpanded && item.id === 'notifications' && unreadCount > 0 && (
                          <span
                            className={`text-[11px] font-mono tabular-nums font-semibold ${
                              active ? 'text-white/95' : 'text-[#635BDB] dark:text-[#A5B4FC]'
                            }`}
                          >
                            {unreadCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </nav>

        {/* Bottom Utility Slot */}
        {hasPermission('dashboard:tv') && (
          <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => {
                onNavigate('tv');
                setMobileOpen(false);
              }}
              className="w-full h-9 flex items-center justify-center gap-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-900/50 hover:border-[#635BDB] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#635BDB] dark:hover:text-[#A5B4FC] transition-colors whitespace-nowrap"
              title="Open Office TV Display Mode"
            >
              <span className="h-5 w-5 rounded-md bg-cyan-500/12 dark:bg-cyan-400/15 text-cyan-600 dark:text-cyan-400 inline-flex items-center justify-center shrink-0">
                <Monitor className="h-3.5 w-3.5 shrink-0" />
              </span>
              {isExpanded && <span>Office TV Mode</span>}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0B1120] text-[#172033] dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#635BDB] focus:text-white focus:text-xs focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* Desktop Enterprise Rail */}
      <aside
        aria-label="Workspace navigation"
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800 transition-[width] duration-200 no-print ${
          collapsed ? 'w-[64px]' : 'w-[244px]'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile workspace navigation"
          className="fixed inset-0 z-50 lg:hidden bg-slate-950/50 backdrop-blur-[2px] flex"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="w-[272px] max-w-[85vw] h-[100dvh] bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Zoho-Style Top Utility Header */}
        <header className="h-14 sticky top-0 z-30 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="lg:hidden flex items-center min-w-0"
              aria-label="Go to Sosapient CRM Home Dashboard"
            >
              <BrandLogo size="sm" />
            </button>
            <nav aria-label="Breadcrumb" className="hidden lg:flex items-center gap-1.5 text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 font-medium whitespace-nowrap">
                {pageMeta.group}
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-300 dark:text-slate-700 shrink-0" />
              <span className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                {pageMeta.title}
              </span>
            </nav>
          </div>

          <div ref={headerMenuRef} className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Global Search */}
            <div className="hidden md:flex items-center relative w-56 lg:w-64 xl:w-80">
              <Search
                className="h-3.5 w-3.5 text-slate-400 absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search leads and deals"
                value={globalSearch}
                onChange={(e) => onGlobalSearchChange(e.target.value)}
                placeholder="Search leads and deals..."
                className="w-full h-9 pl-8.5 pr-7 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-[#635BDB]/35 focus:border-[#635BDB] transition-colors"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => onGlobalSearchChange('')}
                  aria-label="Clear global search"
                  className="absolute right-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Quick Create (+) */}
            {canQuickAdd && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setQuickAddOpen((o) => !o);
                    setNotifOpen(false);
                    setProfileOpen(false);
                  }}
                  aria-expanded={quickAddOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 shadow-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Quick Add</span>
                </button>
                {quickAddOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-52 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl py-1.5 z-40"
                  >
                    <p className="px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Create Record
                    </p>
                    {hasPermission('leads:create') && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setQuickAddOpen(false);
                          onQuickAdd('lead');
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5"
                      >
                        <Zap className="h-3.5 w-3.5 text-[#635BDB] dark:text-[#A5B4FC]" />
                        <span>New Lead</span>
                      </button>
                    )}
                    {hasPermission('deals:create') && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setQuickAddOpen(false);
                          onQuickAdd('deal');
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5"
                      >
                        <Briefcase className="h-3.5 w-3.5 text-[#635BDB] dark:text-[#A5B4FC]" />
                        <span>New Deal</span>
                      </button>
                    )}
                    {hasPermission('activities:create') && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setQuickAddOpen(false);
                          onQuickAdd('activity');
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5"
                      >
                        <CalendarClock className="h-3.5 w-3.5 text-[#635BDB] dark:text-[#A5B4FC]" />
                        <span>Schedule Activity</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Quick Setup Gear */}
            {hasPermission('settings:manage') && (
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className={`hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                  activePage === 'settings'
                    ? 'bg-[#635BDB]/10 text-[#635BDB] dark:text-[#A5B4FC]'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
                aria-label="CRM Settings"
                title="CRM Settings"
              >
                <Settings className="h-4 w-4" />
              </button>
            )}

            {/* Theme Switcher */}
            <button
              type="button"
              onClick={toggleTheme}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
              aria-label="Toggle theme"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            {canReadNotifications && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    const nextOpen = !notifOpen;
                    setNotifOpen(nextOpen);
                    setQuickAddOpen(false);
                    setProfileOpen(false);
                    if (nextOpen) {
                      void loadNotifications();
                    }
                  }}
                  className={`relative h-9 w-9 inline-flex items-center justify-center rounded-lg transition-colors ${
                    notifOpen
                      ? 'bg-[#635BDB]/10 text-[#635BDB] dark:text-[#A5B4FC]'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                  aria-label={
                    unreadCount > 0
                      ? `Notifications (${unreadCount} unread)`
                      : 'Notifications'
                  }
                  aria-expanded={notifOpen}
                  aria-haspopup="dialog"
                  title={
                    unreadCount > 0
                      ? `${unreadCount} unread alert${unreadCount === 1 ? '' : 's'}`
                      : 'Notifications'
                  }
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span
                      data-testid="header-unread-badge"
                      className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#635BDB] text-white text-[10px] font-mono tabular-nums font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#111827]"
                    >
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div
                    role="dialog"
                    aria-label="Real-time CRM notifications"
                    className="absolute right-0 mt-2 w-[26rem] max-w-[calc(100vw-1.5rem)] bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl z-40 overflow-hidden"
                  >
                    <div className="px-4 py-3 bg-slate-50/90 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-display font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {user?.role === 'Admin' ? 'Admin Alerts' : 'Notifications'}
                          </span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {unreadCount} unread
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          {socketLive && (
                            <span
                              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap"
                              title="Real-time WebSocket stream connected"
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                                aria-hidden="true"
                              />
                              <span>Live</span>
                            </span>
                          )}
                          {unreadCount > 0 && (
                            <button
                              type="button"
                              onClick={handleMarkAllRead}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:underline whitespace-nowrap shrink-0"
                            >
                              <CheckCheck className="h-3 w-3 text-[#635BDB] dark:text-[#A5B4FC]" />
                              <span>Mark all read</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80">
                          <button
                            type="button"
                            onClick={() => setNotifFilter('all')}
                            className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                              notifFilter === 'all'
                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                            }`}
                          >
                            All
                          </button>
                          <button
                            type="button"
                            onClick={() => setNotifFilter('unread')}
                            className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                              notifFilter === 'unread'
                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                            }`}
                          >
                            Unread ({unreadCount})
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            onNavigate('notifications');
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline whitespace-nowrap shrink-0"
                        >
                          <span>View all</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {(() => {
                        const displayed =
                          notifFilter === 'unread'
                            ? notifications.filter((n) => n.is_read === 0)
                            : notifications;

                        if (notifLoading && notifications.length === 0) {
                          return (
                            <div className="p-5 space-y-3">
                              {[0, 1, 2].map((idx) => (
                                <div key={idx} className="space-y-1.5 animate-pulse">
                                  <div className="h-3 w-40 bg-slate-200 dark:bg-slate-800 rounded" />
                                  <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
                                </div>
                              ))}
                            </div>
                          );
                        }

                        if (displayed.length === 0) {
                          return (
                            <div className="px-6 py-8 text-center space-y-1">
                              <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                                {notifFilter === 'unread'
                                  ? 'No unread alerts'
                                  : 'You are all caught up'}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                Real-time lead updates, conversions, and account alerts appear here.
                              </p>
                            </div>
                          );
                        }

                        return displayed.map((n) => {
                          const eventLabel = n.event_type
                            ? NOTIFICATION_EVENT_LABELS[n.event_type] || ''
                            : '';
                          const clickable = Boolean(n.entity_id && onOpenNotificationRef.current);

                          return (
                            <div
                              key={n.id}
                              onClick={async () => {
                                await handleMarkNotificationRead(n);
                                setNotifOpen(false);
                                onOpenNotificationRef.current?.(n);
                              }}
                              className={`px-4 py-3 text-xs transition-colors ${
                                clickable ? 'cursor-pointer' : ''
                              } ${
                                n.is_read === 0
                                  ? 'bg-[#635BDB]/5 dark:bg-[#635BDB]/10 hover:bg-[#635BDB]/10'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 min-w-0">
                                  {n.is_read === 0 && (
                                    <span
                                      className="h-1.5 w-1.5 rounded-full bg-[#635BDB] shrink-0"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span className="truncate">{n.title}</span>
                                </p>
                                <div className="flex items-center gap-2 shrink-0">
                                  {n.is_read === 0 && (
                                    <button
                                      type="button"
                                      onClick={(e) => handleMarkNotificationRead(n, e)}
                                      className="text-[10px] font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline whitespace-nowrap"
                                    >
                                      Mark read
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={(e) => handleDeleteNotification(n, e)}
                                    aria-label="Dismiss notification"
                                    title="Dismiss"
                                    className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>

                              <p className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                                {n.message}
                              </p>

                              <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px] text-slate-400">
                                <span className="truncate font-mono tabular-nums">
                                  {[eventLabel, n.actor_name, formatDateTime(n.created_at)]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </span>
                                {clickable && (
                                  <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#635BDB] dark:text-[#A5B4FC] shrink-0 whitespace-nowrap">
                                    <span>Open</span>
                                    <ArrowRight className="h-2.5 w-2.5" />
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Divider */}
            <div className="hidden sm:block h-5 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" aria-hidden="true" />

            {/* User Profile */}
            {user && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((o) => !o);
                    setNotifOpen(false);
                    setQuickAddOpen(false);
                  }}
                  aria-expanded={profileOpen}
                  className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Avatar name={`${user.first_name} ${user.last_name}`} color={user.avatar_color} size="sm" />
                  <div className="hidden sm:block text-left leading-tight">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {user.first_name} {user.last_name}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {user.role}
                    </p>
                  </div>
                  <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-slate-400" />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl py-1.5 z-40">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                      <p className="text-xs font-display font-semibold text-slate-900 dark:text-slate-100">
                        {user.first_name} {user.last_name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {user.email}
                      </p>
                      <p className="text-[11px] text-[#635BDB] dark:text-[#A5B4FC] font-medium mt-1">
                        {user.role} · {user.department}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        setPwModalOpen(true);
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-slate-400" />
                      <span>Change Password</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        logout();
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2.5"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-5 lg:p-6 max-w-[1920px] w-full mx-auto">
          {children}
        </main>
      </div>

      <Modal
        open={pwModalOpen}
        onClose={() => setPwModalOpen(false)}
        title="Change Password"
        subtitle="Updating your password signs out other active sessions."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label htmlFor="crm-current-password" className={CRM_LABEL}>
              Current Password
            </label>
            <input
              id="crm-current-password"
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className={CRM_INPUT}
            />
          </div>
          <div>
            <label htmlFor="crm-new-password" className={CRM_LABEL}>
              New Password (min 8 characters)
            </label>
            <input
              id="crm-new-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={CRM_INPUT}
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setPwModalOpen(false)}
              className={CRM_BTN_SECONDARY}
            >
              Cancel
            </button>
            <button type="submit" className={CRM_BTN_PRIMARY}>
              Update Password
            </button>
          </div>
        </form>
      </Modal>

      <AiAssistantWidget
        activePage={activePage}
        onNavigate={onNavigate}
        onSelectSearch={onGlobalSearchChange}
      />
    </div>
  );
}
