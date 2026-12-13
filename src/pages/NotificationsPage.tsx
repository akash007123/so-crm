import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../api/client';
import {
  CRM_BTN_SECONDARY,
  DataTableShell,
  ModuleHeader,
  ViewTabsBar,
} from '../components/ui/CrmDesignSystem';
import { EmptyState, formatDateTime, SkeletonRows } from '../components/ui/Primitives';
import type { NotificationItem } from '../types/crm';

export function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: NotificationItem[]; unreadCount: number }>('/notifications');
      setItems(res.items || []);
      setUnreadCount(res.unreadCount || 0);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: string) => {
    await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
    load();
  };

  const markAllRead = async () => {
    await apiFetch('/notifications/read-all', { method: 'POST' });
    toast.success('All notifications marked as read.');
    load();
  };

  const visibleItems = filter === 'unread' ? items.filter((n) => n.is_read === 0) : items;

  return (
    <div className="space-y-4 max-w-4xl">
      <ModuleHeader
        title="Notifications"
        count={unreadCount}
        countLabel="unread"
        subtitle="Real-time alerts for lead assignments, deal stage milestones, and follow-up reminders."
        actions={
          unreadCount > 0 ? (
            <button type="button" onClick={markAllRead} className={CRM_BTN_SECONDARY}>
              <CheckCheck className="h-3.5 w-3.5 text-[#635BDB]" />
              <span>Mark all read</span>
            </button>
          ) : null
        }
      />

      <ViewTabsBar
        activeId={filter}
        onChange={(id) => setFilter(id as 'all' | 'unread')}
        tabs={[
          { id: 'all', label: 'All Alerts', count: items.length },
          { id: 'unread', label: 'Unread', count: unreadCount },
        ]}
      />

      {loading ? (
        <DataTableShell>
          <SkeletonRows rows={5} />
        </DataTableShell>
      ) : visibleItems.length === 0 ? (
        <EmptyState
          title={filter === 'unread' ? 'All caught up' : 'No notifications yet'}
          description={
            filter === 'unread'
              ? 'You have no unread alerts remaining.'
              : 'Lead assignments, deal wins, and scheduled follow-ups will appear here.'
          }
        />
      ) : (
        <DataTableShell>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleItems.map((n) => (
              <div
                key={n.id}
                className={`px-5 py-4 flex items-start justify-between gap-4 transition-colors ${
                  n.is_read === 0
                    ? 'bg-[#635BDB]/5 dark:bg-[#635BDB]/10'
                    : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`mt-0.5 h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                      n.is_read === 0
                        ? 'bg-[#635BDB]/15 text-[#635BDB] dark:text-[#A5B4FC]'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                    }`}
                  >
                    <Bell className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
                      {n.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                      {n.message}
                    </p>
                    <p className="text-[11px] font-mono text-slate-400 mt-1.5">
                      {formatDateTime(n.created_at)}
                    </p>
                  </div>
                </div>
                {n.is_read === 0 && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline whitespace-nowrap shrink-0"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))}
          </div>
        </DataTableShell>
      )}
    </div>
  );
}
