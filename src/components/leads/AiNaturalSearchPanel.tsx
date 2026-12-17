import React, { useState } from 'react';
import {
  ArrowRight,
  Clock,
  Flame,
  Loader2,
  PhoneCall,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  fetchLeadRecommendations,
  runNaturalLeadSearch,
  type AiLeadRecommendationItem,
  type AiNaturalSearchResult,
} from '../../services/aiService';
import { formatCurrency, StatusLabel } from '../ui/Primitives';

const SAMPLE_QUERIES = [
  'Show hot leads assigned to me',
  'Find gym leads in Ujjain without a website',
  'Leads with no follow-up',
  'Leads created this month',
];

export function AiNaturalSearchPanel({
  onSelectLeadId,
}: {
  onSelectLeadId: (leadId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<AiNaturalSearchResult | null>(null);

  const [recsOpen, setRecsOpen] = useState(false);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [recs, setRecs] = useState<{
    overdueCount: number;
    goingColdCount: number;
    recommendedContacts: AiLeadRecommendationItem[];
  } | null>(null);

  const handleRunSearch = async (rawQuery?: string) => {
    const q = (rawQuery ?? query).trim();
    if (q.length < 2) {
      toast.error('Enter a natural language search query first.');
      return;
    }
    setQuery(q);
    setSearching(true);
    try {
      const res = await runNaturalLeadSearch(q, 25);
      setResult(res);
    } catch (err: any) {
      toast.error(err?.message || 'AI search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleToggleRecs = async () => {
    if (recsOpen) {
      setRecsOpen(false);
      return;
    }
    setRecsOpen(true);
    setLoadingRecs(true);
    try {
      const res = await fetchLeadRecommendations(6);
      setRecs(res);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load contact recommendations.');
    } finally {
      setLoadingRecs(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleRunSearch();
          }}
          className="flex-1 flex items-center gap-2"
        >
          <div className="relative flex-1">
            <Sparkles className="h-4 w-4 text-[#635BDB] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Ask AI to filter leads (e.g., "Find gym leads in Ujjain without a website" or "Hot leads with no follow-up")...'
              aria-label="AI natural language lead search"
              className="w-full h-9 pl-9 pr-8 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#635BDB]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setResult(null);
                }}
                aria-label="Clear AI search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            <span>AI Search</span>
          </button>
        </form>

        <button
          type="button"
          onClick={handleToggleRecs}
          className={`inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            recsOpen
              ? 'border-[#635BDB] bg-[#635BDB]/10 text-[#4F46E5] dark:text-[#C7D2FE]'
              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#635BDB]/60'
          }`}
        >
          <Flame className="h-3.5 w-3.5 text-amber-500" />
          <span>Who to Contact Next</span>
        </button>
      </div>

      {/* Quick Example Prompts */}
      {!result && !recsOpen && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-slate-400 mr-1">Try:</span>
          {SAMPLE_QUERIES.map((sq) => (
            <button
              key={sq}
              type="button"
              onClick={() => handleRunSearch(sq)}
              className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800/80 hover:bg-[#635BDB]/10 hover:text-[#4F46E5] dark:hover:text-[#C7D2FE] text-slate-600 dark:text-slate-300 transition-colors"
            >
              {sq}
            </button>
          ))}
        </div>
      )}

      {/* Natural Language Search Results */}
      {result && (
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {result.totalMatches} matching lead{result.totalMatches === 1 ? '' : 's'}
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-600 dark:text-slate-400">{result.interpretation}</span>
            </div>
            <button
              type="button"
              onClick={() => setResult(null)}
              className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              Dismiss
            </button>
          </div>

          {result.filterChips.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {result.filterChips.map((chip) => (
                <span
                  key={chip.key}
                  className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#635BDB]/10 text-[#4F46E5] dark:text-[#C7D2FE] border border-[#635BDB]/20"
                >
                  {chip.label}
                </span>
              ))}
            </div>
          )}

          {result.items.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              No authorized leads matched those criteria. Try broadening the city, status, or budget range.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
              {result.items.map((lead) => (
                <button
                  key={lead.id}
                  type="button"
                  onClick={() => onSelectLeadId(lead.id)}
                  className="text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-[#635BDB]/70 bg-slate-50/50 dark:bg-[#0B1120] transition-colors flex flex-col justify-between gap-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {lead.first_name} {lead.last_name}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {lead.company_name}
                        {lead.city ? ` · ${lead.city}` : ''}
                      </p>
                    </div>
                    <StatusLabel status={lead.lead_status} />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                    <span>{formatCurrency(lead.estimated_budget)}</span>
                    <span className="text-[#635BDB] dark:text-[#A5B4FC] font-sans font-medium inline-flex items-center gap-0.5">
                      Open <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Who to Contact Next AI Recommendations */}
      {recsOpen && (
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                AI Priority Queue — Recommended Leads to Contact Next
              </span>
              {recs && (
                <span className="ml-2 text-slate-500">
                  {recs.overdueCount} overdue · {recs.goingColdCount} going cold
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setRecsOpen(false)}
              className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              Hide
            </button>
          </div>

          {loadingRecs ? (
            <div className="py-4 flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#635BDB]" />
              <span>Ranking open leads by urgency, follow-up due dates, and conversion signals...</span>
            </div>
          ) : recs && recs.recommendedContacts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {recs.recommendedContacts.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onSelectLeadId(item.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectLeadId(item.id);
                    }
                  }}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-[#635BDB]/70 bg-slate-50/50 dark:bg-[#0B1120] cursor-pointer space-y-1.5 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.full_name} · {item.company_name}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {formatCurrency(item.estimated_budget)} · Score {item.lead_score}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                        item.urgencyLevel === 'Critical'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                          : item.urgencyLevel === 'High'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {item.urgencyLevel}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                    {item.reasons.join(' · ') || 'Active prospect ready for outreach'}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                    <span className="inline-flex items-center gap-1">
                      <PhoneCall className="h-3 w-3 text-[#635BDB]" />
                      {item.suggestedChannel}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {item.daysUntouched}d idle
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-2">No open leads to prioritize right now.</p>
          )}
        </div>
      )}
    </div>
  );
}
