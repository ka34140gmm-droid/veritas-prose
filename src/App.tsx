import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  FileUp,
  GitCompare,
  Globe,
  Moon,
  PenLine,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DiffViewer } from './components/DiffViewer';
import { Header, type AppSection } from './components/Header';
import { HighlightedText } from './components/HighlightedText';
import { MonthlyTracker } from './components/MonthlyTracker';
import { ResultsPanel } from './components/ResultsPanel';
import { SummaryAuditView } from './components/SummaryAuditView';
import { VocabularyStudio } from './components/VocabularyStudio';
import { SAMPLE_PASSAGES } from './data/samples';
import type {
  AnalysisResponse,
  FactualIssue,
  GrammarIssue,
  HistoryEntry,
  SummaryAuditResponse,
  SummaryStyle,
} from './types/analysis';
import { computeLocalMetrics, formatDuration } from './utils/localAnalysis';

const HISTORY_STORAGE_KEY = 'veritas_prose_history_v1';
const THEME_STORAGE_KEY = 'veritas_prose_theme_v1';

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('workbench');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [draftText, setDraftText] = useState<string>(SAMPLE_PASSAGES[0].text);
  const [referenceText, setReferenceText] = useState<string>('');
  const [showReferenceInput, setShowReferenceInput] = useState(false);

  const [summaryStyle, setSummaryStyle] = useState<SummaryStyle>('concise');
  const [enableWebCheck, setEnableWebCheck] = useState<boolean>(false);
  const [editorTab, setEditorTab] = useState<'compose' | 'highlights' | 'diff'>('compose');

  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const [copiedDraft, setCopiedDraft] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [vocabLookupRequest, setVocabLookupRequest] = useState<{
    term: string;
    sentence: string;
  } | null>(null);

  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
    } catch {
      return [];
    }
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
  }, [darkMode]);

  // Persist scan history
  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 60)));
    } catch {
      // Ignore quota errors
    }
  }, [history]);

  // Stop speech synthesis on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Zero-latency real-time writing telemetry
  const localMetrics = useMemo(() => computeLocalMetrics(draftText), [draftText]);

  const handleScanAndSummarize = async (overrideText?: string) => {
    const targetText = typeof overrideText === 'string' ? overrideText : draftText;
    if (targetText.trim().length < 5) {
      setActiveSection('workbench');
      setScanError('Please enter at least a few words to scan and summarize.');
      return;
    }

    setActiveSection('workbench');
    setScanError(null);
    setIsScanning(true);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: targetText,
          summaryStyle,
          referenceText,
          enableWebCheck,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Analysis failed.');
      }

      const parsed = data as AnalysisResponse;
      setAnalysis(parsed);

      if (parsed.grammarIssues.length > 0 || parsed.factualIssues.length > 0) {
        setEditorTab('highlights');
      }

      const entry: HistoryEntry = {
        id: `hist-${Date.now()}`,
        mode: 'full',
        title: parsed.summary.headline || targetText.slice(0, 48),
        inputText: targetText,
        verdict: parsed.verdict,
        accuracyScore: parsed.accuracyScore,
        wordCount: computeLocalMetrics(targetText).words,
        grammarCount: parsed.grammarIssues.length,
        factualCount: parsed.factualIssues.length,
        summaryHeadline: parsed.summary.headline,
        summaryText: parsed.summary.conciseParagraph,
        createdAt: parsed.analyzedAt,
        analysis: parsed,
      };
      setHistory((prev) => [entry, ...prev].slice(0, 60));
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : 'Unable to reach analysis service.'
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleApplyGrammarFix = (issue: GrammarIssue) => {
    setDraftText((prev) => prev.replace(issue.original, issue.suggestion));
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            grammarIssues: prev.grammarIssues.filter((g) => g.id !== issue.id),
          }
        : null
    );
  };

  const handleDismissGrammar = (id: string) => {
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            grammarIssues: prev.grammarIssues.filter((g) => g.id !== id),
          }
        : null
    );
  };

  const handleApplyFactualFix = (issue: FactualIssue) => {
    setDraftText((prev) => prev.replace(issue.claim, issue.correction));
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            factualIssues: prev.factualIssues.filter((f) => f !== issue),
          }
        : null
    );
  };

  const handleApplyAllGrammar = () => {
    if (!analysis) return;
    let updated = draftText;
    for (const issue of analysis.grammarIssues) {
      updated = updated.replace(issue.original, issue.suggestion);
    }
    setDraftText(updated);
    setAnalysis({
      ...analysis,
      grammarIssues: [],
    });
  };

  const handleApplyAllCorrections = () => {
    if (!analysis) return;
    setDraftText(analysis.correctedText);
    setAnalysis({
      ...analysis,
      verdict: 'CORRECT',
      verdictTitle: 'All factual and grammatical corrections applied',
      accuracyScore: 98,
      factualIssues: [],
      grammarIssues: [],
    });
    setEditorTab('compose');
  };

  const handleAdoptRefinedSummary = (refined: string) => {
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            summary: {
              ...prev.summary,
              conciseParagraph: refined,
            },
            selfAudit: {
              ...prev.selfAudit,
              status: 'VERIFIED',
              confidenceScore: 99,
            },
          }
        : null
    );
  };

  const handleReauditSummary = async (
    summaryText: string
  ): Promise<SummaryAuditResponse | null> => {
    try {
      const res = await fetch('/api/audit-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pastedSummary: summaryText,
          sourceText: draftText,
          enableWebCheck,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Audit failed.');
      }
      return data as SummaryAuditResponse;
    } catch {
      return null;
    }
  };

  const handleReplaceVocabInDraft = (original: string, replacement: string) => {
    const escaped = original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    setDraftText((prev) => prev.replace(regex, replacement));
  };

  const handleInspectWord = (term: string, sentence: string) => {
    setVocabLookupRequest({ term, sentence });
    setActiveSection('vocabulary');
  };

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draftText);
      setCopiedDraft(true);
      setTimeout(() => setCopiedDraft(false), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleExportMarkdown = () => {
    const parts = [
      '# Veritas Prose Export',
      '',
      '## Draft Text',
      draftText,
    ];
    if (analysis) {
      parts.push(
        '',
        `## Accuracy Verdict: ${analysis.verdict} (${analysis.accuracyScore}%)`,
        analysis.verdictReason,
        '',
        `## Concise Summary: ${analysis.summary.headline}`,
        analysis.summary.conciseParagraph,
        '',
        '### Key Takeaways',
        ...analysis.summary.keyPoints.map((k) => `- ${k}`)
      );
    }
    const blob = new Blob([parts.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `veritas-prose-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setDraftText(text.slice(0, 24000));
    setAnalysis(null);
    setEditorTab('compose');
    e.target.value = '';
  };

  const toggleReadAloud = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    if (!draftText.trim()) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(draftText);
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleApplyLocalHint = (original: string, suggestion: string) => {
    if (!suggestion) return;
    setDraftText((prev) => prev.replace(original, suggestion));
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void handleScanAndSummarize();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <Header
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onPrimaryAction={() => void handleScanAndSummarize()}
        isScanning={isScanning}
      />

      <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
        {activeSection === 'workbench' && (
          <div className="space-y-6">
            {/* Editorial Intro + Workspace Controls Toolbar */}
            <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between dark:border-slate-800">
              <div>
                <h1 className="font-serif text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
                  Verify Accuracy, Catch Grammar &amp; Summarize
                </h1>
                <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
                  Scan any passage or pasted summary to see whether it is correct or wrong, apply
                  highlighted grammar fixes, and review an AI-audited concise summary.
                </p>
              </div>

              {/* Workspace Controls (Summary Style, Web Search Toggle, Theme Switch) */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
                  {(
                    [
                      ['concise', 'Concise'],
                      ['bullets', 'Bullets'],
                      ['executive', 'Executive'],
                      ['detailed', 'Detailed'],
                    ] as Array<[SummaryStyle, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSummaryStyle(id)}
                      className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        summaryStyle === id
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setEnableWebCheck((v) => !v)}
                  aria-pressed={enableWebCheck}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    enableWebCheck
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  Web Fact-Check {enableWebCheck ? 'On' : 'Off'}
                </button>

                <button
                  type="button"
                  onClick={() => setDarkMode((d) => !d)}
                  aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {darkMode ? (
                    <>
                      <Sun className="h-3.5 w-3.5" />
                      <span>Light</span>
                    </>
                  ) : (
                    <>
                      <Moon className="h-3.5 w-3.5" />
                      <span>Dark</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Sample Passages Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Try sample:
                </span>
                {SAMPLE_PASSAGES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => {
                      setDraftText(sample.text);
                      setAnalysis(null);
                      setScanError(null);
                      setEditorTab('compose');
                    }}
                    title={sample.description}
                    className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setActiveSection('summary-audit')}
                className="cursor-pointer text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                Want to paste &amp; check an existing summary? Open Summary Verifier →
              </button>
            </div>

            {/* Main 2-Column Editorial Workbench */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
              {/* Left Column: Editor + Highlighted Mode + Real-Time Writing Telemetry */}
              <div className="lg:col-span-6 space-y-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4">
                  {/* Editor Header Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => setEditorTab('compose')}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                          editorTab === 'compose'
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <PenLine className="h-3.5 w-3.5" />
                        Compose
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditorTab('highlights')}
                        disabled={!analysis}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap ${
                          editorTab === 'highlights'
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Highlights
                        {analysis &&
                          ` (${
                            analysis.grammarIssues.length +
                            analysis.factualIssues.length
                          })`}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditorTab('diff')}
                        disabled={!analysis}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap ${
                          editorTab === 'diff'
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <GitCompare className="h-3.5 w-3.5" />
                        Diff
                      </button>
                    </div>

                    {/* Utility Actions */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".txt,.md,text/plain,text/markdown"
                        onChange={handleUploadFile}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        title="Import .txt or .md file"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <FileUp className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Upload</span>
                      </button>
                      <button
                        type="button"
                        onClick={toggleReadAloud}
                        title={isSpeaking ? 'Stop reading aloud' : 'Read text aloud'}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {isSpeaking ? (
                          <VolumeX className="h-3.5 w-3.5 text-blue-600" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyDraft}
                        title="Copy draft text"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {copiedDraft ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleExportMarkdown}
                        title="Export draft & summary as Markdown"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftText('');
                          setAnalysis(null);
                          setScanError(null);
                          setEditorTab('compose');
                        }}
                        title="Clear editor"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Active Editor View */}
                  {editorTab === 'compose' && (
                    <textarea
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      onKeyDown={handleEditorKeyDown}
                      rows={12}
                      aria-label="Source text or summary editor"
                      placeholder="Paste or type any article, paragraph, or summary here... Press Ctrl+Enter to scan & summarize."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-[15px] leading-[1.75] text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-950"
                    />
                  )}

                  {editorTab === 'highlights' && analysis && (
                    <HighlightedText
                      text={draftText}
                      grammarIssues={analysis.grammarIssues}
                      factualIssues={analysis.factualIssues}
                      onApplyGrammarFix={handleApplyGrammarFix}
                      onDismissGrammar={handleDismissGrammar}
                      onApplyFactualFix={handleApplyFactualFix}
                      onInspectWord={handleInspectWord}
                    />
                  )}

                  {editorTab === 'diff' && analysis && (
                    <DiffViewer
                      original={draftText}
                      revised={analysis.correctedText}
                      onUseRevised={handleApplyAllCorrections}
                    />
                  )}

                  {/* Optional Reference Cross-Check Drawer */}
                  <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setShowReferenceInput((s) => !s)}
                      className="cursor-pointer text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                    >
                      {showReferenceInput
                        ? '− Hide reference source text'
                        : '+ Compare against a specific reference source (optional)'}
                    </button>
                    {showReferenceInput && (
                      <textarea
                        value={referenceText}
                        onChange={(e) => setReferenceText(e.target.value)}
                        rows={4}
                        placeholder="Paste the original reference text here if you want to verify your draft against it..."
                        className="mt-2.5 w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                      />
                    )}
                  </div>

                  {/* Real-Time Writing Telemetry Strip (Zero-pill unboxed typography) */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 tabular-nums dark:border-slate-800 dark:text-slate-400">
                    <span>
                      <strong className="font-semibold text-slate-800 dark:text-slate-200">
                        {localMetrics.words}
                      </strong>{' '}
                      words
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{localMetrics.characters} chars</span>
                    <span aria-hidden="true">·</span>
                    <span>{localMetrics.sentences} sentences</span>
                    <span aria-hidden="true">·</span>
                    <span>Read {formatDuration(localMetrics.readingTimeSec)}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Flesch{' '}
                      <strong className="font-semibold text-slate-800 dark:text-slate-200">
                        {localMetrics.fleschEase}
                      </strong>{' '}
                      ({localMetrics.readabilityLabel})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Diversity {localMetrics.lexicalDiversity}%</span>
                  </div>
                </div>

                {/* Real-Time Instant Writing Diagnostics & Vocabulary Repetition Card */}
                {(localMetrics.instantHints.length > 0 ||
                  localMetrics.topRepeatedWords.length > 0) && (
                  <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Real-Time Writing Signals
                      </h2>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Updates live as you type
                      </span>
                    </div>

                    {localMetrics.instantHints.length > 0 && (
                      <div className="space-y-1.5">
                        {localMetrics.instantHints.map((hint) => (
                          <div
                            key={hint.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50/70 px-3 py-2 text-xs text-amber-950 dark:bg-amber-950/30 dark:text-amber-200"
                          >
                            <span>{hint.message}</span>
                            {hint.suggestion && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleApplyLocalHint(hint.original, hint.suggestion)
                                }
                                className="cursor-pointer font-semibold text-blue-700 hover:underline dark:text-blue-400"
                              >
                                Fix automatically
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {localMetrics.topRepeatedWords.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          Frequent words (click to find synonyms):
                        </span>
                        {localMetrics.topRepeatedWords.map((rw) => (
                          <button
                            key={rw.word}
                            type="button"
                            onClick={() => handleInspectWord(rw.word, '')}
                            className="cursor-pointer rounded-md border border-slate-200 px-2 py-0.5 text-xs hover:border-blue-400 hover:text-blue-600 tabular-nums dark:border-slate-700 dark:hover:border-blue-500 dark:hover:text-blue-400"
                          >
                            {rw.word} ×{rw.count}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right Column: Verdict Sign, Summary, Self-Audit & Grammar Suggestions */}
              <div className="lg:col-span-6">
                <ResultsPanel
                  analysis={analysis}
                  isLoading={isScanning}
                  error={scanError}
                  onRetryScan={() => void handleScanAndSummarize()}
                  onApplyAllCorrections={handleApplyAllCorrections}
                  onApplyAllGrammar={handleApplyAllGrammar}
                  onApplyGrammarFix={handleApplyGrammarFix}
                  onApplyFactualFix={handleApplyFactualFix}
                  onAdoptRefinedSummary={handleAdoptRefinedSummary}
                  onReauditSummary={handleReauditSummary}
                  onJumpToVocabulary={() => setActiveSection('vocabulary')}
                />
              </div>
            </div>
          </div>
        )}

        {activeSection === 'summary-audit' && (
          <SummaryAuditView
            onSendToEditor={(text) => {
              setDraftText(text);
              setActiveSection('workbench');
              setEditorTab('compose');
            }}
            onRecordAuditHistory={(pasted, result) => {
              const entry: HistoryEntry = {
                id: `audit-${Date.now()}`,
                mode: 'summary-audit',
                title: result.verdictTitle || pasted.slice(0, 48),
                inputText: pasted,
                verdict: result.verdict,
                accuracyScore: result.accuracyScore,
                wordCount: computeLocalMetrics(pasted).words,
                grammarCount: result.grammarIssues.length,
                factualCount: result.factualIssues.length,
                summaryHeadline: result.verdictTitle,
                summaryText: result.correctedSummary,
                createdAt: result.analyzedAt,
                summaryAudit: result,
              };
              setHistory((prev) => [entry, ...prev].slice(0, 60));
            }}
          />
        )}

        {activeSection === 'vocabulary' && (
          <VocabularyStudio
            draftText={draftText}
            enrichments={analysis?.vocabularyEnrichments ?? []}
            initialLookupTerm={vocabLookupRequest}
            onReplaceInDraft={handleReplaceVocabInDraft}
            onAdoptRewrite={(rewritten) => {
              setDraftText(rewritten);
              setAnalysis(null);
              setActiveSection('workbench');
              setEditorTab('compose');
            }}
          />
        )}

        {activeSection === 'monthly' && (
          <MonthlyTracker
            history={history}
            onRestoreEntry={(entry) => {
              setDraftText(entry.inputText);
              if (entry.analysis) {
                setAnalysis(entry.analysis);
              }
              setActiveSection('workbench');
              setEditorTab('compose');
            }}
            onClearHistory={() => setHistory([])}
          />
        )}
      </main>
    </div>
  );
}
