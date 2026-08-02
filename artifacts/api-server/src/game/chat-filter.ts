/**
 * Chat filter — censors slurs and hate speech.
 *
 * Design principles:
 *  - Leet-speak variants are baked directly into each regex (no separate
 *    normalisation step), so position tracking is exact.
 *  - Replacement uses `m => '*'.repeat(m.length)` — asterisk count always
 *    equals the number of matched characters in the original text.
 *  - Only a LEADING word-boundary is enforced (`(?<![a-zA-Z0-9])`).
 *    There is intentionally NO trailing boundary, so slurs embedded at the
 *    start of compound words (e.g. "cunthead") are still caught.
 */

// ── Filtered word list ──────────────────────────────────────────────────────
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
  'cracker',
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

// ── Leet-speak character map ──────────────────────────────────────────────────
// Maps a canonical letter to all characters that can represent it.
const LEET_MAP: Record<string, string> = {
  a: 'aA4@',
  b: 'bB8',
  e: 'eE3',
  g: 'gG9',
  i: 'iI1!',
  l: 'lL1|',
  o: 'oO0',
  s: 'sS5$',
  t: 'tT7+',
  z: 'zZ2',
};

function charClass(ch: string): string {
  const lower = ch.toLowerCase();
  if (lower === ' ') {
    // Space in multi-word phrases: allow one or more whitespace chars
    return '\\s+';
  }
  const variants = LEET_MAP[lower];
  if (variants) {
    // Escape for use inside [...] then wrap
    const safe = variants.replace(/[\]\\^-]/g, '\\$&');
    return `[${safe}]`;
  }
  // No leet variants — match upper and lower case
  return `[${ch.toLowerCase()}${ch.toUpperCase()}]`;
}

/**
 * Builds a regex for a single banned word/phrase.
 *
 * Features:
 *  - Case-insensitive matching (via explicit variants in charClass)
 *  - Leet-speak variants per character
 *  - Each letter may be repeated (n+ handles "niiiigger")
 *  - Optional single non-alphanumeric separator between letters
 *    (handles "n-i-g-g-e-r", "n.i.g.g.e.r")
 *  - Leading word boundary only: won't match "raccoon" (ra → no boundary before
 *    "coon") but WILL match "cunthead" (word-start before "cunt")
 */
function buildPattern(word: string): RegExp {
  const chars = word.split('');
  const pieces: string[] = [];

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === ' ') {
      // Multi-word phrase separator — include it as-is
      pieces.push('\\s+');
    } else {
      const cls = charClass(ch);
      // Allow repeated letters (e.g. niiiigger)
      pieces.push(`${cls}+`);
      // Allow optional non-alphanumeric separator between letters,
      // but NOT after the last character (to avoid consuming trailing chars
      // that should be counted separately)
      if (i < chars.length - 1 && chars[i + 1] !== ' ') {
        pieces.push('[^a-zA-Z0-9]?');
      }
    }
  }

  const inner = pieces.join('');
  // Leading boundary: must not be preceded by a letter or digit.
  // No trailing boundary: intentionally allows compound words.
  return new RegExp(`(?<![a-zA-Z0-9])${inner}`, 'g');
}

// Pre-compile all patterns at module load time.
const compiled: ReadonlyArray<RegExp> = FILTERED_WORDS.map(buildPattern);

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Returns the message with every filtered word replaced by asterisks.
 * The number of asterisks always equals the number of matched characters.
 */
export function filterChat(text: string): string {
  let result = text;
  for (const re of compiled) {
    re.lastIndex = 0;
    result = result.replace(re, m => '*'.repeat(m.length));
  }
  return result;
}

/**
 * Returns true if the text contains any filtered word.
 */
export function containsFilteredWord(text: string): boolean {
  return compiled.some(re => {
    re.lastIndex = 0;
    return re.test(text);
  });
}
