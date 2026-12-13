import React, { useCallback, useId, useRef, useState } from 'react';
import { ChevronDown, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import type { FaqItem } from '../../data/crmContentData';

interface FaqAccordionProps {
  items: FaqItem[];
  headingLevel?: 'h2' | 'h3';
  defaultOpenIndices?: number[];
  allowMultiple?: boolean;
  showExpandCollapseAll?: boolean;
  ariaLabel?: string;
}

export function FaqAccordion({
  items,
  headingLevel = 'h3',
  defaultOpenIndices = [0],
  allowMultiple = true,
  showExpandCollapseAll = true,
  ariaLabel = 'Frequently asked questions',
}: FaqAccordionProps) {
  const baseId = useId();
  const hintId = `${baseId}-keyboard-hint`;
  const [openIndices, setOpenIndices] = useState<number[]>(() =>
    defaultOpenIndices.filter((idx) => idx >= 0 && idx < items.length)
  );
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const allExpanded = items.length > 0 && openIndices.length === items.length;
  const allPanelIds = items.map((_, idx) => `${baseId}-faq-panel-${idx}`).join(' ');

  const focusTriggerSmoothly = useCallback((targetIndex: number) => {
    const el = buttonRefs.current[targetIndex];
    if (!el) return;

    // Move keyboard focus without abrupt browser jump, then smoothly bring into viewport if needed
    el.focus({ preventScroll: true });
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'nearest',
      });
    }
  }, []);

  const toggleIndex = (idx: number) => {
    const isCurrentlyOpen = openIndices.includes(idx);
    if (allowMultiple) {
      setOpenIndices((prev) =>
        prev.includes(idx)
          ? prev.filter((item) => item !== idx)
          : [...prev, idx].sort((a, b) => a - b)
      );
    } else {
      setOpenIndices((prev) => (prev.includes(idx) ? [] : [idx]));
    }
    setAnnouncement(
      isCurrentlyOpen
        ? `Collapsed question ${idx + 1} of ${items.length}: ${items[idx].question}`
        : `Expanded question ${idx + 1} of ${items.length}: ${items[idx].question}`
    );
  };

  const collapseIndex = (idx: number) => {
    if (!openIndices.includes(idx)) return;
    setOpenIndices((prev) => prev.filter((item) => item !== idx));
    setAnnouncement(`Collapsed question ${idx + 1} of ${items.length}: ${items[idx].question}`);
  };

  const handleExpandCollapseAll = () => {
    if (allExpanded) {
      setOpenIndices([]);
      setAnnouncement(`Collapsed all ${items.length} questions.`);
    } else {
      setOpenIndices(items.map((_, idx) => idx));
      setAnnouncement(`Expanded all ${items.length} questions.`);
    }
  };

  // Full WAI-ARIA APG Accordion Keyboard Navigation (ArrowUp, ArrowDown, Home, End, Escape)
  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const count = items.length;
    if (count === 0) return;

    let targetIndex: number | null = null;
    switch (e.key) {
      case 'ArrowDown':
        targetIndex = (idx + 1) % count;
        break;
      case 'ArrowUp':
        targetIndex = (idx - 1 + count) % count;
        break;
      case 'Home':
        targetIndex = 0;
        break;
      case 'End':
        targetIndex = count - 1;
        break;
      case 'Escape':
        if (openIndices.includes(idx)) {
          e.preventDefault();
          collapseIndex(idx);
          focusTriggerSmoothly(idx);
        }
        return;
      default:
        return;
    }

    if (targetIndex !== null) {
      e.preventDefault();
      focusTriggerSmoothly(targetIndex);
    }
  };

  // Allow Escape from within an expanded answer region to collapse and smoothly return focus to its trigger
  const handlePanelKeyDown = (e: React.KeyboardEvent<HTMLDivElement>, idx: number) => {
    if (e.key === 'Escape' && openIndices.includes(idx)) {
      e.preventDefault();
      collapseIndex(idx);
      focusTriggerSmoothly(idx);
    }
  };

  const HeadingTag = headingLevel;

  return (
    <div className="space-y-4">
      <p id={hintId} className="sr-only">
        Use Up and Down arrow keys to move between questions, Home and End to jump to the first or
        last question, Enter or Space to expand or collapse, and Escape to close an open answer.
      </p>

      {showExpandCollapseAll && allowMultiple && items.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <p aria-hidden="true">
            Keyboard:{' '}
            <kbd className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]">
              ↑
            </kbd>{' '}
            <kbd className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]">
              ↓
            </kbd>{' '}
            <kbd className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]">
              Home
            </kbd>{' '}
            <kbd className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]">
              End
            </kbd>{' '}
            <kbd className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]">
              Esc
            </kbd>
          </p>
          <button
            type="button"
            onClick={handleExpandCollapseAll}
            aria-expanded={allExpanded}
            aria-controls={allPanelIds}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#635BDB] hover:text-[#635BDB] dark:hover:text-[#A5B4FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0B1120] transition-colors"
          >
            {allExpanded ? (
              <>
                <ChevronsDownUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Collapse all</span>
              </>
            ) : (
              <>
                <ChevronsUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Expand all ({items.length})</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Polite screen reader status region for expand/collapse feedback */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <div role="region" aria-label={ariaLabel} className="space-y-3">
        {items.map((item, idx) => {
          const isOpen = openIndices.includes(idx);
          const isFocused = focusedIndex === idx;
          const buttonId = `${baseId}-faq-trigger-${idx}`;
          const panelId = `${baseId}-faq-panel-${idx}`;

          return (
            <article
              key={item.question}
              className={`rounded-xl border transition-[border-color,box-shadow,background-color] duration-200 motion-reduce:transition-none ${
                isFocused
                  ? 'border-[#635BDB] dark:border-[#818CF8] bg-white dark:bg-[#111827] shadow-sm'
                  : isOpen
                    ? 'border-[#635BDB]/50 dark:border-[#818CF8]/50 bg-white dark:bg-[#111827] shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <HeadingTag className="m-0">
                <button
                  ref={(el) => {
                    buttonRefs.current[idx] = el;
                  }}
                  id={buttonId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  aria-describedby={hintId}
                  onClick={() => toggleIndex(idx)}
                  onKeyDown={(e) => handleTriggerKeyDown(e, idx)}
                  onFocus={() => setFocusedIndex(idx)}
                  onBlur={() => setFocusedIndex((curr) => (curr === idx ? null : curr))}
                  className="w-full scroll-mt-24 text-left px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-4 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] focus-visible:ring-inset transition-colors"
                >
                  <span className="flex items-start gap-3.5">
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 inline-flex items-center justify-center h-6 w-6 rounded-md font-mono text-[11px] font-semibold shrink-0 transition-colors duration-200 motion-reduce:transition-none ${
                        isOpen || isFocused
                          ? 'bg-[#635BDB] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-sm sm:text-base font-display font-bold text-slate-900 dark:text-slate-100 leading-snug">
                      {item.question}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                      isOpen
                        ? 'bg-[#635BDB]/10 dark:bg-[#635BDB]/20 text-[#635BDB] dark:text-[#A5B4FC] rotate-180'
                        : 'text-slate-400 dark:text-slate-500 rotate-0'
                    }`}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </span>
                </button>
              </HeadingTag>

              {/* Smooth slide-down and slide-up Tailwind CSS transition with inert protection when collapsed */}
              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                aria-hidden={!isOpen}
                inert={!isOpen}
                onKeyDown={(e) => handlePanelKeyDown(e, idx)}
                className={`grid transition-[grid-template-rows,opacity,visibility] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                  isOpen
                    ? 'grid-rows-[1fr] opacity-100 visible'
                    : 'grid-rows-[0fr] opacity-0 invisible'
                }`}
              >
                <div className="overflow-hidden min-h-0">
                  <div
                    className={`px-5 sm:px-6 pb-5 pt-0.5 pl-[3.625rem] sm:pl-[3.875rem] border-t border-slate-100 dark:border-slate-800/70 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                      isOpen ? 'translate-y-0' : '-translate-y-2'
                    }`}
                  >
                    <p className="pt-3.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {item.answer}
                    </p>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
