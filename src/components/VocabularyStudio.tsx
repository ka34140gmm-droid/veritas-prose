import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  RewriteResponse,
  RewriteTone,
  VocabularyEnrichment,
  VocabLookupResponse,
} from '../types/analysis';

interface VocabularyStudioProps {
  draftText: string;
  enrichments: VocabularyEnrichment[];
  initialLookupTerm?: { term: string; sentence: string } | null;
  onReplaceInDraft: (original: string, replacement: string) => void;
  onAdoptRewrite: (rewritten: string) => void;
}

const TONE_OPTIONS: Array<{ id: RewriteTone; label: string; hint: string }> = [
  { id: 'concise', label: 'Concise', hint: 'Trim filler while keeping every key fact' },
  { id: 'formal', label: 'Formal Executive', hint: 'Polished professional business register' },
  { id: 'academic', label: 'Academic', hint: 'Objective, precise scholarly tone' },
  { id: 'plain', label: 'Plain English', hint: 'Clear, accessible everyday phrasing' },
  { id: 'persuasive', label: 'Persuasive', hint: 'Active voice with vivid, decisive verbs' },
];

export const VocabularyStudio: React.FC<VocabularyStudioProps> = ({
  draftText,
  enrichments,
  initialLookupTerm,
  onReplaceInDraft,
  onAdoptRewrite,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [contextSentence, setContextSentence] = useState('');
  const [lookupResult, setLookupResult] = useState<VocabLookupResponse | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [selectedTone, setSelectedTone] = useState<RewriteTone>('concise');
  const [rewriteResult, setRewriteResult] = useState<RewriteResponse | null>(null);
  const [isRewriting, setIsRewriting] = useState(false);
  const [rewriteError, setRewriteError] = useState<string | null>(null);
  const [appliedMap, setAppliedMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialLookupTerm?.term) {
      setSearchTerm(initialLookupTerm.term);
      setContextSentence(initialLookupTerm.sentence);
      void runLookup(initialLookupTerm.term, initialLookupTerm.sentence);
    }
  }, [initialLookupTerm]);

  const runLookup = async (termValue: string, sentenceValue: string) => {
    const clean = termValue.trim();
    if (!clean) return;
    setIsLookingUp(true);
    setLookupError(null);
    try {
      const res = await fetch('/api/vocab-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          term: clean,
          contextSentence: sentenceValue,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Vocabulary lookup failed.');
      }
      setLookupResult(data as VocabLookupResponse);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Lookup failed.');
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runLookup(searchTerm, contextSentence);
  };

  const handleRewrite = async () => {
    if (draftText.trim().length < 5) {
      setRewriteError('Add some text in the Workbench first to rewrite it.');
      return;
    }
    setIsRewriting(true);
    setRewriteError(null);
    try {
      const res = await fetch('/api/rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: draftText,
          tone: selectedTone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Rewrite failed.');
      }
      setRewriteResult(data as RewriteResponse);
    } catch (err) {
      setRewriteError(err instanceof Error ? err.message : 'Unable to rewrite.');
    } finally {
      setIsRewriting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
        <h1 className="font-serif text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Vocabulary Enrichment &amp; Tone Studio
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
          Upgrade weak or repetitive phrasing directly in your draft, explore register-matched
          synonyms, and rewrite your passage with automatic accuracy verification.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left column: Scan Vocabulary Upgrades + Word Lookup */}
        <div className="lg:col-span-6 space-y-6">
          {/* Interactive Word Dictionary & Synonym Lookup */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Contextual Word &amp; Synonym Lookup
              </h2>
            </div>

            <form onSubmit={handleLookupSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Enter any word or phrase (e.g., big increase, mitigate)..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <button
                type="submit"
                disabled={isLookingUp || !searchTerm.trim()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
              >
                {isLookingUp ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <span>Enrich</span>
                )}
              </button>
            </form>

            {lookupError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{lookupError}</p>
            )}

            {lookupResult && (
              <div className="space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {lookupResult.term}
                  </span>
                  <span className="text-xs italic text-slate-500 dark:text-slate-400">
                    {lookupResult.partOfSpeech}
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  {lookupResult.definition}
                </p>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Precision Alternatives
                  </p>
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                    {lookupResult.synonyms.map((syn, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {syn.word}
                          </span>
                          <span className="mx-1.5 text-slate-400">·</span>
                          <span className="capitalize text-blue-600 dark:text-blue-400">
                            {syn.register}
                          </span>
                          <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                            {syn.nuance}
                          </p>
                        </div>
                        {draftText.toLowerCase().includes(lookupResult.term.toLowerCase()) && (
                          <button
                            type="button"
                            onClick={() => onReplaceInDraft(lookupResult.term, syn.word)}
                            className="cursor-pointer rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            Use in Draft
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {lookupResult.collocations.length > 0 && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Common pairings:
                    </span>{' '}
                    {lookupResult.collocations.join(' · ')}
                  </p>
                )}

                {lookupResult.antonyms.length > 0 && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Antonyms:
                    </span>{' '}
                    {lookupResult.antonyms.join(' · ')}
                  </p>
                )}

                {lookupResult.contextRewrite && (
                  <div className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800/70">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Example rewrite:{' '}
                    </span>
                    <span className="text-slate-700 dark:text-slate-300">
                      {lookupResult.contextRewrite}
                    </span>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Draft-Specific Vocabulary Upgrades */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Suggested Upgrades from Your Latest Scan ({enrichments.length})
            </h2>

            {enrichments.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Run a scan in the Workbench to automatically identify weak or repetitive words in your passage and receive sharper replacements.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {enrichments.map((item, idx) => {
                  const replacedWith = appliedMap[item.originalPhrase];
                  return (
                    <div key={idx} className="py-3.5 first:pt-1 last:pb-0 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          “{item.originalPhrase}”
                        </span>
                        {replacedWith && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            <Check className="h-3.5 w-3.5" />
                            Replaced with “{replacedWith}”
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {item.reason}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        {item.suggestions.map((sug, sIdx) => (
                          <button
                            key={sIdx}
                            type="button"
                            onClick={() => {
                              onReplaceInDraft(item.originalPhrase, sug.word);
                              setAppliedMap((prev) => ({
                                ...prev,
                                [item.originalPhrase]: sug.word,
                              }));
                            }}
                            title={`${sug.register}: ${sug.nuance}`}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 transition-colors hover:border-blue-400 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-500 dark:hover:bg-blue-950/40"
                          >
                            <span>{sug.word}</span>
                            <span className="text-[11px] text-slate-400 capitalize">
                              ({sug.register})
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right column: Self-Audited Tone & Clarity Rewriter */}
        <div className="lg:col-span-6 space-y-4">
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Self-Audited Tone Rewriter
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Includes accuracy check
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {TONE_OPTIONS.map((t) => {
                const active = selectedTone === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTone(t.id)}
                    className={`cursor-pointer rounded-lg border p-3 text-left transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {t.label}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {t.hint}
                    </p>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleRewrite}
              disabled={isRewriting}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-700"
            >
              {isRewriting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              {isRewriting ? 'Rewriting & Self-Auditing...' : 'Rewrite Draft in Selected Tone'}
            </button>

            {rewriteError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{rewriteError}</p>
            )}

            {rewriteResult && (
              <div className="space-y-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <ShieldCheck className="h-4 w-4" />
                    <span>
                      Self-Audit {rewriteResult.selfAudit.status} ·{' '}
                      {rewriteResult.selfAudit.confidenceScore}% faithful
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAdoptRewrite(rewriteResult.rewrittenText)}
                    className="cursor-pointer rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
                  >
                    Replace Draft with Rewrite
                  </button>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-[15px] leading-relaxed text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
                  {rewriteResult.rewrittenText}
                </div>

                {rewriteResult.changesSummary.length > 0 && (
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                    {rewriteResult.changesSummary.map((c, idx) => (
                      <li key={idx}>· {c}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
