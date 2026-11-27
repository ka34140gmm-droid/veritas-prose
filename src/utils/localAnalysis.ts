export interface LocalDiagnosticHint {
  id: string;
  original: string;
  suggestion: string;
  type: 'spacing' | 'repetition' | 'length' | 'passive';
  message: string;
}

export interface LocalWritingMetrics {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  avgWordsPerSentence: number;
  readingTimeSec: number;
  speakingTimeSec: number;
  fleschEase: number;
  gradeLevel: number;
  readabilityLabel: string;
  lexicalDiversity: number;
  topRepeatedWords: Array<{ word: string; count: number }>;
  instantHints: LocalDiagnosticHint[];
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of',
  'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
  'can', 'may', 'might', 'that', 'this', 'these', 'those', 'it', 'its', 'they',
  'them', 'their', 'we', 'our', 'you', 'your', 'he', 'she', 'his', 'her', 'i',
  'my', 'not', 'no', 'so', 'if', 'then', 'than', 'when', 'where', 'which', 'who',
  'what', 'about', 'into', 'over', 'after', 'before', 'there', 'also', 'very',
]);

function countSyllables(word: string): number {
  const cleaned = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!cleaned) return 0;
  if (cleaned.length <= 3) return 1;
  const trimmed = cleaned.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const matches = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, matches ? matches.length : 1);
}

export function computeLocalMetrics(text: string): LocalWritingMetrics {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      words: 0,
      characters: 0,
      charactersNoSpaces: 0,
      sentences: 0,
      paragraphs: 0,
      avgWordsPerSentence: 0,
      readingTimeSec: 0,
      speakingTimeSec: 0,
      fleschEase: 0,
      gradeLevel: 0,
      readabilityLabel: 'Awaiting text',
      lexicalDiversity: 0,
      topRepeatedWords: [],
      instantHints: [],
    };
  }

  const wordTokens = trimmed.match(/\b[\w'’-]+\b/g) ?? [];
  const words = wordTokens.length;
  const characters = text.length;
  const charactersNoSpaces = text.replace(/\s/g, '').length;

  const sentenceSplits = trimmed
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const sentences = Math.max(words > 0 ? 1 : 0, sentenceSplits.length);

  const paragraphs = trimmed
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0).length;

  const avgWordsPerSentence = sentences > 0 ? Number((words / sentences).toFixed(1)) : 0;
  const readingTimeSec = Math.max(1, Math.round((words / 225) * 60));
  const speakingTimeSec = Math.max(1, Math.round((words / 140) * 60));

  let totalSyllables = 0;
  const freqMap = new Map<string, number>();
  const uniqueSet = new Set<string>();

  for (const token of wordTokens) {
    const lower = token.toLowerCase();
    uniqueSet.add(lower);
    totalSyllables += countSyllables(lower);
    if (lower.length >= 4 && !STOP_WORDS.has(lower)) {
      freqMap.set(lower, (freqMap.get(lower) ?? 0) + 1);
    }
  }

  const syllablesPerWord = words > 0 ? totalSyllables / words : 1;
  const wordsPerSent = sentences > 0 ? words / sentences : 1;

  const rawFlesch = 206.835 - 1.015 * wordsPerSent - 84.6 * syllablesPerWord;
  const fleschEase = words >= 5 ? Math.max(0, Math.min(100, Math.round(rawFlesch))) : 0;

  const rawGrade = 0.39 * wordsPerSent + 11.8 * syllablesPerWord - 15.59;
  const gradeLevel = words >= 5 ? Math.max(1, Math.min(18, Number(rawGrade.toFixed(1)))) : 0;

  let readabilityLabel = 'Too short to score';
  if (words >= 5) {
    if (fleschEase >= 80) readabilityLabel = 'Easy & conversational';
    else if (fleschEase >= 60) readabilityLabel = 'Clear standard prose';
    else if (fleschEase >= 40) readabilityLabel = 'Moderately dense';
    else readabilityLabel = 'Academic / technical';
  }

  const lexicalDiversity = words > 0 ? Math.round((uniqueSet.size / words) * 100) : 0;

  const topRepeatedWords = Array.from(freqMap.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word, count]) => ({ word, count }));

  const instantHints: LocalDiagnosticHint[] = [];

  // 1. Repeated consecutive words ("the the")
  const dupRegex = /\b([a-zA-Z]+)\s+\1\b/gi;
  let dupMatch: RegExpExecArray | null;
  while ((dupMatch = dupRegex.exec(text)) !== null && instantHints.length < 6) {
    instantHints.push({
      id: `dup-${dupMatch.index}`,
      original: dupMatch[0],
      suggestion: dupMatch[1],
      type: 'repetition',
      message: `Repeated word "${dupMatch[1]}" detected.`,
    });
  }

  // 2. Multiple consecutive spaces
  const multiSpaceMatch = text.match(/ {2,}/);
  if (multiSpaceMatch) {
    instantHints.push({
      id: 'spacing-double',
      original: multiSpaceMatch[0],
      suggestion: ' ',
      type: 'spacing',
      message: 'Extra consecutive spaces found.',
    });
  }

  // 3. Long run-on sentence check
  for (let i = 0; i < sentenceSplits.length; i++) {
    const s = sentenceSplits[i];
    const sWords = (s.match(/\b[\w'’-]+\b/g) ?? []).length;
    if (sWords >= 38 && instantHints.length < 8) {
      instantHints.push({
        id: `long-${i}`,
        original: s.slice(0, 60) + (s.length > 60 ? '...' : ''),
        suggestion: '',
        type: 'length',
        message: `Long sentence (${sWords} words). Consider splitting for clarity.`,
      });
    }
  }

  return {
    words,
    characters,
    charactersNoSpaces,
    sentences,
    paragraphs,
    avgWordsPerSentence,
    readingTimeSec,
    speakingTimeSec,
    fleschEase,
    gradeLevel,
    readabilityLabel,
    lexicalDiversity,
    topRepeatedWords,
    instantHints,
  };
}

export function formatDuration(seconds: number): string {
  if (seconds <= 0) return '0s';
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}
