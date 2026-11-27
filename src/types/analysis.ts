export type VerdictStatus = 'CORRECT' | 'INCORRECT' | 'NEEDS_REVISION';

export type SummaryStyle = 'concise' | 'bullets' | 'executive' | 'detailed';

export type RewriteTone = 'concise' | 'formal' | 'academic' | 'plain' | 'persuasive';

export type IssueCategory =
  | 'grammar'
  | 'spelling'
  | 'punctuation'
  | 'style'
  | 'clarity'
  | 'factual';

export interface FactualIssue {
  claim: string;
  issue: string;
  correction: string;
  severity: 'critical' | 'moderate';
  explanation: string;
}

export interface GrammarIssue {
  id: string;
  original: string;
  suggestion: string;
  category: Exclude<IssueCategory, 'factual'>;
  explanation: string;
}

export interface SummaryPayload {
  headline: string;
  conciseParagraph: string;
  keyPoints: string[];
  reductionPercent: number;
}

export interface VocabSuggestionOption {
  word: string;
  nuance: string;
  register: 'formal' | 'concise' | 'vivid' | 'academic';
}

export interface VocabularyEnrichment {
  originalPhrase: string;
  contextSnippet: string;
  reason: string;
  suggestions: VocabSuggestionOption[];
}

export interface SelfAuditClaimCheck {
  statement: string;
  status: 'supported' | 'nuance_lost' | 'unsupported';
  note: string;
}

export interface SelfAuditResult {
  status: 'VERIFIED' | 'CAUTION' | 'FLAGGED';
  confidenceScore: number;
  summaryFeedback: string;
  claimChecks: SelfAuditClaimCheck[];
  refinedSummary: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface AnalysisResponse {
  verdict: VerdictStatus;
  verdictTitle: string;
  verdictReason: string;
  accuracyScore: number;
  writingTone: string;
  strengths: string[];
  factualIssues: FactualIssue[];
  grammarIssues: GrammarIssue[];
  correctedText: string;
  summary: SummaryPayload;
  vocabularyEnrichments: VocabularyEnrichment[];
  selfAudit: SelfAuditResult;
  groundingSources: GroundingSource[];
  webFactCheckNote: string;
  analyzedAt: string;
}

export interface SummaryAuditResponse {
  verdict: VerdictStatus;
  verdictTitle: string;
  verdictReason: string;
  accuracyScore: number;
  factualIssues: FactualIssue[];
  grammarIssues: GrammarIssue[];
  correctedSummary: string;
  claimChecks: SelfAuditClaimCheck[];
  groundingSources: GroundingSource[];
  analyzedAt: string;
}

export interface RewriteResponse {
  rewrittenText: string;
  changesSummary: string[];
  selfAudit: SelfAuditResult;
}

export interface VocabLookupResponse {
  term: string;
  partOfSpeech: string;
  definition: string;
  synonyms: Array<{
    word: string;
    register: 'formal' | 'concise' | 'vivid' | 'academic';
    nuance: string;
  }>;
  antonyms: string[];
  collocations: string[];
  contextRewrite: string;
}

export interface HistoryEntry {
  id: string;
  mode: 'full' | 'summary-audit';
  title: string;
  inputText: string;
  verdict: VerdictStatus;
  accuracyScore: number;
  wordCount: number;
  grammarCount: number;
  factualCount: number;
  summaryHeadline: string;
  summaryText: string;
  createdAt: string;
  analysis?: AnalysisResponse;
  summaryAudit?: SummaryAuditResponse;
}
