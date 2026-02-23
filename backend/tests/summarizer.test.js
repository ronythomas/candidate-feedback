import { describe, it, expect } from 'vitest';
import {
  splitIntoSentences,
  coerceToFivePoints,
  localSummarize,
} from '../src/summarizer.js';

// ── Helper ────────────────────────────────────────────────────────────────────
function allNonEmptyStrings(arr) {
  return arr.every((p) => typeof p === 'string' && p.trim().length > 0);
}

// ── splitIntoSentences ────────────────────────────────────────────────────────
describe('splitIntoSentences', () => {
  it('returns an array for normal text', () => {
    const result = splitIntoSentences('We need a developer. They must know JS.');
    expect(Array.isArray(result)).toBe(true);
  });

  it('returns empty array for empty string', () => {
    expect(splitIntoSentences('')).toEqual([]);
    expect(splitIntoSentences('   ')).toEqual([]);
  });

  it('returns empty array for null/undefined', () => {
    expect(splitIntoSentences(null)).toEqual([]);
    expect(splitIntoSentences(undefined)).toEqual([]);
  });

  it('filters out very short fragments', () => {
    const result = splitIntoSentences('Hi. OK. We are looking for a skilled engineer.');
    // "Hi." and "OK." are < 15 chars, should be filtered
    expect(result.every((s) => s.length >= 15)).toBe(true);
  });
});

// ── coerceToFivePoints ────────────────────────────────────────────────────────
describe('coerceToFivePoints', () => {
  it('returns exactly 5 points from a rich paragraph', () => {
    const text =
      'We are seeking a software engineer with strong JavaScript skills. ' +
      'You will design and implement RESTful APIs. ' +
      'Experience with cloud platforms such as AWS is required. ' +
      'A bachelor's degree in computer science or equivalent is preferred. ' +
      'You will work closely with product and design teams. ' +
      'Excellent communication skills are a must.';
    expect(coerceToFivePoints(text)).toHaveLength(5);
  });

  it('returns exactly 5 points from bullet-formatted text', () => {
    const text =
      '- Strong Python skills\n' +
      '- Experience with machine learning\n' +
      '- Familiarity with Docker and Kubernetes\n' +
      '- Excellent problem-solving abilities\n' +
      '- Ability to work in a fast-paced environment';
    expect(coerceToFivePoints(text)).toHaveLength(5);
  });

  it('pads to 5 when fewer than 5 sentences provided', () => {
    const text = 'Only one meaningful sentence available for this role.';
    expect(coerceToFivePoints(text)).toHaveLength(5);
  });

  it('handles empty string by returning 5 defaults', () => {
    expect(coerceToFivePoints('')).toHaveLength(5);
  });

  it('handles null/undefined by returning 5 defaults', () => {
    expect(coerceToFivePoints(null)).toHaveLength(5);
    expect(coerceToFivePoints(undefined)).toHaveLength(5);
  });

  it('returns exactly 5 even for very long input with many sentences', () => {
    const text = Array(30)
      .fill('This is a key requirement for the position with specific experience needed.')
      .join(' ');
    expect(coerceToFivePoints(text)).toHaveLength(5);
  });

  it('all returned points are non-empty strings', () => {
    const text = 'Looking for a backend engineer with Node.js expertise and cloud experience.';
    const points = coerceToFivePoints(text);
    expect(allNonEmptyStrings(points)).toBe(true);
  });

  it('strips leading bullet characters from points', () => {
    const text = '• Must have 5 years experience. - Familiarity with Agile methods required.';
    const points = coerceToFivePoints(text);
    points.forEach((p) => {
      expect(p).not.toMatch(/^[•\-*]/);
    });
  });
});

// ── localSummarize ────────────────────────────────────────────────────────────
describe('localSummarize', () => {
  it('returns exactly 5 points for a typical job description', () => {
    const jd =
      'We are looking for a senior software engineer with 5+ years of experience. ' +
      'The candidate must be proficient in JavaScript and TypeScript. ' +
      'You will be responsible for designing scalable microservices architecture. ' +
      'A strong background in cloud platforms such as AWS or GCP is required. ' +
      'We offer a competitive salary, equity, and a fully remote work environment. ' +
      'Strong communication skills and ability to work in a team are essential.';
    expect(localSummarize(jd)).toHaveLength(5);
  });

  it('returns exactly 5 points for short text (single sentence)', () => {
    expect(localSummarize('We need a developer.')).toHaveLength(5);
  });

  it('returns exactly 5 points for long text (50+ sentences)', () => {
    const jd = Array(50)
      .fill(
        'This position requires experience in the relevant technology stack. ' +
        'The successful candidate will collaborate with cross-functional teams.'
      )
      .join(' ');
    expect(localSummarize(jd)).toHaveLength(5);
  });

  it('returns exactly 5 defaults for empty string', () => {
    const result = localSummarize('');
    expect(result).toHaveLength(5);
    expect(allNonEmptyStrings(result)).toBe(true);
  });

  it('returns exactly 5 defaults for null', () => {
    const result = localSummarize(null);
    expect(result).toHaveLength(5);
  });

  it('all points are non-empty strings', () => {
    const jd =
      'Seeking a frontend developer with React skills. ' +
      'Must have experience with TypeScript and CSS-in-JS solutions. ' +
      'The role requires strong attention to detail and design sensibility.';
    const points = localSummarize(jd);
    expect(allNonEmptyStrings(points)).toBe(true);
  });

  it('each point ends with punctuation', () => {
    const jd =
      'Looking for a DevOps engineer with CI/CD pipeline experience. ' +
      'Requires expertise in Kubernetes and Docker containerization. ' +
      'Strong scripting skills in Bash or Python are essential. ' +
      'Experience with monitoring tools like Prometheus is a plus. ' +
      'Competitive salary and remote work options are available.';
    const points = localSummarize(jd);
    points.forEach((p) => {
      expect(p).toMatch(/[.!?]$/);
    });
  });

  it('handles text with only very short fragments', () => {
    const result = localSummarize('Hi. OK. Yes. No.');
    expect(result).toHaveLength(5);
  });
});

// ── API error fallback simulation ─────────────────────────────────────────────
describe('API error fallback behaviour', () => {
  it('localSummarize is a safe fallback for any non-empty text', () => {
    const inputs = [
      'A normal job description with several requirements.',
      'x'.repeat(20000),           // max-length edge case
      '   ',                        // whitespace only → defaults
      'No punctuation anywhere but this text is still readable content for extraction',
    ];
    for (const input of inputs) {
      const result = localSummarize(input);
      expect(result).toHaveLength(5);
      expect(allNonEmptyStrings(result)).toBe(true);
    }
  });

  it('coerceToFivePoints handles a one-word API response gracefully', () => {
    expect(coerceToFivePoints('Error')).toHaveLength(5);
  });
});
