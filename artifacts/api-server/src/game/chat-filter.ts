/**
 * Chat filter — censors slurs and hate speech.
 *
 * Words are matched case-insensitively and with common leet-speak variants
 * (e.g. replacing 'i' with '1', 'a' with '@', 'e' with '3', 'o' with '0').
 * Each banned term is replaced with asterisks of the same length.
 */

// ── Filtered word list ──────────────────────────────────────────────────────
// Every entry is the canonical (lowercase, non-leet) form.
export const FILTERED_WORDS: readonly string[] = [
  // Racial slurs
  'nigger',
  'nigga',
  'niggah',
  'niggas',
  'niggers',
  'chink',
  'gook',
  'spic',
  'spick',
  'kike',
  'wetback',
  'zipperhead',
  'coon',
  'jigaboo',
  'sambo',
  'porch monkey',
  'beaner',
  'raghead',
  'towelhead',
  'sandnigger',
  'cracker', // contextually used as a racial slur
  'honky',

  // Homophobic / transphobic slurs
  'faggot',
  'faggots',
  'fag',
  'dyke',
  'tranny',
  'shemale',
  'trannies',

  // Ableist slurs
  'retard',
  'retarded',
  'retards',
  'spaz',
  'spastic',

  // Religious / ethnic slurs
  'heeb',
  'hymie',
  'paki',
  'kraut',

  // General severe profanity
  'cunt',
  'cunts',
  'motherfucker',
  'motherfuckers',
];

// ── Leet-speak normalisation ─────────────────────────────────────────────────
function normaliseLeet(s: string): string {
  return s
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/8/g, 'b')
    .replace(/\+/g, 't');
}

// Build a single regex that catches each word including:
//  - case variants
//  - leet-speak variants (we normalise the input instead of the pattern)
//  - optional separator chars between letters (e.g. n-i-g-g-e-r, n.i.g.g.e.r)
//  - repeated letters (e.g. niiiigger)
function buildPattern(word: string): RegExp {
  const sepOpt = '[^a-z0-9]?';
  const pattern = word
    .split('')
    .map(ch => `${escapeRegex(ch)}+${sepOpt}`)
    .join('');
  // Strip trailing separator
  const trimmed = pattern.replace(/\[[\^a-z0-9\]]\?$/, '');
  return new RegExp(`(?<![a-z0-9])${trimmed}(?![a-z0-9])`, 'gi');
}

function escapeRegex(ch: string): string {
  return ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const patterns: Array<{ word: string; re: RegExp }> = FILTERED_WORDS.map(word => ({
  word,
  re: buildPattern(word),
}));

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Returns the text with all filtered words replaced by asterisks.
 * The replacement preserves the length of the matched substring.
 */
export function filterChat(text: string): string {
  // Work on a leet-normalised copy to detect evasion, but apply replacements
  // to the *original* positions by tracking offsets.
  const normalised = normaliseLeet(text.toLowerCase());

  // Collect all match ranges [start, end) from the normalised string
  const ranges: Array<[number, number]> = [];
  for (const { re } of patterns) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(normalised)) !== null) {
      ranges.push([m.index, m.index + m[0].length]);
    }
  }

  if (ranges.length === 0) return text;

  // Merge overlapping ranges
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const [s, e] of ranges) {
    if (merged.length > 0 && s <= merged[merged.length - 1][1]) {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
    } else {
      merged.push([s, e]);
    }
  }

  // Apply to original text
  let result = '';
  let cursor = 0;
  for (const [s, e] of merged) {
    result += text.slice(cursor, s);
    result += '*'.repeat(e - s);
    cursor = e;
  }
  result += text.slice(cursor);
  return result;
}

/**
 * Returns true if the text contains any filtered word.
 */
export function containsFilteredWord(text: string): boolean {
  const normalised = normaliseLeet(text.toLowerCase());
  return patterns.some(({ re }) => {
    re.lastIndex = 0;
    return re.test(normalised);
  });
}
