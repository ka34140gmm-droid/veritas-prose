import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Loader2,
  ShieldCheck,
  XOctagon,
} from 'lucide-react';
import { SAMPLE_SUMMARY_AUDIT } from '../data/samples';
import type { GrammarIssue, SummaryAuditResponse } from '../types/analysis';
import { HighlightedText } from './HighlightedText';

interface SummaryAuditViewProps {
  onSendToEditor: (text: string) => void;
  onRecordAuditHistory: (
    pastedSummary: string,
    result: SummaryAuditResponse
  ) => void;
}

export const SummaryAuditView: React.FC<SummaryAuditViewProps> = ({
  onSendToEditor,
  onRecordAuditHistory,
}) => {
  const [pastedSummary, setPastedSummary] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [enableWebCheck, setEnableWebCheck] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SummaryAuditResponse | null>(null);
  const [viewMode, setViewMode] = useState<'edit' | 'highlight'>('edit');
  const [copied, setCopied] = useState(false);

  const handleScanSummary = async () => {
    if (pastedSummary.trim().length < 5) {
      setError('Paste a summary with at least a few words to verify.');
      return;
    }
    setError(null);
    setIsAuditing(true);
    try {
      const res = await fetch('/api/audit-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pastedSummary,
          sourceText,
          enableWebCheck,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Summary scan failed.');
      }
      setResult(data as SummaryAuditResponse);
      setViewMode('highlight');
      onRecordAuditHistory(pastedSummary, data as SummaryAuditResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to scan summary.');
    } finally {
      setIsAuditing(false);
    }
  };

  const handleLoadDemo = () => {
    setSourceText(SAMPLE_SUMMARY_AUDIT.source);
    setPastedSummary(SAMPLE_SUMMARY_AUDIT.flawedSummary);
    setError(null);
    setResult(null);
    setViewMode('edit');
  };

  const applyGrammarFix = (issue: GrammarIssue) => {
    setPastedSummary((prev) => prev.replace(issue.original, issue.suggestion));
    setResult((prev) =>
      prev
        ? {
            ...prev,
            grammarIssues: prev.grammarIssues.filter((g) => g.id !== issue.id),
          }
        : null
    );
  };

  const applyAllFixes = () => {
    if (!result) return;
    setPastedSummary(result.correctedSummary);
    setResult({
      ...result,
      verdict: 'CORRECT',
      verdictTitle: 'Corrected Summary Applied',
      accuracyScore: 98,
      factualIssues: [],
      grammarIssues: [],
    });
    setViewMode('edit');
  };

  const handleCopyCorrected = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.correctedSummary);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Paste &amp; Verify Any Summary
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Paste a summary you received or wrote to immediately see if it is accurate or wrong,
            highlight grammar errors inside it, and apply one-click corrections.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleLoadDemo}
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Load Flawed Summary Demo
          </button>
          <button
            type="button"
            onClick={handleScanSummary}
            disabled={isAuditing}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
          >
            {isAuditing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            {isAuditing ? 'Verifying...' : 'Scan Pasted Summary'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Input Summary + Optional Source */}
        <div className="lg:col-span-6 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="pasted-summary-input"
                className="text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Pasted Summary to Check
              </label>
              {result && (
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setViewMode('edit')}
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium ${
                      viewMode === 'edit'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('highlight')}
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium ${
                      viewMode === 'highlight'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Highlights ({result.grammarIssues.length + result.factualIssues.length})
                  </button>
                </div>
              )}
            </div>

            {viewMode === 'highlight' && result ? (
              <HighlightedText
                text={pastedSummary}
                grammarIssues={result.grammarIssues}
                factualIssues={result.factualIssues}
                onApplyGrammarFix={applyGrammarFix}
                onDismissGrammar={(id) =>
                  setResult((prev) =>
                    prev
                      ? {
                          ...prev,
                          grammarIssues: prev.grammarIssues.filter((g) => g.id !== id),
                        }
                      : null
                  )
                }
                onApplyFactualFix={(f) => {
                  setPastedSummary((prev) => prev.replace(f.claim, f.correction));
                  setResult((prev) =>
                    prev
                      ? {
                          ...prev,
                          factualIssues: prev.factualIssues.filter((x) => x !== f),
                        }
                      : null
                  );
                }}
              />
            ) : (
              <textarea
                id="pasted-summary-input"
                value={pastedSummary}
                onChange={(e) => setPastedSummary(e.target.value)}
                rows={7}
                placeholder="Paste a summary here to check if it is accurate or wrong, and inspect grammar issues..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={enableWebCheck}
                  onChange={(e) => setEnableWebCheck(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <Globe className="h-3.5 w-3.5" />
                Verify factual claims against live web search
              </label>

              {pastedSummary.trim() && (
                <button
                  type="button"
                  onClick={() => onSendToEditor(pastedSummary)}
                  className="cursor-pointer text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  Open in Main Workbench →
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-2">
            <label
              htmlFor="optional-source-input"
              className="text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Original Reference Text (Optional)
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              If you also have the source article, paste it here to cross-check the summary word-for-word.
            </p>
            <textarea
              id="optional-source-input"
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              rows={5}
              placeholder="Optional: paste the original source passage..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Right: Verdict + Corrected Summary */}
        <div className="lg:col-span-6 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </div>
          )}

          {!result && !isAuditing && !error && (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white/70 p-8 text-center dark:border-slate-700 dark:bg-slate-900/50">
              <ShieldCheck className="mx-auto h-9 w-9 text-slate-400" />
              <h3 className="mt-3 font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                Summary Accuracy Verdict Appears Here
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Click <span className="font-semibold">Load Flawed Summary Demo</span> to see an instant comparison of wrong dates, numbers, and grammar errors.
              </p>
            </div>
          )}

          {isAuditing && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-3">
                <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Cross-checking summary claims and grammar...
                </p>
              </div>
            </div>
          )}

          {result && (
            <>
              <div
                className={`rounded-xl border p-5 ${
                  result.verdict === 'CORRECT'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100'
                    : result.verdict === 'INCORRECT'
                    ? 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-100'
                    : 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100'
                }`}
              >
                <div className="flex items-start gap-3">
                  {result.verdict === 'CORRECT' ? (
                    <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : result.verdict === 'INCORRECT' ? (
                    <XOctagon className="h-6 w-6 shrink-0 text-rose-600 dark:text-rose-400" />
                  ) : (
                    <AlertTriangle className="h-6 w-6 shrink-0 text-amber-600 dark:text-amber-400" />
                  )}
                  <div className="space-y-1">
                    <p className="text-xs font-semibold">
                      {result.verdict === 'CORRECT'
                        ? 'Summary Is Accurate'
                        : result.verdict === 'INCORRECT'
                        ? 'Wrong / Inaccurate Summary Detected'
                        : 'Summary Needs Revision'}{' '}
                      · Accuracy {result.accuracyScore}%
                    </p>
                    <h3 className="font-serif text-lg font-semibold">
                      {result.verdictTitle}
                    </h3>
                    <p className="text-sm leading-relaxed opacity-90">
                      {result.verdictReason}
                    </p>
                  </div>
                </div>
              </div>

              {result.claimChecks.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Claim-by-Claim Verification
                  </h4>
                  <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                    {result.claimChecks.map((c, idx) => (
                      <div key={idx} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                        <div className="space-y-0.5">
                          <p className="font-medium text-slate-800 dark:text-slate-200">
                            {c.statement}
                          </p>
                          <p className="text-slate-500 dark:text-slate-400">{c.note}</p>
                        </div>
                        <span
                          className={`shrink-0 font-semibold ${
                            c.status === 'supported'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : c.status === 'nuance_lost'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {c.status === 'supported'
                            ? 'Accurate'
                            : c.status === 'nuance_lost'
                            ? 'Imprecise'
                            : 'Wrong'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Corrected &amp; Verified Summary
                  </h4>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={applyAllFixes}
                      className="cursor-pointer rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
                    >
                      Replace Pasted Summary
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyCorrected}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
                <p className="text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">
                  {result.correctedSummary}
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
