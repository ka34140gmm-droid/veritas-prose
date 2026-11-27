import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileCheck2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Wand2,
  XOctagon,
} from 'lucide-react';
import type {
  AnalysisResponse,
  FactualIssue,
  GrammarIssue,
  SummaryAuditResponse,
} from '../types/analysis';

interface ResultsPanelProps {
  analysis: AnalysisResponse | null;
  isLoading: boolean;
  error: string | null;
  onRetryScan: () => void;
  onApplyAllCorrections: () => void;
  onApplyAllGrammar: () => void;
  onApplyGrammarFix: (issue: GrammarIssue) => void;
  onApplyFactualFix: (issue: FactualIssue) => void;
  onAdoptRefinedSummary: (refined: string) => void;
  onReauditSummary: (summaryText: string) => Promise<SummaryAuditResponse | null>;
  onJumpToVocabulary: () => void;
}

type GrammarFilter = 'all' | 'grammar' | 'spelling' | 'punctuation' | 'style' | 'clarity';

export const ResultsPanel: React.FC<ResultsPanelProps> = ({
  analysis,
  isLoading,
  error,
  onRetryScan,
  onApplyAllCorrections,
  onApplyAllGrammar,
  onApplyGrammarFix,
  onApplyFactualFix,
  onAdoptRefinedSummary,
  onReauditSummary,
  onJumpToVocabulary,
}) => {
  const [grammarFilter, setGrammarFilter] = useState<GrammarFilter>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isEditingSummary, setIsEditingSummary] = useState(false);
  const [editableSummary, setEditableSummary] = useState('');
  const [customAuditResult, setCustomAuditResult] = useState<SummaryAuditResponse | null>(
    null
  );
  const [isReauditing, setIsReauditing] = useState(false);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <XOctagon className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <div className="space-y-1">
              <h3 className="text-sm font-semibold">Scan could not be completed</h3>
              <p className="text-sm leading-relaxed opacity-90">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetryScan}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-rose-700 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Scan
          </button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 text-slate-700 dark:text-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600 dark:text-blue-400" />
          <div>
            <p className="text-sm font-semibold">
              Scanning accuracy, checking grammar, and self-auditing summary...
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pass 1 verifies facts &amp; builds summary · Pass 2 audits the AI summary against your source
            </p>
          </div>
        </div>
        <div className="space-y-3 pt-2">
          <div className="h-20 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
          <div className="h-32 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
          <div className="h-24 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white/70 p-8 text-center dark:border-slate-700 dark:bg-slate-900/50">
        <FileCheck2 className="mx-auto h-9 w-9 text-slate-400 dark:text-slate-500" />
        <h3 className="mt-3 font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
          Ready to Verify &amp; Summarize
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Paste any article, essay, or summary on the left, or load a sample passage, then click{' '}
          <span className="font-semibold text-slate-900 dark:text-slate-200">
            Scan &amp; Summarize
          </span>{' '}
          to verify whether it is accurate or wrong, inspect highlighted grammar fixes, and review the self-audited summary.
        </p>
      </div>
    );
  }

  const verdictConfig =
    analysis.verdict === 'CORRECT'
      ? {
          container:
            'border-emerald-200 bg-emerald-50/90 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100',
          icon: <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />,
          label: 'Verified Correct',
          accentText: 'text-emerald-700 dark:text-emerald-300',
        }
      : analysis.verdict === 'INCORRECT'
      ? {
          container:
            'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-100',
          icon: <XOctagon className="h-6 w-6 shrink-0 text-rose-600 dark:text-rose-400" />,
          label: 'Wrong / Inaccurate Content Detected',
          accentText: 'text-rose-700 dark:text-rose-300',
        }
      : {
          container:
            'border-amber-300 bg-amber-50/90 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100',
          icon: <AlertTriangle className="h-6 w-6 shrink-0 text-amber-600 dark:text-amber-400" />,
          label: 'Needs Revision',
          accentText: 'text-amber-700 dark:text-amber-300',
        };

  const filteredGrammar =
    grammarFilter === 'all'
      ? analysis.grammarIssues
      : analysis.grammarIssues.filter((g) => g.category === grammarFilter);

  const handleStartEditSummary = () => {
    setEditableSummary(analysis.summary.conciseParagraph);
    setCustomAuditResult(null);
    setIsEditingSummary(true);
  };

  const handleRunCustomReaudit = async () => {
    if (!editableSummary.trim()) return;
    setIsReauditing(true);
    try {
      const res = await onReauditSummary(editableSummary);
      if (res) {
        setCustomAuditResult(res);
      }
    } finally {
      setIsReauditing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Correct vs Wrong Verdict Sign */}
      <section
        aria-label="Accuracy verdict"
        className={`rounded-xl border p-5 ${verdictConfig.container}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            {verdictConfig.icon}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className={verdictConfig.accentText}>{verdictConfig.label}</span>
                <span aria-hidden="true" className="opacity-40">
                  ·
                </span>
                <span className="tabular-nums opacity-80">
                  Accuracy {analysis.accuracyScore}%
                </span>
                <span aria-hidden="true" className="opacity-40">
                  ·
                </span>
                <span className="opacity-80">Tone: {analysis.writingTone}</span>
              </div>
              <h2 className="font-serif text-lg font-semibold leading-snug">
                {analysis.verdictTitle}
              </h2>
              <p className="text-sm leading-relaxed opacity-90">{analysis.verdictReason}</p>
            </div>
          </div>

          {(analysis.factualIssues.length > 0 || analysis.grammarIssues.length > 0) && (
            <button
              type="button"
              onClick={onApplyAllCorrections}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
            >
              <Wand2 className="h-3.5 w-3.5" />
              Fix All Errors in Editor
            </button>
          )}
        </div>

        {analysis.strengths.length > 0 && (
          <div className="mt-3 border-t border-current/10 pt-3 text-xs opacity-90">
            <span className="font-semibold">Strengths: </span>
            {analysis.strengths.join(' · ')}
          </div>
        )}
      </section>

      {/* 2. Factual Errors Breakdown (Shown prominently when WRONG / issues exist) */}
      {analysis.factualIssues.length > 0 && (
        <section className="rounded-xl border border-rose-200 bg-white p-5 dark:border-rose-900/50 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Factual Errors Found ({analysis.factualIssues.length})
              </h3>
            </div>
            <span className="text-xs text-rose-600 dark:text-rose-400">
              Corrections ready below
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {analysis.factualIssues.map((item, idx) => (
              <div key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-rose-700 dark:text-rose-400">
                      {item.severity === 'critical' ? 'Critical Inaccuracy' : 'Moderate Issue'} · {item.issue}
                    </p>
                    <p className="text-sm text-slate-700 dark:text-slate-300">
                      <span className="line-through decoration-rose-500/80">
                        “{item.claim}”
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyFactualFix(item)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 whitespace-nowrap dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Apply Correction
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.explanation}
                </p>
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Accurate statement: {item.correction}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Concise Summary of Key Information */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {analysis.verdict === 'INCORRECT'
                ? 'Fact-Corrected Key Summary'
                : 'Concise Key Summary'}{' '}
              · {analysis.summary.reductionPercent}% shorter
            </p>
            <h3 className="mt-0.5 font-serif text-base font-semibold text-slate-900 dark:text-slate-100">
              {analysis.summary.headline}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleStartEditSummary}
              className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Edit &amp; Re-Verify
            </button>
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  'summary',
                  `${analysis.summary.conciseParagraph}\n\nKey Points:\n${analysis.summary.keyPoints
                    .map((p) => `- ${p}`)
                    .join('\n')}`
                )
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {copiedKey === 'summary' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Summary
                </>
              )}
            </button>
          </div>
        </div>

        {isEditingSummary ? (
          <div className="mt-3 space-y-3">
            <textarea
              value={editableSummary}
              onChange={(e) => setEditableSummary(e.target.value)}
              rows={4}
              aria-label="Edit summary to re-verify accuracy"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRunCustomReaudit}
                disabled={isReauditing}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
              >
                {isReauditing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Scan Edited Summary for Accuracy
              </button>
              <button
                type="button"
                onClick={() => setIsEditingSummary(false)}
                className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
            </div>
            {customAuditResult && (
              <div
                className={`rounded-lg border p-3 text-xs ${
                  customAuditResult.verdict === 'CORRECT'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200'
                    : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200'
                }`}
              >
                <p className="font-semibold">
                  {customAuditResult.verdict === 'CORRECT'
                    ? 'Edited Summary Verified Correct'
                    : 'Wrong / Inaccurate Claim in Edited Summary'}{' '}
                  ({customAuditResult.accuracyScore}%)
                </p>
                <p className="mt-1 opacity-90">{customAuditResult.verdictReason}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <p className="text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">
              {analysis.summary.conciseParagraph}
            </p>
            {analysis.summary.keyPoints.length > 0 && (
              <ul className="space-y-1.5 border-t border-slate-100 pt-3 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
                {analysis.summary.keyPoints.map((pt, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600 dark:bg-blue-400" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* 4. AI Self-Audit Verification of Its Own Output */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {analysis.selfAudit.status === 'VERIFIED' ? (
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  AI Self-Audit of Generated Summary
                </h3>
                <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  · {analysis.selfAudit.status === 'VERIFIED' ? 'Passed' : analysis.selfAudit.status} · Faithfulness {analysis.selfAudit.confidenceScore}%
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {analysis.selfAudit.summaryFeedback}
              </p>
            </div>
          </div>

          {analysis.selfAudit.refinedSummary &&
            analysis.selfAudit.refinedSummary.trim() !==
              analysis.summary.conciseParagraph.trim() && (
              <button
                type="button"
                onClick={() => onAdoptRefinedSummary(analysis.selfAudit.refinedSummary)}
                className="cursor-pointer rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 whitespace-nowrap dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300"
              >
                Use Audited Refinement
              </button>
            )}
        </div>

        {analysis.selfAudit.claimChecks.length > 0 && (
          <div className="mt-3 divide-y divide-slate-100 border-t border-slate-100 pt-2 dark:divide-slate-800 dark:border-slate-800">
            {analysis.selfAudit.claimChecks.map((check, i) => (
              <div key={i} className="flex items-start justify-between gap-3 py-2 text-xs">
                <div className="space-y-0.5">
                  <p className="font-medium text-slate-800 dark:text-slate-200">
                    {check.statement}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">{check.note}</p>
                </div>
                <span
                  className={`shrink-0 font-medium ${
                    check.status === 'supported'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : check.status === 'nuance_lost'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {check.status === 'supported'
                    ? 'Supported'
                    : check.status === 'nuance_lost'
                    ? 'Nuance note'
                    : 'Unsupported'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. Grammar & Style Suggestions */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Grammar &amp; Clarity Suggestions ({analysis.grammarIssues.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Apply individual edits or fix all grammatical errors at once.
            </p>
          </div>
          {analysis.grammarIssues.length > 0 && (
            <button
              type="button"
              onClick={onApplyAllGrammar}
              className="cursor-pointer rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
            >
              Fix All Grammar
            </button>
          )}
        </div>

        {/* Category Segmented Filter */}
        {analysis.grammarIssues.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                ['all', 'All'],
                ['grammar', 'Grammar'],
                ['spelling', 'Spelling'],
                ['punctuation', 'Punctuation'],
                ['clarity', 'Clarity'],
                ['style', 'Style'],
              ] as Array<[GrammarFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setGrammarFilter(key)}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  grammarFilter === key
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {filteredGrammar.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            {analysis.grammarIssues.length === 0
              ? 'No grammatical or spelling errors detected in this passage.'
              : 'No suggestions in this category.'}
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {filteredGrammar.map((issue) => (
              <div key={issue.id} className="py-3 first:pt-1 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className="text-xs font-medium capitalize text-amber-700 dark:text-amber-400">
                      {issue.category}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="line-through text-rose-700 dark:text-rose-400">
                        {issue.original}
                      </span>
                      <span aria-hidden="true" className="text-slate-400">
                        →
                      </span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {issue.suggestion}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyGrammarFix(issue)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Apply
                  </button>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {issue.explanation}
                </p>
              </div>
            ))}
          </div>
        )}

        {analysis.vocabularyEnrichments.length > 0 && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {analysis.vocabularyEnrichments.length} vocabulary upgrade opportunities found.
            </p>
            <button
              type="button"
              onClick={onJumpToVocabulary}
              className="cursor-pointer text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Open Vocabulary Studio →
            </button>
          </div>
        )}
      </section>

      {/* 6. Live Web Fact-Check Sources (when Grounding enabled) */}
      {(analysis.webFactCheckNote || analysis.groundingSources.length > 0) && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Web Fact-Check Verification
          </h3>
          {analysis.webFactCheckNote && (
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {analysis.webFactCheckNote}
            </p>
          )}
          {analysis.groundingSources.length > 0 && (
            <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
              {analysis.groundingSources.map((src, idx) => (
                <li key={idx}>
                  <a
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:underline dark:text-blue-400"
                  >
                    <ExternalLink className="h-3 w-3 shrink-0" />
                    <span className="truncate max-w-md">{src.title}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
};
