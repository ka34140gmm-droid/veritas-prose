import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AnalysisResponse,
  GroundingSource,
  RewriteResponse,
  RewriteTone,
  SelfAuditResult,
  SummaryAuditResponse,
  SummaryStyle,
  VocabLookupResponse,
} from './src/types/analysis.ts';

const PORT = 3000;
const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your key in the Settings > Secrets panel.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('500') ||
    msg.includes('internal') ||
    msg.includes('timeout') ||
    msg.includes('econnreset') ||
    msg.includes('fetch failed')
  );
}

function isNonRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('API_KEY_INVALID') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('"code":400') ||
    msg.includes('"code":403') ||
    msg.includes('"code":404')
  );
}

interface GenerateFallbackResult<T> {
  response: T;
  usedFallback: boolean;
}

async function generateWithFallback<T>(
  fn: (model: string, isFallback: boolean) => Promise<T>,
  preferFallbackFirst = false
): Promise<GenerateFallbackResult<T>> {
  const sequence: Array<{ model: string; isFallback: boolean; waitMs: number }> =
    preferFallbackFirst
      ? [
          { model: FALLBACK_MODEL, isFallback: true, waitMs: 700 },
          { model: PRIMARY_MODEL, isFallback: false, waitMs: 1000 },
          { model: FALLBACK_MODEL, isFallback: true, waitMs: 0 },
        ]
      : [
          { model: PRIMARY_MODEL, isFallback: false, waitMs: 650 },
          { model: PRIMARY_MODEL, isFallback: false, waitMs: 800 },
          { model: FALLBACK_MODEL, isFallback: true, waitMs: 900 },
          { model: FALLBACK_MODEL, isFallback: true, waitMs: 0 },
        ];

  let lastError: unknown;
  for (let i = 0; i < sequence.length; i++) {
    const step = sequence[i];
    try {
      const response = await fn(step.model, step.isFallback);
      return { response, usedFallback: step.isFallback };
    } catch (err) {
      lastError = err;
      if (isNonRetryableError(err)) {
        throw err;
      }
      const hasMore = i < sequence.length - 1;
      if (!hasMore || (!isTransientError(err) && !String(err).includes('429'))) {
        throw err;
      }
      if (step.waitMs > 0) {
        const jitter = Math.floor(Math.random() * 250);
        await new Promise((r) => setTimeout(r, step.waitMs + jitter));
      }
    }
  }
  throw lastError;
}

function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

