/**
 * Core summarization logic.
 * - coerceToFivePoints: turns any block of text into exactly 5 strings.
 * - localSummarize: heuristic extraction from raw job description text.
 */

const FALLBACK_DEFAULTS = [
  'Review the complete job description for additional details.',
  'Relevant industry experience is likely required for this role.',
  'Strong communication and collaboration skills are expected.',
  'Competitive compensation and benefits may be offered.',
  'The role involves contributing to a team-oriented environment.',
];

/**
 * Splits text into sentence-like chunks, cleaning each one.
 */
export function splitIntoSentences(text) {
  if (!text || !text.trim()) return [];

  return text
    .replace(/\r\n/g, '\n')
    .split(/(?<=[.!?])\s+|\n{2,}/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 15);
}

/**
 * Ensures a point string is clean and ends with a period.
 */
function cleanPoint(s) {
  let out = s.trim();
  if (out.startsWith('-') || out.startsWith('•') || out.startsWith('*')) {
    out = out.slice(1).trim();
  }
  // Remove leading numbering like "1." or "1)"
  out = out.replace(/^\d+[.)]\s*/, '');
  if (out && !/[.!?]$/.test(out)) {
    out += '.';
  }
  return out;
}

/**
 * Takes any string (e.g. an AI-generated summary) and coerces it into
 * exactly five non-empty point strings.
 */
export function coerceToFivePoints(text) {
  if (!text || !text.trim()) {
    return [...FALLBACK_DEFAULTS];
  }

  // Prefer newline-delimited bullet points first
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length >= 10);

  const bulletLines = lines.filter((l) =>
    /^[-•*\d]/.test(l)
  );

  const candidates = bulletLines.length >= 3 ? bulletLines : lines;

  if (candidates.length === 0) {
    // Fall back to sentence splitting
    const sentences = splitIntoSentences(text);
    candidates.push(...sentences);
  }

  const points = candidates
    .slice(0, 5)
    .map(cleanPoint)
    .filter((p) => p.length > 0);

  // Pad with defaults if we have fewer than 5
  while (points.length < 5) {
    points.push(FALLBACK_DEFAULTS[points.length]);
  }

  return points.slice(0, 5);
}

// Keywords weighted by how indicative they are of important sentences
const HIGH_WEIGHT_WORDS = [
  'responsible', 'require', 'must', 'essential', 'experience',
  'skill', 'qualification', 'degree', 'knowledge', 'proficien',
  'looking for', 'seeking', 'candidate', 'role', 'position',
];

const MEDIUM_WEIGHT_WORDS = [
  'develop', 'manage', 'design', 'build', 'lead', 'collaborate',
  'team', 'work', 'support', 'provide', 'ensure', 'maintain',
  'benefit', 'salary', 'compensation', 'opportunity',
];

function scoreSentence(sentence, index, total) {
  const lower = sentence.toLowerCase();
  let score = 0;

  // Position bonus: first and last ~30% of the document carry more context
  const relPos = index / Math.max(total - 1, 1);
  if (relPos <= 0.30 || relPos >= 0.70) score += 2;

  // Length sweet-spot: 60–250 chars
  if (sentence.length >= 60 && sentence.length <= 250) score += 2;
  else if (sentence.length >= 30) score += 1;

  for (const kw of HIGH_WEIGHT_WORDS) {
    if (lower.includes(kw)) score += 3;
  }
  for (const kw of MEDIUM_WEIGHT_WORDS) {
    if (lower.includes(kw)) score += 1;
  }

  return score;
}

/**
 * Deterministic heuristic summarizer that works with no external API.
 * Extracts five meaningful sentences from the raw job description.
 */
export function localSummarize(text) {
  if (!text || !text.trim()) {
    return [...FALLBACK_DEFAULTS];
  }

  const sentences = splitIntoSentences(text);

  if (sentences.length === 0) {
    return [...FALLBACK_DEFAULTS];
  }

  const scored = sentences.map((sentence, index) => ({
    sentence,
    index,
    score: scoreSentence(sentence, index, sentences.length),
  }));

  // Sort by score descending, pick top 5, then re-sort by original order
  const top5 = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .sort((a, b) => a.index - b.index)
    .map((item) => cleanPoint(item.sentence));

  // Pad with defaults
  while (top5.length < 5) {
    top5.push(FALLBACK_DEFAULTS[top5.length]);
  }

  return top5.slice(0, 5);
}
