import { io, type Socket } from 'socket.io-client';
import { API_BASE, getAccessToken, setAccessToken, unwrapApiPayload } from '../api/client';
import type { NotificationItem } from '../types/crm';

export interface CrmActivityPayload {
  id: string;
  title: string;
  message: string;
  type: NotificationItem['type'];
  event_type: string;
  priority: 'normal' | 'high';
  entity_type: string;
  entity_id: string;
  actor_id?: string | null;
  actor_name?: string;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface CrmSocketHandlers {
  onReady?: (payload: {
    userId: string;
    role: string;
    unreadCount?: number;
    connectedAt?: string;
  }) => void;
  onDisconnect?: (reason: string) => void;
  onNotificationNew?: (payload: { notification: NotificationItem; unreadCount?: number }) => void;
  onNotificationSync?: (payload: { unreadCount?: number; readId?: string; markAll?: boolean }) => void;
  onCrmActivity?: (payload: CrmActivityPayload) => void;
  onConnectError?: (err: Error) => void;
}

let socketInstance: Socket | null = null;
let socketRefreshInFlight: Promise<string | null> | null = null;
const activeSubscribers = new Set<CrmSocketHandlers>();

export function isCrmSocketConnected(): boolean {
  return Boolean(socketInstance?.connected);
}

async function refreshSocketAccessToken(): Promise<string | null> {
  if (socketRefreshInFlight) return socketRefreshInFlight;
  socketRefreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'VantageCRM',
        },
      });
      if (!res.ok) return null;
      const raw = await res.json();
      const data = unwrapApiPayload<{ accessToken?: string }>(raw);
      if (data?.accessToken) {
        setAccessToken(data.accessToken);
        return data.accessToken;
      }
      return null;
    } catch {
      return null;
    } finally {
      socketRefreshInFlight = null;
    }
  })();
  return socketRefreshInFlight;
}

function resolveSocketOrigin(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL || '').trim();
  if (/^https?:\/\//i.test(configured)) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fallback to same origin
    }
  }
  return typeof window !== 'undefined' ? window.location.origin : '';
}

function attachCoreListeners(sock: Socket) {
  sock.on(
    'socket:ready',
    (payload: { userId: string; role: string; unreadCount?: number; connectedAt?: string }) => {
      for (const sub of activeSubscribers) {
        sub.onReady?.(payload);
      }
    }
  );

  sock.on('disconnect', (reason: string) => {
    for (const sub of activeSubscribers) {
      sub.onDisconnect?.(reason);
    }
  });

  sock.on('notification:new', (payload: { notification: NotificationItem; unreadCount?: number }) => {
    for (const sub of activeSubscribers) {
      sub.onNotificationNew?.(payload);
    }
  });

  sock.on(
    'notification:sync',
    (payload: { unreadCount?: number; readId?: string; markAll?: boolean }) => {
      for (const sub of activeSubscribers) {
        sub.onNotificationSync?.(payload);
      }
    }
  );

  sock.on('crm:activity', (payload: CrmActivityPayload) => {
    for (const sub of activeSubscribers) {
      sub.onCrmActivity?.(payload);
    }
  });

  sock.on('connect_error', (err: Error) => {
    const msg = String(err?.message || '').toLowerCase();
    if (msg.includes('expired') || msg.includes('token') || msg.includes('authentication')) {
      void refreshSocketAccessToken();
    }
    for (const sub of activeSubscribers) {
      sub.onConnectError?.(err);
    }
  });
}

export function connectCrmSocket(explicitToken?: string | null): Socket | null {
  if (typeof window === 'undefined') return null;
  const token = explicitToken ?? getAccessToken();
  if (!token) return null;

  if (socketInstance) {
    socketInstance.auth = (cb) => cb({ token: getAccessToken() || token });
    if (!socketInstance.connected) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  const origin = resolveSocketOrigin();
  socketInstance = io(origin, {
    path: '/socket.io',
    auth: (cb) => cb({ token: getAccessToken() || token }),
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    withCredentials: true,
  });

  attachCoreListeners(socketInstance);
  return socketInstance;
}

export function disconnectCrmSocket(): void {
  if (!socketInstance) return;
  try {
    socketInstance.removeAllListeners();
    socketInstance.disconnect();
  } finally {
    socketInstance = null;
  }
}

export function subscribeCrmSocketEvents(handlers: CrmSocketHandlers): () => void {
  activeSubscribers.add(handlers);
  return () => {
    activeSubscribers.delete(handlers);
  };
}