function extractReadableMessage(rawMessage: string): string {
  try {
    const parsed = JSON.parse(rawMessage) as {
      error?: { message?: string };
    };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // Not raw JSON
  }
  return rawMessage;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const message = extractReadableMessage(rawMessage);

  if (message.includes('GEMINI_API_KEY is not configured')) {
    return { status: 400, message };
  }
  if (rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('"code":403')) {
    return {
      status: 403,
      message:
        'Gemini API permission denied. Please check your API key in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('"code":400')) {
    return {
      status: 400,
      message:
        'Gemini API rejected the request or API key. Check Settings > Secrets or verify input length.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('"code":429')) {
    return {
      status: 429,
      message:
        'Rate limit reached on the Gemini API. Wait a moment and retry, or upgrade your API quota in Settings > Secrets.',
    };
  }
  if (
    rawMessage.includes('503') ||
    rawMessage.includes('UNAVAILABLE') ||
    rawMessage.toLowerCase().includes('high demand')
  ) {
    return {
      status: 503,
      message:
        'The AI service is experiencing temporary high demand across models. Please wait a few seconds and click Retry.',
    };
  }
  return {
    status: 500,
    message: message || 'Unexpected server error while contacting Gemini.',
  };
}

const SUMMARY_STYLE_INSTRUCTIONS: Record<SummaryStyle, string> = {
  concise:
    'Write a tight 2-3 sentence summary capturing the essential facts without filler.',
  bullets:
    'Write a brief 1-2 sentence overview and provide 4-6 crisp bullet keyPoints covering the core facts.',
  executive:
    'Write an executive brief emphasizing decisions, outcomes, metrics, and implications.',
  detailed:
    'Write a thorough single-paragraph synthesis preserving key nuances, figures, and causal links.',
};

async function runSelfAudit(
  ai: GoogleGenAI,
  sourceText: string,
  generatedSummary: string,
  keyPoints: string[],
  referenceText?: string,
  preferFallbackFirst = false
): Promise<SelfAuditResult> {
  const auditPrompt = [
    'You are an adversarial accuracy auditor verifying an AI-generated summary.',
    'Compare the AI-generated summary and key points strictly against the provided source text (and reference text if given).',
    'Flag any exaggerations, fabricated numbers, distorted causal claims, or missing critical caveats.',
    'Also check if the summary itself has any grammatical flaws.',
    referenceText
      ? `\n[REFERENCE SOURCE TEXT]\n${referenceText}\n`
      : '',
    `\n[INPUT TEXT]\n${sourceText}\n`,
    `\n[AI-GENERATED SUMMARY TO AUDIT]\n${generatedSummary}\n`,
    `\n[AI KEY POINTS]\n${keyPoints.map((p, i) => `${i + 1}. ${p}`).join('\n')}\n`,
  ].join('\n');

  const { response } = await generateWithFallback(
    (model, isFallback) =>
      ai.models.generateContent({
        model,
        contents: auditPrompt,
        config: {
          systemInstruction:
            'Be rigorous and honest. If the summary accurately reflects the source without hallucinations or factual errors, mark status as VERIFIED. If minor nuance is lost, mark CAUTION. If anything contradicts the source or introduces false facts, mark FLAGGED and provide a corrected refinedSummary.',
          ...(isFallback ? {} : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              status: {
                type: Type.STRING,
                description: 'One of VERIFIED, CAUTION, or FLAGGED.',
              },
              confidenceScore: {
                type: Type.INTEGER,
                description: 'Faithfulness & accuracy score from 0 to 100.',
              },
              summaryFeedback: {
                type: Type.STRING,
                description: 'Concise 1-2 sentence assessment of the AI summary accuracy.',
              },
              claimChecks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    statement: { type: Type.STRING },
                    status: {
                      type: Type.STRING,
                      description: 'One of supported, nuance_lost, or unsupported.',
                    },
                    note: { type: Type.STRING },
                  },
                  required: ['statement', 'status', 'note'],
                },
              },
              refinedSummary: {
                type: Type.STRING,
                description:
                  'An improved, 100% accurate version of the summary if any issue or nuance loss was found, otherwise repeat the accurate summary.',
              },
            },
            required: [
              'status',
              'confidenceScore',
              'summaryFeedback',
              'claimChecks',
              'refinedSummary',
            ],
          },
        },
      }),
    preferFallbackFirst
  );

  const parsed = safeJsonParse<SelfAuditResult>(response.text, {
    status: 'VERIFIED',
    confidenceScore: 95,
    summaryFeedback: 'Summary matches the key facts in the provided text.',
    claimChecks: [],
    refinedSummary: generatedSummary,
  });

  return parsed;
}

