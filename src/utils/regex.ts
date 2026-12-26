/** A run of whitespace in a phrase. */
const SPACE_PATTERN = /\s+/g;
/** A phrase that ends in a word character. */
const WORD_END_PATTERN = /\w$/;
/** The place of the phrase in a template. */
const PLACEHOLDER_PATTERN = /\{\{p\}\}/g;
/** The placeholder together with the word boundary after it. */
const PLACEHOLDER_BOUNDARY_PATTERN = /\{\{p\}\}\\b/g;
/** Characters with a special meaning in a regular expression. */
const SPECIAL_CHARACTERS_PATTERN = /[.*+?^${}()|[\]\\]/g;

/**
 * Dynamically generates regex objects for artist credits or string cleaning.
 * Replaces the `{{p}}` placeholder in templates with the provided phrases.
 *
 * @param phrases - List of keywords to search for (e.g. `['remix', 'rmx']`).
 * @param templates - List of regex patterns containing the `{{p}}` placeholder.
 * @returns An array of compiled RegExp objects representing the parsed templates.
 *
 * @example
 * ```typescript
 * const templates = ['\\b{{p}}\\b'];
 * const regexes = buildCreditRegexes(['feat'], templates);
 * ```
 */
export function buildCreditRegexes(phrases: string[], templates: string[]): RegExp[] {
  return phrases.flatMap((phrase) => {
    // A space in a phrase stands for any whitespace
    const creditPhrase = phrase.replace(SPACE_PATTERN, '\\s+');

    return templates.map((template) => {
      let finalTemplate = template;

      // `\b` does not match after a phrase that ends in a non-word character, e.g. "f/"
      if (!WORD_END_PATTERN.test(phrase)) {
        finalTemplate = finalTemplate.replace(PLACEHOLDER_BOUNDARY_PATTERN, '{{p}}');
      }

      return new RegExp(finalTemplate.replace(PLACEHOLDER_PATTERN, creditPhrase), 'gi');
    });
  });
}

/**
 * Escapes special characters in a string for safe use in a RegExp.
 *
 * @param text - The raw string to escape.
 * @returns The escaped string safe for RegExp construction.
 *
 * @example
 * ```typescript
 * console.log(escapeRegExp('feat. artist (remix)')); // 'feat\\. artist \\(remix\\)'
 * ```
 */
export function escapeRegExp(text: string): string {
  return text.replace(SPECIAL_CHARACTERS_PATTERN, '\\$&');
}

/**
 * Builds a combined regex pattern for splitting artist lists based on provided joiner strings.
 *
 * @param joiners - List of string joiners (e.g. `['&', 'vs']`).
 * @returns A case-insensitive regex for splitting artists.
 *
 * @example
 * ```typescript
 * const regex = buildJoinerPattern(['&', 'vs']);
 * const parts = 'Artist One & Artist Two'.split(regex);
 * ```
 */
export function buildJoinerPattern(joiners: string[]): RegExp {
  const escapedJoiners = joiners.map(joiner => escapeRegExp(joiner));
  const strongJoiners = escapedJoiners.filter(joiner => joiner.toLowerCase() !== 'x');
  const xJoiner = escapedJoiners.find(joiner => joiner.toLowerCase() === 'x');
  const strongPattern = `(?:\\s+(?:${strongJoiners.join('|')})(?=\\s+)|\\s*,\\s*)`;

  if (xJoiner) {
    // Only match "x" as a joiner if it's surrounded by spaces and NOT followed by another joiner
    const xPattern = `\\s+${xJoiner}(?=\\s+(?!(?:${strongJoiners.join('|')})\\s|,))`;

    return new RegExp(`((?:${strongPattern})+|${xPattern})`, 'i');
  }

  return new RegExp(`((?:${strongPattern})+)`, 'i');
}

/**
 * Builds an Oxford comma detection pattern for a list of joiners.
 *
 * @param joiners - List of string joiners with at least one besides the comma (e.g. `['&', 'and']`).
 * @returns A RegExp targeting the Oxford comma format.
 *
 * @example
 * ```typescript
 * const regex = buildOxfordPattern(['&']);
 * const result = 'Artist One, Artist Two, & Artist Three'
 *   .replace(regex, ' $1 '); // 'Artist One, Artist Two & Artist Three'
 * ```
 */
export function buildOxfordPattern(joiners: string[]): RegExp {
  const nonCommaJoiners = joiners
    .filter(joiner => joiner !== ',')
    .map(joiner => escapeRegExp(joiner));

  return new RegExp(`,\\s*(${nonCommaJoiners.join('|')})(?:\\s+|$)`, 'gi');
}
