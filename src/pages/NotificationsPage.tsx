import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../api/client';
import {
  CRM_BTN_SECONDARY,
  CRM_SELECT,
  DataTableShell,
  FilterToolbar,
  ModuleHeader,
  ViewTabsBar,
} from '../components/ui/CrmDesignSystem';
import { EmptyState, formatDateTime, SkeletonRows } from '../components/ui/Primitives';
import { subscribeCrmSocketEvents } from '../services/socketClient';
import type { NotificationItem } from '../types/crm';

const EVENT_TYPE_OPTIONS = [
  { value: 'All', label: 'All Activity Types' },
  { value: 'LEAD_STATUS_CHANGED', label: 'Lead Status Changes' },
  { value: 'LEAD_CONVERTED', label: 'Lead Conversions' },
  { value: 'LEAD_LOST', label: 'Lost Leads' },
  { value: 'LEAD_ASSIGNED', label: 'Lead Assignments' },
  { value: 'LEAD_REASSIGNED', label: 'Lead Reassignments' },
  { value: 'LEAD_UPDATED', label: 'Lead Updates' },
  { value: 'TARGET_MILESTONE_REACHED', label: 'Sales Milestone Celebrations' },
  { value: 'USER_CREATED', label: 'New User Accounts' },
];

export function NotificationsPage({
  onOpenNotification,
}: {
  onOpenNotification?: (notif: NotificationItem) => void;
}) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [eventType, setEventType] = useState('All');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '20',
      });
      if (filter === 'unread') qs.set('unreadOnly', 'true');
      if (eventType !== 'All') qs.set('eventType', eventType);

      const res = await apiFetch<{
        items: NotificationItem[];
        unreadCount: number;
        total: number;
        totalPages: number;
      }>(`/notifications?${qs.toString()}`);

      setItems(res.items || []);
      setUnreadCount(res.unreadCount || 0);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [page, filter, eventType]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const unsubscribe = subscribeCrmSocketEvents({
      onReady: () => {
        load();
      },
      onNotificationNew: ({ notification, unreadCount: serverUnread }) => {
        if (!notification?.id) return;
        if (typeof serverUnread === 'number') {
          setUnreadCount(serverUnread);
        }
        const matchesEvent = eventType === 'All' || notification.event_type === eventType;
        if (page === 1 && matchesEvent) {
          setItems((prev) => {
            if (prev.some((x) => x.id === notification.id)) return prev;
            return [notification, ...prev].slice(0, 20);
          });
          setTotal((t) => t + 1);
        }
      },
      onNotificationSync: ({ unreadCount: serverUnread, readId, markAll }) => {
        if (typeof serverUnread === 'number') {
          setUnreadCount(serverUnread);
        }
        if (markAll) {
          setItems((prev) =>
            filter === 'unread' ? [] : prev.map((item) => ({ ...item, is_read: 1 }))
          );
        } else if (readId) {
          setItems((prev) =>
            filter === 'unread'
              ? prev.filter((item) => item.id !== readId)
              : prev.map((item) => (item.id === readId ? { ...item, is_read: 1 } : item))
          );
        }
      },
    });
    return () => unsubscribe();
  }, [page, filter, eventType]);

  const markRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const res = await apiFetch<{ unreadCount?: number }>(`/notifications/${id}/read`, {
        method: 'PATCH',
      });
      if (typeof res?.unreadCount === 'number') {
        setUnreadCount(res.unreadCount);
      } else {
        setUnreadCount((c) => Math.max(0, c - 1));
      }
      setItems((prev) =>
        filter === 'unread'
          ? prev.filter((n) => n.id !== id)
          : prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n))
      );
    } catch (err: any) {
      toast.error(err?.message || 'Unable to mark notification read.');
    }
  };

  const markAllRead = async () => {
    try {
      await apiFetch('/notifications/read-all', { method: 'PATCH' });
      toast.success('All notifications marked as read.');
      setUnreadCount(0);
      if (filter === 'unread') {
        setItems([]);
      } else {
        setItems((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      }
    } catch (err: any) {
      toast.error(err?.message || 'Unable to mark all notifications read.');
    }
  };

  const deleteNotification = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await apiFetch<{ unreadCount?: number }>(`/notifications/${id}`, {
        method: 'DELETE',
      });
      if (typeof res?.unreadCount === 'number') {
        setUnreadCount(res.unreadCount);
      }
      setItems((prev) => prev.filter((n) => n.id !== id));
      setTotal((t) => Math.max(0, t - 1));
    } catch (err: any) {
      toast.error(err?.message || 'Unable to delete notification.');
    }
  };

  return (
    <div className="space-y-4 max-w-4xl">
      <ModuleHeader
        title="Notifications"
        count={unreadCount}
        countLabel="unread"
        subtitle="Real-time alerts for lead status changes, conversions, assignments, and onboarding events."
        actions={
          unreadCount > 0 ? (
            <button type="button" onClick={markAllRead} className={CRM_BTN_SECONDARY}>
              <CheckCheck className="h-3.5 w-3.5 text-[#635BDB]" />
              <span>Mark all read</span>
            </button>
          ) : null
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <ViewTabsBar
          activeId={filter}
          onChange={(id) => {
            setFilter(id as 'all' | 'unread');
            setPage(1);
          }}
          tabs={[
            { id: 'all', label: 'All Alerts', count: filter === 'all' ? total : undefined },
            { id: 'unread', label: 'Unread', count: unreadCount },
          ]}
        />

        <FilterToolbar>
          <select
            aria-label="Filter by activity type"
            value={eventType}
            onChange={(e) => {
              setEventType(e.target.value);
              setPage(1);
            }}
            className={CRM_SELECT}
          >
            {EVENT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </FilterToolbar>
      </div>

      {loading ? (
        <DataTableShell>
          <SkeletonRows rows={5} />
        </DataTableShell>
      ) : items.length === 0 ? (
        <EmptyState
          title={filter === 'unread' ? 'All caught up' : 'No notifications found'}
          description={
            filter === 'unread'
              ? 'You have no unread alerts remaining.'
              : 'Lead status changes, conversions, assignments, and team events will appear here.'
          }
        />
      ) : (
        <DataTableShell>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((n) => {
              const clickable = Boolean(n.entity_id && onOpenNotification);
              return (
                <div
                  key={n.id}
                  onClick={async () => {
                    if (n.is_read === 0) await markRead(n.id);
                    if (clickable) onOpenNotification?.(n);
                  }}
                  className={`px-5 py-4 flex items-start justify-between gap-4 transition-colors ${
                    clickable ? 'cursor-pointer' : ''
                  } ${
                    n.is_read === 0
                      ? 'bg-[#635BDB]/5 dark:bg-[#635BDB]/10 hover:bg-[#635BDB]/8'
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
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
                          {n.title}
                        </p>
                        {n.priority === 'high' && (
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                            Priority
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                        {n.message}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-1.5">
                        {n.actor_name ? `${n.actor_name} · ` : ''}
                        {formatDateTime(n.created_at)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {clickable && (
                      <span className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                        <span>Open</span>
                        <ArrowRight className="h-3 w-3" />
                      </span>
                    )}
                    {n.is_read === 0 && (
                      <button
                        type="button"
                        onClick={(e) => markRead(n.id, e)}
                        className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline whitespace-nowrap"
                      >
                        Mark read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => deleteNotification(n.id, e)}
                      aria-label="Delete notification"
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span className="font-mono tabular-nums">
                Page {page} of {totalPages} · {total} alerts
              </span>
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </DataTableShell>
      )}
    </div>
  );
}