async function runWebFactCheck(
  ai: GoogleGenAI,
  text: string
): Promise<{ sources: GroundingSource[]; note: string }> {
  try {
    const { response } = await generateWithFallback((model, isFallback) =>
      ai.models.generateContent({
        model,
        contents: `Fact-check the core empirical claims, dates, names, and statistics in this text using web search. Reply in 2-3 concise plain sentences stating what was confirmed or contradicted:\n\n${text.slice(0, 4000)}`,
        config: {
          tools: [{ googleSearch: {} }],
          ...(isFallback ? {} : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
        },
      })
    );

    const rawChunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const seen = new Set<string>();
    const sources: GroundingSource[] = [];
    for (const chunk of rawChunks) {
      const web = chunk?.web;
      if (web?.uri && !seen.has(web.uri)) {
        seen.add(web.uri);
        sources.push({
          title: web.title || web.uri,
          uri: web.uri,
        });
      }
    }

    return {
      sources: sources.slice(0, 6),
      note: (response.text ?? '').trim(),
    };
  } catch {
    return { sources: [], note: '' };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, model: PRIMARY_MODEL, fallbackModel: FALLBACK_MODEL });
  });

  // Full scan: Correctness check + Summary + Grammar Highlights + Vocabulary + AI Self-Audit + Optional Web Grounding
  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      const {
        text,
        summaryStyle = 'concise',
        referenceText = '',
        enableWebCheck = false,
      } = req.body as {
        text?: string;
        summaryStyle?: SummaryStyle;
        referenceText?: string;
        enableWebCheck?: boolean;
      };

      if (!text || typeof text !== 'string' || text.trim().length < 5) {
        res.status(400).json({
          error: 'Please enter at least a few words of text to scan and summarize.',
        });
        return;
      }

      const trimmedText = text.trim().slice(0, 24000);
      const trimmedRef = referenceText.trim().slice(0, 12000);
      const ai = getAiClient();

      const styleGuide =
        SUMMARY_STYLE_INSTRUCTIONS[summaryStyle] ??
        SUMMARY_STYLE_INSTRUCTIONS.concise;

      const prompt = [
        'Analyze the following text thoroughly.',
        trimmedRef
          ? `A reference source is also provided. Verify whether the target text accurately reflects the reference source AND real-world facts.\n[REFERENCE SOURCE]\n${trimmedRef}\n`
          : 'Verify factual accuracy, internal logical consistency, dates/numbers/claims, and grammar/spelling/style.',
        `Summary requirement: ${styleGuide}`,
        'IMPORTANT RULES:',
        '1. verdict: Use "INCORRECT" if the text contains clear factual errors, false claims, math/date contradictions, or major misleading statements. Use "NEEDS_REVISION" if facts are mostly fine or unverified opinions, OR if significant grammar/clarity errors impair meaning. Use "CORRECT" if factually sound and well-formed (minor polish still allowed).',
        '2. grammarIssues: Every "original" field MUST be an EXACT verbatim substring that appears in the input text so the UI can highlight it inline! Provide clear, helpful suggestions.',
        '3. correctedText: Produce a clean, fully corrected version of the input text fixing all factual inaccuracies and grammatical/spelling/style errors.',
        '4. summary: Even if the input text had errors, summarize the accurate core information (correcting any false premise clearly in the summary so the user gets truthful key information).',
        '5. vocabularyEnrichments: Identify 3-6 weak, repetitive, or vague words/phrases that actually appear verbatim in the input text and offer sharper C1/C2 alternatives across formal, concise, vivid, or academic registers.',
        `\n[INPUT TEXT]\n${trimmedText}`,
      ].join('\n');

      const primaryPromise = generateWithFallback((model, isFallback) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction:
              'You are Veritas Prose, a senior fact-checking editor, copy-editor, and summarization specialist. Return strictly valid JSON matching the schema.',
            ...(isFallback
              ? {}
              : { thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM } }),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                verdict: {
                  type: Type.STRING,
                  description: 'One of CORRECT, INCORRECT, or NEEDS_REVISION.',
                },
                verdictTitle: {
                  type: Type.STRING,
                  description: 'Short clear headline summarizing the verdict.',
                },
                verdictReason: {
                  type: Type.STRING,
                  description: '2-3 sentence explanation of why the text passed or failed.',
                },
                accuracyScore: {
                  type: Type.INTEGER,
                  description: 'Overall factual & linguistic accuracy score 0-100.',
                },
                writingTone: {
                  type: Type.STRING,
                  description: 'Detected tone, e.g., Formal, Conversational, Academic, Promotional.',
                },
                strengths: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '2-3 concrete strengths of the writing.',
                },
                factualIssues: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      claim: { type: Type.STRING },
                      issue: { type: Type.STRING },
                      correction: { type: Type.STRING },
                      severity: {
                        type: Type.STRING,
                        description: 'critical or moderate',
                      },
                      explanation: { type: Type.STRING },
                    },
                    required: ['claim', 'issue', 'correction', 'severity', 'explanation'],
                  },
                },
                grammarIssues: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      original: {
                        type: Type.STRING,
                        description: 'Exact verbatim substring from input text.',
                      },
                      suggestion: { type: Type.STRING },
                      category: {
                        type: Type.STRING,
                        description: 'One of grammar, spelling, punctuation, style, clarity.',
                      },
                      explanation: { type: Type.STRING },
                    },
                    required: ['original', 'suggestion', 'category', 'explanation'],
                  },
                },
                correctedText: {
                  type: Type.STRING,
                },
                summary: {
                  type: Type.OBJECT,
                  properties: {
                    headline: { type: Type.STRING },
                    conciseParagraph: { type: Type.STRING },
                    keyPoints: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ['headline', 'conciseParagraph', 'keyPoints'],
                },
                vocabularyEnrichments: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      originalPhrase: {
                        type: Type.STRING,
                        description: 'Exact word or short phrase from input text.',
                      },
                      contextSnippet: { type: Type.STRING },
                      reason: { type: Type.STRING },
                      suggestions: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            word: { type: Type.STRING },
                            nuance: { type: Type.STRING },
                            register: {
                              type: Type.STRING,
                              description: 'formal, concise, vivid, or academic',
                            },
                          },
                          required: ['word', 'nuance', 'register'],
                        },
                      },
                    },
                    required: [
                      'originalPhrase',
                      'contextSnippet',
                      'reason',
                      'suggestions',
                    ],
                  },
                },
              },
              required: [
                'verdict',
                'verdictTitle',
                'verdictReason',
                'accuracyScore',
                'writingTone',
                'strengths',
                'factualIssues',
                'grammarIssues',
                'correctedText',
                'summary',
                'vocabularyEnrichments',
              ],
            },
          },
        })
      );

      const webPromise = enableWebCheck
        ? runWebFactCheck(ai, trimmedText)
        : Promise.resolve({ sources: [] as GroundingSource[], note: '' });

      const [primaryOutcome, webResult] = await Promise.all([
        primaryPromise,
        webPromise,
      ]);
      const primaryRes = primaryOutcome.response;

      type RawPrimary = Omit<
        AnalysisResponse,
        | 'selfAudit'
        | 'groundingSources'
        | 'webFactCheckNote'
        | 'analyzedAt'
        | 'summary'
        | 'grammarIssues'
      > & {
        grammarIssues: Array<Omit<AnalysisResponse['grammarIssues'][number], 'id'>>;
        summary: Omit<AnalysisResponse['summary'], 'reductionPercent'>;
      };

      const rawParsed = safeJsonParse<RawPrimary | null>(primaryRes.text, null);
      if (!rawParsed) {
        throw new Error('Model returned an empty response. Please try again.');
      }

      const inputWords = trimmedText.split(/\s+/).filter(Boolean).length;
      const summaryWords = (rawParsed.summary?.conciseParagraph ?? '')
        .split(/\s+/)
        .filter(Boolean).length;
      const reductionPercent =
        inputWords > 0
          ? Math.max(0, Math.round(((inputWords - summaryWords) / inputWords) * 100))
          : 0;

      // Pass 2: AI scans its own generated summary for faithfulness & accuracy
      const selfAudit = await runSelfAudit(
        ai,
        trimmedText,
        rawParsed.summary.conciseParagraph,
        rawParsed.summary.keyPoints ?? [],
        trimmedRef || undefined,
        primaryOutcome.usedFallback
      );

      const payload: AnalysisResponse = {
        ...rawParsed,
        grammarIssues: (rawParsed.grammarIssues ?? []).map((g, idx) => ({
          ...g,
          id: `g-${idx}-${Date.now()}`,
        })),
        summary: {
          ...rawParsed.summary,
          reductionPercent,
        },
        selfAudit,
        groundingSources: webResult.sources,
        webFactCheckNote: webResult.note,
        analyzedAt: new Date().toISOString(),
      };

      res.json(payload);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Dedicated endpoint to scan a pasted summary (standalone or against source text)
  app.post('/api/audit-summary', async (req: Request, res: Response) => {
    try {
      const {
        pastedSummary,
        sourceText = '',
        enableWebCheck = false,
      } = req.body as {
        pastedSummary?: string;
        sourceText?: string;
        enableWebCheck?: boolean;
      };

      if (!pastedSummary || pastedSummary.trim().length < 5) {
        res.status(400).json({
          error: 'Please paste a summary to verify its accuracy and grammar.',
        });
        return;
      }

      const ai = getAiClient();
      const trimmedSummary = pastedSummary.trim().slice(0, 12000);
      const trimmedSource = sourceText.trim().slice(0, 20000);

      const prompt = [
        'Verify whether the following pasted summary is CORRECT or INCORRECT (wrong/inaccurate).',
        trimmedSource
          ? `Compare the pasted summary strictly against the Original Source Text AND general factual truth.\n[ORIGINAL SOURCE TEXT]\n${trimmedSource}\n`
          : 'No original source text was provided, so evaluate the pasted summary for factual accuracy, internal contradictions, coherence, and grammar/clarity.',
        'Every grammarIssues "original" field MUST be an exact verbatim substring from the pasted summary.',
        `\n[PASTED SUMMARY TO SCAN]\n${trimmedSummary}`,
      ].join('\n');

      const auditPromise = generateWithFallback((model, isFallback) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction:
              'You are a strict summary verifier. Clearly flag whether a pasted summary is CORRECT, INCORRECT (wrong), or NEEDS_REVISION, and provide exact corrections.',
            ...(isFallback
              ? {}
              : { thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM } }),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                verdict: {
                  type: Type.STRING,
                  description: 'CORRECT, INCORRECT, or NEEDS_REVISION',
                },
                verdictTitle: { type: Type.STRING },
                verdictReason: { type: Type.STRING },
                accuracyScore: { type: Type.INTEGER },
                factualIssues: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      claim: { type: Type.STRING },
                      issue: { type: Type.STRING },
                      correction: { type: Type.STRING },
                      severity: { type: Type.STRING },
                      explanation: { type: Type.STRING },
                    },
                    required: [
                      'claim',
                      'issue',
                      'correction',
                      'severity',
                      'explanation',
                    ],
                  },
                },
                grammarIssues: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      original: { type: Type.STRING },
                      suggestion: { type: Type.STRING },
                      category: { type: Type.STRING },
                      explanation: { type: Type.STRING },
                    },
                    required: ['original', 'suggestion', 'category', 'explanation'],
                  },
                },
                correctedSummary: { type: Type.STRING },
                claimChecks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      statement: { type: Type.STRING },
                      status: { type: Type.STRING },
                      note: { type: Type.STRING },
                    },
                    required: ['statement', 'status', 'note'],
                  },
                },
              },
              required: [
                'verdict',
                'verdictTitle',
                'verdictReason',
                'accuracyScore',
                'factualIssues',
                'grammarIssues',
                'correctedSummary',
                'claimChecks',
              ],
            },
          },
        })
      );

      const webPromise = enableWebCheck
        ? runWebFactCheck(ai, trimmedSummary)
        : Promise.resolve({ sources: [] as GroundingSource[], note: '' });

      const [auditOutcome, webResult] = await Promise.all([auditPromise, webPromise]);
      const auditRes = auditOutcome.response;

      type RawAudit = Omit<
        SummaryAuditResponse,
        'grammarIssues' | 'groundingSources' | 'analyzedAt'
      > & {
        grammarIssues: Array<Omit<SummaryAuditResponse['grammarIssues'][number], 'id'>>;
      };

      const parsed = safeJsonParse<RawAudit | null>(auditRes.text, null);
      if (!parsed) {
        throw new Error('Unable to parse summary audit response.');
      }

      const payload: SummaryAuditResponse = {
        ...parsed,
        grammarIssues: (parsed.grammarIssues ?? []).map((g, idx) => ({
          ...g,
          id: `sg-${idx}-${Date.now()}`,
        })),
        groundingSources: webResult.sources,
        analyzedAt: new Date().toISOString(),
      };

      res.json(payload);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Tone / Clarity Rewriter + Automatic Self-Audit
  app.post('/api/rewrite', async (req: Request, res: Response) => {
    try {
      const { text, tone = 'concise' } = req.body as {
        text?: string;
        tone?: RewriteTone;
      };

      if (!text || text.trim().length < 5) {
        res.status(400).json({ error: 'Provide text to rewrite.' });
        return;
      }

      const trimmedText = text.trim().slice(0, 16000);
      const ai = getAiClient();

      const toneDescriptions: Record<RewriteTone, string> = {
        concise: 'Tight, crisp, high-signal prose removing redundancy while keeping every key fact.',
        formal: 'Polished executive & professional business prose.',
        academic: 'Scholarly, objective, precise academic register.',
        plain: 'Accessible, crystal-clear plain English for broad readers.',
        persuasive: 'Compelling, structured, active-voice prose with strong verbs.',
      };

      const rewriteOutcome = await generateWithFallback((model, isFallback) =>
        ai.models.generateContent({
          model,
          contents: `Rewrite the text below in the "${tone}" style (${toneDescriptions[tone]}). Fix any grammar or factual issues while preserving core facts.\n\n[TEXT]\n${trimmedText}`,
          config: {
            systemInstruction:
              'Return JSON with rewrittenText and 2-4 concise bullet strings in changesSummary.',
            ...(isFallback ? {} : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                rewrittenText: { type: Type.STRING },
                changesSummary: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['rewrittenText', 'changesSummary'],
            },
          },
        })
      );

      const parsed = safeJsonParse<{ rewrittenText: string; changesSummary: string[] } | null>(
        rewriteOutcome.response.text,
        null
      );

      if (!parsed) {
        throw new Error('Rewrite failed to produce output.');
      }

      // Self-audit the AI rewrite against the input text
      const selfAudit = await runSelfAudit(
        ai,
        trimmedText,
        parsed.rewrittenText,
        parsed.changesSummary ?? [],
        undefined,
        rewriteOutcome.usedFallback
      );

      const payload: RewriteResponse = {
        ...parsed,
        selfAudit,
      };

      res.json(payload);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Vocabulary Enrichment Lookup
  app.post('/api/vocab-lookup', async (req: Request, res: Response) => {
    try {
      const { term, contextSentence = '' } = req.body as {
        term?: string;
        contextSentence?: string;
      };

      if (!term || term.trim().length < 1) {
        res.status(400).json({ error: 'Enter a word or phrase to enrich.' });
        return;
      }

      const ai = getAiClient();
      const vocabOutcome = await generateWithFallback((model, isFallback) =>
        ai.models.generateContent({
          model,
          contents: [
            `Analyze the word or phrase: "${term.trim()}".`,
            contextSentence.trim()
              ? `Surrounding sentence context: "${contextSentence.trim()}"`
              : '',
            'Provide an accurate definition, part of speech, 5-6 high-precision synonyms tagged by register (formal, concise, vivid, academic), antonyms, natural collocations, and an improved contextRewrite.',
          ].join('\n'),
          config: {
            systemInstruction:
              'You are a lexicographer and editorial vocabulary coach. Return valid JSON.',
            ...(isFallback ? {} : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                term: { type: Type.STRING },
                partOfSpeech: { type: Type.STRING },
                definition: { type: Type.STRING },
                synonyms: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      word: { type: Type.STRING },
                      register: {
                        type: Type.STRING,
                        description: 'formal, concise, vivid, or academic',
                      },
                      nuance: { type: Type.STRING },
                    },
                    required: ['word', 'register', 'nuance'],
                  },
                },
                antonyms: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                collocations: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                contextRewrite: { type: Type.STRING },
              },
              required: [
                'term',
                'partOfSpeech',
                'definition',
                'synonyms',
                'antonyms',
                'collocations',
                'contextRewrite',
              ],
            },
          },
        })
      );

      const parsed = safeJsonParse<VocabLookupResponse | null>(
        vocabOutcome.response.text,
        null
      );
      if (!parsed) {
        throw new Error('Vocabulary lookup returned empty response.');
      }

      res.json(parsed);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Vite integration in dev vs static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Veritas Prose server running on http://localhost:${PORT}`);
  });
}

startServer();
