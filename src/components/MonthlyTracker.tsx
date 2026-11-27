import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Download,
  RotateCcw,
  Search,
  Trash2,
  XOctagon,
} from 'lucide-react';
import type { HistoryEntry } from '../types/analysis';

interface MonthlyTrackerProps {
  history: HistoryEntry[];
  onRestoreEntry: (entry: HistoryEntry) => void;
  onClearHistory: () => void;
}

const MONTHLY_RELEASE_NOTES = [
  {
    cycle: 'November 2026 Update (Current)',
    status: 'Active',
    highlights: [
      'Dual-Pass AI Self-Audit: Every generated summary is verified sentence-by-sentence against your source text.',
      'Paste & Verify Summary Mode: Instantly flag wrong claims, fabricated dates, and grammar slips inside pasted summaries.',
      'Live Web Fact-Check Toggle: Cross-check historical dates, statistics, and scientific facts with clickable source links.',
      'Real-Time Writing Telemetry: Instant Flesch readability, lexical diversity, and repeated-word alerts as you type.',
    ],
  },
  {
    cycle: 'December 2026 Monthly Update (Scheduled)',
    status: 'Upcoming',
    highlights: [
      'Multi-Document Comparison: Cross-check summaries across up to 3 uploaded source documents simultaneously.',
      'Citation Style Formatter: One-click APA, MLA, and Chicago formatting for verified factual claims.',
      'Custom Glossary Rules: Save domain-specific terms so technical jargon is never falsely flagged.',
    ],
  },
];

export const MonthlyTracker: React.FC<MonthlyTrackerProps> = ({
  history,
  onRestoreEntry,
  onClearHistory,
}) => {
  const [query, setQuery] = useState('');

  const monthlyStats = useMemo(() => {
    const now = new Date();
    const thirtyDaysAgo = now.getTime() - 30 * 24 * 60 * 60 * 1000;
    const recent = history.filter(
      (h) => new Date(h.createdAt).getTime() >= thirtyDaysAgo
    );
    const totalWords = recent.reduce((acc, item) => acc + item.wordCount, 0);
    const totalErrorsCaught = recent.reduce(
      (acc, item) => acc + item.grammarCount + item.factualCount,
      0
    );
    const avgAccuracy =
      recent.length > 0
        ? Math.round(
            recent.reduce((acc, item) => acc + item.accuracyScore, 0) / recent.length
          )
        : 0;

    // Build 30-day activity cells (oldest -> today)
    const dayCounts = new Map<string, number>();
    for (const item of recent) {
      const key = item.createdAt.slice(0, 10);
      dayCounts.set(key, (dayCounts.get(key) ?? 0) + 1);
    }

    const days: Array<{ date: string; count: number }> = [];
    for (let offset = 29; offset >= 0; offset--) {
      const d = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
      const iso = d.toISOString().slice(0, 10);
      days.push({ date: iso, count: dayCounts.get(iso) ?? 0 });
    }

    return {
      scansCount: recent.length,
      totalWords,
      totalErrorsCaught,
      avgAccuracy,
      days,
    };
  }, [history]);

  const filteredHistory = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (h) =>
        h.title.toLowerCase().includes(q) ||
        h.inputText.toLowerCase().includes(q) ||
        h.summaryText.toLowerCase().includes(q)
    );
  }, [history, query]);

  const handleExportReport = () => {
    const lines = [
      '# Veritas Prose — 30-Day Verification & Summary Report',
      `Exported: ${new Date().toLocaleString()}`,
      `Scans (Last 30 Days): ${monthlyStats.scansCount}`,
      `Words Analyzed: ${monthlyStats.totalWords}`,
      `Errors Caught: ${monthlyStats.totalErrorsCaught}`,
      `Average Accuracy: ${monthlyStats.avgAccuracy}%`,
      '',
      '## Recent Entries',
      ...history.slice(0, 20).map(
        (h) =>
          `### ${h.title} (${h.verdict} · ${h.accuracyScore}%)\n- Date: ${new Date(
            h.createdAt
          ).toLocaleString()}\n- Summary: ${h.summaryText || 'N/A'}\n`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `veritas-prose-monthly-report-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Monthly Accuracy Tracker &amp; Updates
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Track your 30-day writing accuracy, revisit scanned documents and summaries, and review
            the monthly platform update schedule.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportReport}
            disabled={history.length === 0}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export 30-Day Report (.md)
          </button>
        </div>
      </div>

      {/* 30-Day KPI Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Scans (30 Days)</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {monthlyStats.scansCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Words Verified</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {monthlyStats.totalWords.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Errors Caught</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {monthlyStats.totalErrorsCaught}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Avg. Accuracy</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {monthlyStats.scansCount > 0 ? `${monthlyStats.avgAccuracy}%` : '—'}
          </p>
        </div>
      </div>

      {/* 30-Day Activity Strip */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              30-Day Scan Activity
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Last 30 days · Stored locally in your browser
          </span>
        </div>
        <div className="mt-4 grid grid-cols-15 gap-1.5 sm:grid-cols-30">
          {monthlyStats.days.map((d) => {
            const intensity =
              d.count === 0
                ? 'bg-slate-100 dark:bg-slate-800'
                : d.count === 1
                ? 'bg-blue-200 dark:bg-blue-900'
                : d.count <= 3
                ? 'bg-blue-500 dark:bg-blue-600'
                : 'bg-blue-700 dark:bg-blue-400';
            return (
              <div
                key={d.date}
                title={`${d.date}: ${d.count} scan${d.count === 1 ? '' : 's'}`}
                className={`h-6 rounded-sm transition-colors ${intensity}`}
              />
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Saved History Archive */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Saved Scans &amp; Summaries ({history.length})
            </h2>
            {history.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-rose-600 hover:underline dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Archive
              </button>
            )}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter past scans by keyword..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {filteredHistory.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              {history.length === 0
                ? 'Your scanned passages and verified summaries will appear here automatically.'
                : 'No matching entries found.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredHistory.map((entry) => (
                <div key={entry.id} className="py-3.5 first:pt-1 last:pb-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {entry.verdict === 'CORRECT' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Correct
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-400">
                            <XOctagon className="h-3.5 w-3.5" />
                            {entry.verdict === 'INCORRECT' ? 'Wrong' : 'Needs Revision'}
                          </span>
                        )}
                        <span className="text-slate-400">·</span>
                        <span className="tabular-nums text-slate-600 dark:text-slate-400">
                          {entry.accuracyScore}% accuracy
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="tabular-nums text-slate-500 dark:text-slate-400">
                          {entry.wordCount} words
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {new Date(entry.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {entry.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRestoreEntry(entry)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Restore
                    </button>
                  </div>
                  <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                    {entry.summaryText || entry.inputText}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Monthly Update Schedule */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Monthly Release Cadence &amp; Updates
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Feature and verification improvements ship on a monthly cycle.
            </p>
          </div>

          <div className="space-y-4">
            {MONTHLY_RELEASE_NOTES.map((rel) => (
              <div
                key={rel.cycle}
                className="rounded-lg border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {rel.cycle}
                  </h3>
                  <span
                    className={`text-xs font-medium ${
                      rel.status === 'Active'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-blue-600 dark:text-blue-400'
                    }`}
                  >
                    {rel.status}
                  </span>
                </div>
                <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {rel.highlights.map((h, i) => (
                    <li key={i}>· {h}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
