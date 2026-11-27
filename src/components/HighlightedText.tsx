import React, { useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { FactualIssue, GrammarIssue } from '../types/analysis';

interface HighlightMatch {
  start: number;
  end: number;
  kind: 'grammar' | 'factual';
  grammar?: GrammarIssue;
  factual?: FactualIssue;
}

interface HighlightedTextProps {
  text: string;
  grammarIssues: GrammarIssue[];
  factualIssues: FactualIssue[];
  onApplyGrammarFix: (issue: GrammarIssue) => void;
  onDismissGrammar: (id: string) => void;
  onApplyFactualFix: (issue: FactualIssue) => void;
  onInspectWord?: (word: string, sentence: string) => void;
}

export const HighlightedText: React.FC<HighlightedTextProps> = ({
  text,
  grammarIssues,
  factualIssues,
  onApplyGrammarFix,
  onDismissGrammar,
  onApplyFactualFix,
  onInspectWord,
}) => {
  const [selectedMatchIdx, setSelectedMatchIdx] = useState<number | null>(null);

  const segments = useMemo(() => {
    const matches: HighlightMatch[] = [];

    const addMatch = (
      needle: string,
      kind: 'grammar' | 'factual',
      payload: { grammar?: GrammarIssue; factual?: FactualIssue }
    ) => {
      const cleanNeedle = needle.trim();
      if (!cleanNeedle) return;
      const lowerText = text.toLowerCase();
      const lowerNeedle = cleanNeedle.toLowerCase();
      let searchFrom = 0;

      // Find first non-overlapping match
      while (searchFrom < text.length) {
        const idx = lowerText.indexOf(lowerNeedle, searchFrom);
        if (idx === -1) break;
        const end = idx + cleanNeedle.length;
        const overlaps = matches.some(
          (m) => !(end <= m.start || idx >= m.end)
        );
        if (!overlaps) {
          matches.push({
            start: idx,
            end,
            kind,
            ...payload,
          });
          break;
        }
        searchFrom = idx + 1;
      }
    };

    for (const f of factualIssues) {
      addMatch(f.claim, 'factual', { factual: f });
    }
    for (const g of grammarIssues) {
      addMatch(g.original, 'grammar', { grammar: g });
    }

    matches.sort((a, b) => a.start - b.start);

    const out: Array<
      | { type: 'plain'; content: string }
      | { type: 'highlight'; content: string; match: HighlightMatch; matchIdx: number }
    > = [];

    let cursor = 0;
    matches.forEach((m, idx) => {
      if (m.start > cursor) {
        out.push({ type: 'plain', content: text.slice(cursor, m.start) });
      }
      out.push({
        type: 'highlight',
        content: text.slice(m.start, m.end),
        match: m,
        matchIdx: idx,
      });
      cursor = m.end;
    });

    if (cursor < text.length) {
      out.push({ type: 'plain', content: text.slice(cursor) });
    }

    return out;
  }, [text, grammarIssues, factualIssues]);

  const activeSegment =
    selectedMatchIdx !== null
      ? segments.find(
          (s) => s.type === 'highlight' && s.matchIdx === selectedMatchIdx
        )
      : undefined;

  const handleDoubleClickWord = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onInspectWord) return;
    const selection = window.getSelection()?.toString().trim();
    if (selection && /^[a-zA-Z'-]{2,30}$/.test(selection)) {
      const sentence =
        text
          .split(/(?<=[.!?])\s+/)
          .find((s) => s.toLowerCase().includes(selection.toLowerCase())) ?? '';
      onInspectWord(selection, sentence);
    } else if (e.detail === 2) {
      // Fallback handled by browser selection
    }
  };

  return (
    <div className="space-y-4">
      <div
        onDoubleClick={handleDoubleClickWord}
        className="min-h-[300px] whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-5 text-[15px] leading-[1.8] text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
      >
        {segments.map((seg, idx) => {
          if (seg.type === 'plain') {
            return <React.Fragment key={idx}>{seg.content}</React.Fragment>;
          }

          const isSelected = seg.matchIdx === selectedMatchIdx;
          const isFactual = seg.match.kind === 'factual';
          const category = seg.match.grammar?.category;
          const isStyleOrClarity =
            category === 'style' || category === 'clarity' || category === 'punctuation';

          const styleClass = isFactual
            ? 'bg-rose-100/90 text-rose-950 decoration-rose-600 decoration-2 underline underline-offset-4 dark:bg-rose-950/60 dark:text-rose-200 dark:decoration-rose-400'
            : isStyleOrClarity
            ? 'bg-amber-100/80 text-amber-950 decoration-amber-600 decoration-wavy underline underline-offset-4 dark:bg-amber-950/50 dark:text-amber-200 dark:decoration-amber-400'
            : 'bg-red-100/80 text-red-950 decoration-red-600 decoration-wavy underline underline-offset-4 dark:bg-red-950/50 dark:text-red-200 dark:decoration-red-400';

          return (
            <button
              key={idx}
              type="button"
              onClick={() =>
                setSelectedMatchIdx(isSelected ? null : seg.matchIdx)
              }
              className={`inline cursor-pointer rounded px-0.5 text-left transition-all ${styleClass} ${
                isSelected ? 'ring-2 ring-blue-600 dark:ring-blue-400' : ''
              }`}
              title="Click to inspect suggestion"
            >
              {seg.content}
            </button>
          );
        })}
      </div>

      {/* Inline Suggestion Inspector */}
      {activeSegment && activeSegment.type === 'highlight' && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/80">
          {activeSegment.match.kind === 'factual' && activeSegment.match.factual ? (
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                    Factual Issue · {activeSegment.match.factual.severity === 'critical' ? 'Critical error' : 'Accuracy concern'}
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                    {activeSegment.match.factual.issue}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMatchIdx(null)}
                  className="cursor-pointer rounded-md p-1 text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-700"
                  aria-label="Close suggestion"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {activeSegment.match.factual.explanation}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-700 dark:text-slate-200">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Suggested replacement:
                  </span>{' '}
                  {activeSegment.match.factual.correction}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onApplyFactualFix(activeSegment.match.factual!);
                    setSelectedMatchIdx(null);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5" />
                  Apply Correction
                </button>
              </div>
            </div>
          ) : activeSegment.match.grammar ? (
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold capitalize text-amber-700 dark:text-amber-400">
                    {activeSegment.match.grammar.category} suggestion
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                    <span className="line-through text-rose-700 dark:text-rose-400">
                      {activeSegment.match.grammar.original}
                    </span>
                    <span aria-hidden="true" className="text-slate-400">
                      →
                    </span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {activeSegment.match.grammar.suggestion}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMatchIdx(null)}
                  className="cursor-pointer rounded-md p-1 text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-700"
                  aria-label="Close suggestion"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {activeSegment.match.grammar.explanation}
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onApplyGrammarFix(activeSegment.match.grammar!);
                    setSelectedMatchIdx(null);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5" />
                  Apply Fix
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDismissGrammar(activeSegment.match.grammar!.id);
                    setSelectedMatchIdx(null);
                  }}
                  className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  Ignore
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-5 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" aria-hidden="true" />
          Factual error
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-red-500" aria-hidden="true" />
          Grammar &amp; spelling
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" aria-hidden="true" />
          Clarity, punctuation &amp; style
        </span>
        <span className="ml-auto text-slate-400 dark:text-slate-500">
          Click any highlight to fix · Double-click any word for vocabulary lookup
        </span>
      </div>
    </div>
  );
};
