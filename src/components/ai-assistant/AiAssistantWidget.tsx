import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  History,
  Loader2,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  RotateCcw,
  Search,
  ShieldCheck,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import type { PageId } from '../../types/crm';
import {
  confirmAiPendingAction,
  deleteAiConversation,
  fetchAiConversationMessages,
  fetchAiConversations,
  fetchAiSuggestions,
  streamAiChat,
  submitAiMessageFeedback,
  subscribeActiveCrmAiContext,
  type AiActiveContextEntity,
  type AiConversationItem,
  type AiMessageItem,
} from '../../services/aiService';
import { AiSourceCards } from './AiSourceCards';

function AiBrandEmblem({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3" y="3" width="8" height="8" rx="2.2" fill="currentColor" opacity="0.95" />
      <rect x="13" y="3" width="8" height="8" rx="4" fill="currentColor" opacity="0.55" />
      <rect x="3" y="13" width="8" height="8" rx="4" fill="currentColor" opacity="0.55" />
      <rect x="13" y="13" width="8" height="8" rx="2.2" fill="currentColor" opacity="0.95" />
    </svg>
  );
}

function renderInlineFormatted(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-slate-950 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800/90 border border-slate-200/70 dark:border-slate-700/70 font-mono text-[12px] text-[#4F46E5] dark:text-[#A5B4FC] tabular-nums"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

function parseTableBlock(tableLines: string[]) {
  const rows = tableLines
    .map((line) =>
      line
        .trim()
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim())
    )
    .filter((cells) => cells.length > 0);
  if (rows.length < 2) return null;
  const isSeparator = rows[1].every((cell) => /^:?-{2,}:?$/.test(cell));
  if (!isSeparator) return null;
  return {
    headers: rows[0],
    body: rows.slice(2),
  };
}

function SafeMessageBody({ content }: { content: string }) {
  const rawLines = String(content || '').split('\n');
  const blocks: React.ReactNode[] = [];

  let i = 0;
  while (i < rawLines.length) {
    const trimmed = rawLines[i].trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i += 1;
      while (i < rawLines.length && !rawLines[i].trim().startsWith('```')) {
        codeLines.push(rawLines[i]);
        i += 1;
      }
      if (i < rawLines.length && rawLines[i].trim().startsWith('```')) i += 1;
      blocks.push(
        <pre
          key={`code-${i}`}
          className="my-2 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-3 font-mono text-[12px] leading-relaxed"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Markdown table block
    if (trimmed.includes('|') && i + 1 < rawLines.length && rawLines[i + 1].trim().includes('---')) {
      const tableLines: string[] = [];
      while (i < rawLines.length && rawLines[i].trim().includes('|')) {
        tableLines.push(rawLines[i]);
        i += 1;
      }
      const parsed = parseTableBlock(tableLines);
      if (parsed) {
        blocks.push(
          <div
            key={`table-${i}`}
            className="my-2.5 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
          >
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70">
                  {parsed.headers.map((h, hIdx) => (
                    <th
                      key={hIdx}
                      className="px-3 py-2 font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      {renderInlineFormatted(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {parsed.body.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-3 py-2 text-slate-700 dark:text-slate-300 tabular-nums align-top"
                      >
                        {renderInlineFormatted(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    // Headings
    if (/^#{1,3}\s+/.test(trimmed)) {
      const text = trimmed.replace(/^#{1,3}\s+/, '');
      blocks.push(
        <h4
          key={`h-${i}`}
          className="text-[14px] font-display font-bold text-slate-950 dark:text-white pt-1.5 tracking-tight"
        >
          {renderInlineFormatted(text)}
        </h4>
      );
      i += 1;
      continue;
    }

    // Bullet list items
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < rawLines.length && /^[-*•]\s+/.test(rawLines[i].trim())) {
        items.push(rawLines[i].trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="space-y-1.5 pl-0.5">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#635BDB] dark:bg-[#818CF8] mt-2 shrink-0"
                aria-hidden="true"
              />
              <span className="flex-1 min-w-0">{renderInlineFormatted(item)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list items
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: Array<{ num: string; body: string }> = [];
      while (i < rawLines.length && /^\d+\.\s+/.test(rawLines[i].trim())) {
        const m = rawLines[i].trim().match(/^(\d+\.)\s+(.*)$/);
        items.push({ num: m?.[1] || '', body: m?.[2] || rawLines[i].trim() });
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="space-y-1.5 pl-0.5">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <span className="font-mono tabular-nums text-[12px] font-semibold text-[#635BDB] dark:text-[#A5B4FC] mt-0.5 shrink-0 min-w-[20px]">
                {item.num}
              </span>
              <span className="flex-1 min-w-0">{renderInlineFormatted(item.body)}</span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Standard paragraph
    blocks.push(
      <p key={`p-${i}`} className="text-slate-700 dark:text-slate-200">
        {renderInlineFormatted(trimmed)}
      </p>
    );
    i += 1;
  }

  return (
    <div className="space-y-2.5 text-[14px] leading-[1.65] break-words tabular-nums">
      {blocks}
    </div>
  );
}

function formatMessageTime(iso?: string) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function formatRelativeDay(iso?: string) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - d.getTime()) / 86400000);
    if (diffDays === 0) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return d.toLocaleDateString([], { weekday: 'short' });
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

const PAGE_DISPLAY_LABELS: Record<PageId, string> = {
  dashboard: 'Dashboard',
  leads: 'Leads',
  'lead-assignments': 'Lead Assignments',
  emails: 'Email Templates',
  deals: 'Deals',
  pipeline: 'Sales Pipeline',
  activities: 'Activities',
  analytics: 'Analytics',
  targets: 'Sales Targets',
  notifications: 'Notifications',
  users: 'Users',
  roles: 'Roles',
  audit: 'Audit Logs',
  settings: 'Settings',
  tv: 'TV Display',
};

export function AiAssistantWidget({
  activePage,
  onNavigate,
  onSelectSearch,
}: {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onSelectSearch: (q: string) => void;
}) {
  const { user } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [historyQuery, setHistoryQuery] = useState('');
  const [conversations, setConversations] = useState<AiConversationItem[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiMessageItem[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [lastFailedPrompt, setLastFailedPrompt] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [activeEntityContext, setActiveEntityContext] = useState<AiActiveContextEntity | null>(null);

  useEffect(() => {
    return subscribeActiveCrmAiContext(setActiveEntityContext);
  }, []);

  const abortRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const userInitials = useMemo(() => {
    if (!user) return 'U';
    return `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.toUpperCase() || 'U';
  }, [user]);

  const filteredConversations = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, historyQuery]);

  // Global shortcut Cmd+J / Ctrl+J to toggle AI Assistant
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape' && open) {
        if (showHistory) setShowHistory(false);
        else setOpen(false);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [open, showHistory]);

  // Lock body scroll on mobile/open dialog
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    if (window.innerWidth < 768) {
      document.body.style.overflow = 'hidden';
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 140);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(timer);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    fetchAiSuggestions(activePage).then(setSuggestions).catch(() => {});
  }, [open, activePage]);

  useEffect(() => {
    if (!open) return;
    fetchAiConversations().then(setConversations).catch(() => {});
  }, [open]);

  // Auto-resize composer textarea cleanly
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [input, open, expanded]);

  // Auto-scroll when new tokens arrive if near bottom
  useEffect(() => {
    const scroller = scrollContainerRef.current;
    if (!scroller) return;
    const distFromBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    if (distFromBottom < 180 || streaming) {
      bottomRef.current?.scrollIntoView({ behavior: streaming ? 'auto' : 'smooth' });
    }
  }, [messages, statusText, streaming]);

  const handleScrollCheck = () => {
    const scroller = scrollContainerRef.current;
    if (!scroller) return;
    const distFromBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    setShowScrollBottom(distFromBottom > 180);
  };

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    setShowScrollBottom(false);
  };

  const loadConversation = async (id: string) => {
    try {
      const data = await fetchAiConversationMessages(id);
      setActiveConversationId(id);
      setMessages(data.messages || []);
      setShowHistory(false);
      setErrorBanner('');
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'auto' }), 40);
    } catch (err: any) {
      toast.error(err?.message || 'Could not load conversation.');
    }
  };

  const handleNewChat = () => {
    abortRef.current?.abort();
    setStreaming(false);
    setStatusText('');
    setActiveConversationId(null);
    setMessages([]);
    setShowHistory(false);
    setErrorBanner('');
    setLastFailedPrompt('');
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  const handleDeleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteAiConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) handleNewChat();
      toast.success('Conversation deleted.');
    } catch (err: any) {
      toast.error(err?.message || 'Unable to delete conversation.');
    }
  };

  const handleStopStreaming = () => {
    abortRef.current?.abort();
    setStreaming(false);
    setStatusText('');
  };

  const sendMessage = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text || streaming) return;

    setInput('');
    setErrorBanner('');
    setLastFailedPrompt('');
    setStreaming(true);
    setStatusText('Analyzing your CRM request...');

    const nowIso = new Date().toISOString();
    const tempUserId = `temp-user-${Date.now()}`;
    const tempAssistantId = `temp-ai-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      { id: tempUserId, conversationId: activeConversationId || '', role: 'user', content: text, created_at: nowIso },
      { id: tempAssistantId, conversationId: activeConversationId || '', role: 'assistant', content: '', created_at: nowIso },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamAiChat({
        message: text,
        conversationId: activeConversationId,
        contextPage: activePage,
        contextEntity: activeEntityContext
          ? { type: activeEntityContext.type, id: activeEntityContext.id }
          : null,
        signal: controller.signal,
        onStatus: (st) => setStatusText(st),
        onToken: (delta) => {
          setStatusText('');
          setMessages((prev) =>
            prev.map((m) => (m.id === tempAssistantId ? { ...m, content: `${m.content}${delta}` } : m))
          );
        },
        onDone: (payload) => {
          setActiveConversationId(payload.conversationId);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId
                ? {
                    ...payload.message,
                    sources: payload.sources,
                    pendingAction: payload.pendingAction || payload.message.pendingAction,
                  }
                : m
            )
          );
          fetchAiConversations().then(setConversations).catch(() => {});
        },
        onError: (errMsg) => {
          setErrorBanner(errMsg);
          setLastFailedPrompt(text);
          setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId));
        },
      });
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setErrorBanner(err?.message || 'Unable to reach AI CRM Assistant.');
        setLastFailedPrompt(text);
        setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId));
      }
    } finally {
      setStreaming(false);
      setStatusText('');
      abortRef.current = null;
    }
  };

  const handleCopy = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      toast.error('Copy failed.');
    }
  };

  const handleFeedback = async (messageId: string, rating: 'up' | 'down') => {
    if (messageId.startsWith('temp-')) return;
    try {
      await submitAiMessageFeedback(messageId, rating);
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, feedback: { rating } } : m)));
      toast.success(rating === 'up' ? 'Marked helpful.' : 'Feedback recorded.');
    } catch (err: any) {
      toast.error(err?.message || 'Could not submit feedback.');
    }
  };

  const handleActionDecision = async (messageId: string, actionId: string, decision: 'confirm' | 'cancel') => {
    setActionBusyId(actionId);
    try {
      const res = await confirmAiPendingAction(messageId, actionId, decision);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId && m.pendingAction
            ? { ...m, pendingAction: { ...m.pendingAction, status: decision === 'confirm' ? 'executed' : 'cancelled' } }
            : m
        )
      );
      if (decision === 'confirm') toast.success(res.message || 'CRM record updated.');
      else toast.info('Action cancelled.');
    } catch (err: any) {
      toast.error(err?.message || 'Action failed.');
    } finally {
      setActionBusyId(null);
    }
  };

  if (!user) return null;

  const historyListContent = (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-slate-200/80 dark:border-slate-800 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-display font-semibold text-slate-900 dark:text-slate-100">
            Conversations
          </span>
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-medium transition-colors whitespace-nowrap"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>New chat</span>
          </button>
        </div>
        <div className="relative">
          <Search
            className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={historyQuery}
            onChange={(e) => setHistoryQuery(e.target.value)}
            placeholder="Search past chats..."
            aria-label="Search past conversations"
            className="w-full pl-8 pr-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#635BDB]"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filteredConversations.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {conversations.length === 0 ? 'No conversations yet' : 'No matching chats'}
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
              {conversations.length === 0
                ? 'Your recent CRM queries appear here automatically.'
                : 'Try a different keyword.'}
            </p>
          </div>
        ) : (
          filteredConversations.map((c) => {
            const isActive = activeConversationId === c.id;
            return (
              <div
                key={c.id}
                onClick={() => loadConversation(c.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    loadConversation(c.id);
                  }
                }}
                className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left cursor-pointer transition-colors min-h-[44px] ${
                  isActive
                    ? 'bg-[#635BDB]/10 dark:bg-[#635BDB]/20 text-[#4F46E5] dark:text-[#C7D2FE]'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className={`text-xs truncate ${isActive ? 'font-semibold' : 'font-medium'}`}>
                    {c.title}
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums truncate">
                    {formatRelativeDay(c.lastMessageAt)}
                    {c.messageCount ? ` · ${c.messageCount} msgs` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleDeleteConversation(c.id, e)}
                  aria-label={`Delete ${c.title}`}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100 transition-all shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Floating Launcher Trigger — Respects Mobile Sticky Cap & Clean Brand Presence */}
      <AnimatePresence>
        {!open && (
          <motion.button
            type="button"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.94 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={() => setOpen(true)}
            aria-label="Open SoSapient AI CRM Assistant (Ctrl+J)"
            className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 no-print group inline-flex items-center gap-2.5 sm:gap-3 h-12 sm:h-[52px] px-3.5 sm:pl-4 sm:pr-4 rounded-2xl bg-[#111827] dark:bg-[#635BDB] hover:bg-[#1E293B] dark:hover:bg-[#5249C9] text-white border border-slate-700/60 dark:border-white/15 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.38)] dark:shadow-[0_12px_32px_-8px_rgba(99,91,219,0.5)] transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <span className="h-7 w-7 rounded-lg bg-[#635BDB] dark:bg-white/15 text-white flex items-center justify-center shrink-0">
              <AiBrandEmblem className="h-4 w-4" />
            </span>
            <span className="hidden sm:flex flex-col items-start leading-tight pr-0.5">
              <span className="text-[13px] font-display font-semibold tracking-tight whitespace-nowrap">
                SoSapient AI
              </span>
              <span className="text-[11px] text-slate-300 dark:text-indigo-100/80 whitespace-nowrap">
                Ask live CRM
              </span>
            </span>
            <span className="sm:hidden text-xs font-display font-semibold whitespace-nowrap">
              AI
            </span>
            <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded-md bg-white/10 text-[10px] font-mono text-slate-300 dark:text-white/80 tracking-tight">
              Ctrl J
            </kbd>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Responsive Assistant Dialog: Mobile Full-Viewport Sheet / Tablet Docked Panel / Desktop Dual-Pane Workspace */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
            className={`fixed inset-0 z-50 no-print flex bg-slate-950/45 backdrop-blur-[2px] ${
              expanded ? 'items-center justify-center sm:p-4 lg:p-6' : 'justify-end sm:p-3'
            }`}
            onClick={() => setOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="SoSapient AI CRM Assistant"
          >
            <motion.section
              initial={
                prefersReducedMotion
                  ? false
                  : { opacity: 0, x: expanded ? 0 : 28, y: expanded ? 16 : 0, scale: expanded ? 0.98 : 1 }
              }
              animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, x: expanded ? 0 : 24, y: expanded ? 12 : 0, scale: 0.98 }
              }
              transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className={`relative flex flex-col overflow-hidden bg-white dark:bg-[#0F172A] border-slate-200/90 dark:border-slate-800 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.35)] ${
                expanded
                  ? 'w-full h-[100dvh] sm:h-[min(92dvh,880px)] sm:w-[min(94vw,1080px)] sm:rounded-2xl sm:border'
                  : 'w-full h-[100dvh] sm:h-full sm:w-[460px] md:w-[500px] sm:rounded-2xl sm:border'
              }`}
            >
              {/* Top Workspace Header */}
              <header className="h-16 px-3.5 sm:px-5 border-b border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-2.5 shrink-0 bg-white dark:bg-[#111827]">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-[#635BDB] text-white flex items-center justify-center shrink-0">
                    <AiBrandEmblem className="h-[18px] w-[18px]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-display font-bold tracking-tight text-slate-950 dark:text-white truncate">
                      SoSapient AI
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate">
                        {user.role} scope · {PAGE_DISPLAY_LABELS[activePage]}
                        {activeEntityContext ? ` · Focused: ${activeEntityContext.label}` : ''}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowHistory((s) => !s)}
                    title="Conversation history"
                    aria-label="Toggle conversation history"
                    aria-expanded={showHistory}
                    className={`h-11 w-11 sm:h-10 sm:w-10 rounded-xl inline-flex items-center justify-center transition-colors ${
                      expanded ? 'lg:hidden' : ''
                    } ${
                      showHistory
                        ? 'bg-[#635BDB]/12 text-[#635BDB] dark:text-[#A5B4FC]'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <History className="h-[18px] w-[18px]" />
                  </button>

                  <button
                    type="button"
                    onClick={handleNewChat}
                    title="New conversation"
                    aria-label="Start new conversation"
                    className="h-11 w-11 sm:h-10 sm:w-10 rounded-xl inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    <MessageSquarePlus className="h-[18px] w-[18px]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpanded((e) => !e)}
                    title={expanded ? 'Dock panel' : 'Expand workspace'}
                    aria-label={expanded ? 'Switch to compact drawer' : 'Expand to full workspace'}
                    className="hidden sm:inline-flex h-10 w-10 rounded-xl items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    {expanded ? <Minimize2 className="h-[17px] w-[17px]" /> : <Maximize2 className="h-[17px] w-[17px]" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    title="Close (Esc)"
                    aria-label="Close AI Assistant"
                    className="h-11 w-11 sm:h-10 sm:w-10 rounded-xl inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    <X className="h-[18px] w-[18px]" />
                  </button>
                </div>
              </header>

              {/* Main Body: Optional Persistent Left Rail in Expanded Desktop Mode + Chat Stage */}
              <div className="flex-1 flex min-h-0 relative overflow-hidden">
                {/* Persistent Conversation Sidebar (Desktop Expanded Mode) */}
                {expanded && (
                  <aside
                    aria-label="Conversation history"
                    className="hidden lg:flex flex-col w-[264px] shrink-0 border-r border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1120]/80"
                  >
                    {historyListContent}
                  </aside>
                )}

                {/* Slide-over History Drawer (Mobile & Docked Modes) */}
                <AnimatePresence>
                  {showHistory && (
                    <motion.div
                      initial={{ opacity: 0, x: -16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -16 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className={`absolute inset-0 z-20 flex bg-slate-950/25 ${expanded ? 'lg:hidden' : ''}`}
                      onClick={() => setShowHistory(false)}
                    >
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-[86%] max-w-[300px] h-full bg-slate-50 dark:bg-[#0B1120] border-r border-slate-200 dark:border-slate-800 shadow-xl"
                      >
                        {historyListContent}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Primary Chat Column */}
                <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#F8FAFC] dark:bg-[#0B1120]">
                  {/* Scrollable Messages Viewport */}
                  <div
                    ref={scrollContainerRef}
                    onScroll={handleScrollCheck}
                    className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-5"
                  >
                    <div className={`mx-auto w-full ${expanded ? 'max-w-3xl' : 'max-w-full'}`}>
                      {messages.length === 0 ? (
                        <div className="py-3 sm:py-6 space-y-6">
                          {/* Welcome Hero Surface */}
                          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6">
                            <div className="flex items-start justify-between gap-4">
                              <div className="space-y-1.5 min-w-0">
                                <p className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC]">
                                  Live CRM Copilot
                                </p>
                                <h3 className="text-lg sm:text-xl font-display font-bold tracking-tight text-slate-950 dark:text-white">
                                  Hello {user.first_name}, what can we check today?
                                </h3>
                                <p className="text-[13px] sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                                  Ask in English, Hindi, or Hinglish. Answers are queried live from MongoDB within your{' '}
                                  <span className="font-medium text-slate-800 dark:text-slate-200">{user.role}</span>{' '}
                                  access scope with verifiable record links.
                                </p>
                              </div>
                            </div>

                            {/* Clean Editorial Capability Row (No Pill Badges) */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800/90 text-xs">
                              <div>
                                <p className="font-semibold text-slate-900 dark:text-slate-100">Live records</p>
                                <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                                  Leads, deals, pipeline, follow-ups
                                </p>
                              </div>
                              <div>
                                <p className="font-semibold text-slate-900 dark:text-slate-100">Verified sources</p>
                                <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                                  Click any card to open the record
                                </p>
                              </div>
                              <div>
                                <p className="font-semibold text-slate-900 dark:text-slate-100">Safe updates</p>
                                <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                                  Every write action asks confirmation
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Contextual Prompt Suggestions */}
                          {suggestions.length > 0 && (
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between px-0.5">
                                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                  Suggested for {PAGE_DISPLAY_LABELS[activePage]}
                                </p>
                                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                                  Tap to ask
                                </span>
                              </div>
                              <div
                                className={`grid gap-2.5 ${
                                  expanded ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                                }`}
                              >
                                {suggestions.map((q) => (
                                  <button
                                    key={q}
                                    type="button"
                                    onClick={() => sendMessage(q)}
                                    className="group min-h-[48px] text-left flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-[#635BDB]/80 dark:hover:border-[#818CF8]/80 hover:bg-slate-50/70 dark:hover:bg-slate-800/60 transition-all duration-150"
                                  >
                                    <span className="text-[13px] font-medium text-slate-800 dark:text-slate-200 leading-snug">
                                      {q}
                                    </span>
                                    <ArrowRight
                                      className="h-4 w-4 text-slate-400 group-hover:text-[#635BDB] dark:group-hover:text-[#A5B4FC] group-hover:translate-x-0.5 transition-all shrink-0"
                                      aria-hidden="true"
                                    />
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-6 pb-2">
                          {messages.map((msg) => {
                            const isUser = msg.role === 'user';
                            const hasPendingAction =
                              !isUser &&
                              msg.pendingAction &&
                              msg.pendingAction.status !== 'none' &&
                              msg.pendingAction.actionId;
                            const timeLabel = formatMessageTime(msg.created_at);

                            if (isUser) {
                              return (
                                <div key={msg.id} className="flex items-start justify-end gap-2.5">
                                  <div className="flex flex-col items-end max-w-[86%] sm:max-w-[78%]">
                                    <div className="rounded-2xl rounded-tr-sm px-4 py-3 bg-[#635BDB] text-white shadow-xs">
                                      <p className="text-[14px] whitespace-pre-wrap leading-relaxed break-words">
                                        {msg.content}
                                      </p>
                                    </div>
                                    {timeLabel && (
                                      <span className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 px-1 tabular-nums">
                                        {timeLabel}
                                      </span>
                                    )}
                                  </div>
                                  <div
                                    className="h-7 w-7 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-[11px] font-display font-semibold flex items-center justify-center shrink-0 mt-0.5"
                                    aria-hidden="true"
                                  >
                                    {userInitials}
                                  </div>
                                </div>
                              );
                            }

                            return (
                              <div key={msg.id} className="flex items-start gap-3">
                                <div
                                  className="h-7 w-7 rounded-lg bg-[#635BDB]/12 dark:bg-[#635BDB]/25 text-[#635BDB] dark:text-[#A5B4FC] flex items-center justify-center shrink-0 mt-0.5"
                                  aria-hidden="true"
                                >
                                  <AiBrandEmblem className="h-3.5 w-3.5" />
                                </div>

                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1.5">
                                    <span className="text-xs font-display font-semibold text-slate-900 dark:text-slate-100">
                                      SoSapient AI
                                    </span>
                                    {timeLabel && (
                                      <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                                        · {timeLabel}
                                      </span>
                                    )}
                                  </div>

                                  <div className="rounded-2xl rounded-tl-sm px-4 py-3.5 bg-white dark:bg-[#111827] border border-slate-200/85 dark:border-slate-800">
                                    {msg.content ? (
                                      <SafeMessageBody content={msg.content} />
                                    ) : (
                                      <div className="flex items-center gap-3 py-1">
                                        <div className="flex items-center gap-1" aria-hidden="true">
                                          <span className="h-1.5 w-1.5 rounded-full bg-[#635BDB] animate-bounce [animation-delay:-0.25s]" />
                                          <span className="h-1.5 w-1.5 rounded-full bg-[#635BDB] animate-bounce [animation-delay:-0.12s]" />
                                          <span className="h-1.5 w-1.5 rounded-full bg-[#635BDB] animate-bounce" />
                                        </div>
                                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                          {statusText || 'Querying live CRM records...'}
                                        </span>
                                      </div>
                                    )}

                                    {/* Confirmation-Gated CRM Action Panel */}
                                    {hasPendingAction && msg.pendingAction && (
                                      <div className="mt-4 p-3.5 rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/75 dark:bg-amber-950/30 space-y-3">
                                        <div className="flex items-center justify-between gap-2 text-xs">
                                          <span className="font-display font-semibold text-amber-950 dark:text-amber-200">
                                            Confirm CRM update
                                          </span>
                                          <span className="text-[11px] font-medium text-amber-800 dark:text-amber-300 capitalize">
                                            {msg.pendingAction.status}
                                          </span>
                                        </div>
                                        <p className="text-[13px] text-amber-950/90 dark:text-amber-100 leading-relaxed">
                                          {msg.pendingAction.summary}
                                        </p>
                                        {msg.pendingAction.status === 'pending' ? (
                                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                            <button
                                              type="button"
                                              disabled={actionBusyId === msg.pendingAction.actionId}
                                              onClick={() =>
                                                handleActionDecision(msg.id, msg.pendingAction!.actionId, 'confirm')
                                              }
                                              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold transition-colors disabled:opacity-60 whitespace-nowrap"
                                            >
                                              {actionBusyId === msg.pendingAction.actionId ? (
                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                              ) : (
                                                <CheckCircle2 className="h-3.5 w-3.5" />
                                              )}
                                              <span>Confirm &amp; Apply</span>
                                            </button>
                                            <button
                                              type="button"
                                              disabled={actionBusyId === msg.pendingAction.actionId}
                                              onClick={() =>
                                                handleActionDecision(msg.id, msg.pendingAction!.actionId, 'cancel')
                                              }
                                              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                                            >
                                              Cancel
                                            </button>
                                          </div>
                                        ) : (
                                          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                            {msg.pendingAction.status === 'executed'
                                              ? 'Confirmed and saved to MongoDB.'
                                              : 'Action cancelled — no changes were made.'}
                                          </p>
                                        )}
                                      </div>
                                    )}

                                    {/* Verified Source Cards */}
                                    {msg.sources && msg.sources.length > 0 && (
                                      <AiSourceCards
                                        sources={msg.sources}
                                        expanded={expanded}
                                        onNavigate={(p) => {
                                          onNavigate(p);
                                          setOpen(false);
                                        }}
                                        onSelectSearch={onSelectSearch}
                                      />
                                    )}
                                  </div>

                                  {/* Message Utility Actions */}
                                  {msg.content && !msg.id.startsWith('temp-') && (
                                    <div className="flex items-center gap-1 mt-1.5 px-1 text-slate-400 dark:text-slate-500">
                                      <button
                                        type="button"
                                        onClick={() => handleCopy(msg.id, msg.content)}
                                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                                        aria-label="Copy response"
                                      >
                                        {copiedId === msg.id ? (
                                          <>
                                            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                            <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                                          </>
                                        ) : (
                                          <>
                                            <Copy className="h-3.5 w-3.5" />
                                            <span>Copy</span>
                                          </>
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleFeedback(msg.id, 'up')}
                                        aria-label="Mark answer helpful"
                                        className={`p-1.5 rounded-lg transition-colors ${
                                          msg.feedback?.rating === 'up'
                                            ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                                            : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200'
                                        }`}
                                      >
                                        <ThumbsUp className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleFeedback(msg.id, 'down')}
                                        aria-label="Mark answer unhelpful"
                                        className={`p-1.5 rounded-lg transition-colors ${
                                          msg.feedback?.rating === 'down'
                                            ? 'text-rose-600 dark:text-rose-400 bg-rose-500/10'
                                            : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200'
                                        }`}
                                      >
                                        <ThumbsDown className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Error Recovery Banner */}
                      {errorBanner && (
                        <div className="mt-4 p-4 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/90 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200 space-y-2.5">
                          <div className="flex items-start gap-2.5">
                            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                            <p className="leading-relaxed">{errorBanner}</p>
                          </div>
                          {lastFailedPrompt && (
                            <button
                              type="button"
                              onClick={() => sendMessage(lastFailedPrompt)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-200 hover:bg-rose-100/60 dark:hover:bg-rose-900/40 transition-colors"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Retry request</span>
                            </button>
                          )}
                        </div>
                      )}

                      <div ref={bottomRef} className="h-2" />
                    </div>
                  </div>

                  {/* Floating Scroll-to-Latest Button */}
                  <AnimatePresence>
                    {showScrollBottom && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                        transition={{ duration: 0.14 }}
                        className="relative flex justify-center pointer-events-none -mt-11 mb-2 z-10"
                      >
                        <button
                          type="button"
                          onClick={scrollToBottom}
                          aria-label="Scroll to latest message"
                          className="pointer-events-auto h-9 px-3.5 rounded-full bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 shadow-md text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:border-[#635BDB] transition-colors"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                          <span>Latest</span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Unified Docked Composer with Mobile Safe-Area Padding */}
                  <div className="px-3.5 sm:px-6 pt-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#111827] shrink-0">
                    <div className={`mx-auto w-full ${expanded ? 'max-w-3xl' : 'max-w-full'}`}>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          sendMessage();
                        }}
                        className="flex items-end gap-2 rounded-2xl border border-slate-200 dark:border-slate-700/90 bg-slate-50/80 dark:bg-[#0B1120] pl-3.5 pr-2 py-2 focus-within:border-[#635BDB] focus-within:bg-white dark:focus-within:bg-[#0B1120] focus-within:ring-4 focus-within:ring-[#635BDB]/10 transition-all"
                      >
                        <textarea
                          ref={inputRef}
                          rows={1}
                          value={input}
                          maxLength={2000}
                          onChange={(e) => setInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              sendMessage();
                            }
                          }}
                          placeholder="Ask about leads, deals, follow-ups in English, Hindi, or Hinglish..."
                          aria-label="Message SoSapient AI Assistant"
                          className="flex-1 resize-none max-h-36 py-1.5 bg-transparent text-[14px] leading-snug text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                        />

                        {streaming ? (
                          <button
                            type="button"
                            onClick={handleStopStreaming}
                            aria-label="Stop generating response"
                            className="h-10 w-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shrink-0 transition-colors"
                          >
                            <Square className="h-4 w-4 fill-current" />
                          </button>
                        ) : (
                          <button
                            type="submit"
                            disabled={!input.trim()}
                            aria-label="Send message"
                            className="h-10 w-10 rounded-xl bg-[#635BDB] hover:bg-[#5249C9] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-white flex items-center justify-center shrink-0 transition-colors"
                          >
                            <ArrowUp className="h-4 w-4 stroke-[2.25]" />
                          </button>
                        )}
                      </form>

                      <div className="flex items-center justify-between gap-2 mt-2 px-1 text-[11px] text-slate-400 dark:text-slate-500">
                        <span className="truncate">
                          Grounded in live MongoDB · Enter to send
                        </span>
                        {input.length > 1400 ? (
                          <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400 shrink-0">
                            {input.length}/2000
                          </span>
                        ) : (
                          <span className="hidden sm:inline shrink-0">
                            Shift+Enter new line
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
