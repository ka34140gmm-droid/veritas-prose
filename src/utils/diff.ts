export interface DiffSegment {
  type: 'equal' | 'added' | 'removed';
  text: string;
}

/**
 * Simple, fast word-level LCS diff for comparing original vs corrected prose.
 */
export function computeWordDiff(original: string, revised: string): DiffSegment[] {
  const a = original.split(/(\s+)/).filter((t) => t.length > 0);
  const b = revised.split(/(\s+)/).filter((t) => t.length > 0);

  // Guard against overly huge arrays by falling back to line diff if > 1400 tokens
  if (a.length * b.length > 600000) {
    return computeLineDiff(original, revised);
  }

  const m = a.length;
  const n = b.length;
  const dp: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const raw: DiffSegment[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      raw.push({ type: 'equal', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: 'removed', text: a[i] });
      i++;
    } else {
      raw.push({ type: 'added', text: b[j] });
      j++;
    }
  }
  while (i < m) {
    raw.push({ type: 'removed', text: a[i++] });
  }
  while (j < n) {
    raw.push({ type: 'added', text: b[j++] });
  }

  // Merge adjacent segments of the same type
  const merged: DiffSegment[] = [];
  for (const seg of raw) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === seg.type) {
      prev.text += seg.text;
    } else {
      merged.push({ ...seg });
    }
  }
  return merged;
}

function computeLineDiff(original: string, revised: string): DiffSegment[] {
  const aLines = original.split('\n');
  const bLines = revised.split('\n');
  const out: DiffSegment[] = [];
  const maxLen = Math.max(aLines.length, bLines.length);
  for (let idx = 0; idx < maxLen; idx++) {
    const al = aLines[idx];
    const bl = bLines[idx];
    if (al === bl && al !== undefined) {
      out.push({ type: 'equal', text: al + '\n' });
    } else {
      if (al !== undefined) out.push({ type: 'removed', text: al + '\n' });
      if (bl !== undefined) out.push({ type: 'added', text: bl + '\n' });
    }
  }
  return out;
}
