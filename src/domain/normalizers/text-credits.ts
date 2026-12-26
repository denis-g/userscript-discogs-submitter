import type { ArtistCredit } from '@/types';
import { joinerPattern, oxfordPattern, TEXT_CREDIT_PATTERN, TEXT_CREDIT_ROLES, TEXT_CREDIT_SEPARATOR_PATTERN, TEXT_ROLE_PATTERN, TRACK_CREDIT_PATTERN } from '@/config';
import { extractExtraArtists, isValidCreditPhrase, parseArtists, removeAliases } from './artists';

/** An address, and a domain of any zone after a dash or in brackets: `Artist - artist.studio`. */
const ADDRESS_PATTERN = /(?:https?:\/\/|www\.)\S+|(?<![\w@.])[\w-]+(?:\.[\w-]+)*\.(?:com|net|org|info)\b(?:\/\S*)?|(?<=\s[-–—|]\s|\()[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?=[).\s]*$)/g;
/** What follows a name: the studio, the client, a helper or a social account. "At" with a capital belongs to a name. */
const AFTER_NAME_PATTERN = /(?<=[^\s,&/])\s+(?:@|(?:at|for|with\s+the\s+help\s+of)\s+\S|of\s+(?:\S+\s+)*(?:audio|studios?|mastering|recordings?|sound)\b).*$/i;
/** The same words with a capital, which {@link AFTER_NAME_PATTERN} must not cut. */
const NAME_PART_PATTERN = /^\s+(?:At|For)\s/;
/** A bracket that is never closed: `Artist (December, 25`, or the rest of a cut `Artist (remastered at Studio)`. */
const OPEN_BRACKET_PATTERN = /\s*[([][^()[\]]*$/;
/** Words that stay in lower case inside a name. */
const NAME_PARTICLES = new Set(['a', 'an', 'the', 'of', 'and', 'n', 'in', 'on', 'to', 'de', 'del', 'der', 'den', 'des', 'di', 'da', 'do', 'du', 'el', 'la', 'le', 'les', 'van', 'von', 'y', 'dj', 'mc']);
/** A word in lower case; one with a digit, a dot or a sign inside is a nickname. */
const ORDINARY_WORD_PATTERN = /^["'(]?\p{Ll}[\p{L}'’-]*[.!?")]*$/u;
/** Prose that starts like a name: "the respective artists", "artists where credited". */
const PROSE_START_PATTERN = /^(?:(?:the|its|their|our|all|various|respective)\s+\p{Ll}|artists\s+\p{Ll}|\p{Ll}+\s+artists\b)/u;
/** An exception with a credit of its own: `Artist One except Track Title by Artist Two`. */
const EXCEPTION_PATTERN = /\s+except\s.*?\sby\s+/gi;
/** A remark in brackets after a name: "(public domain)", "(g, b, v)"; "(UK)" belongs to the name. */
const NAME_REMARK_PATTERN = /\s*\(\p{Ll}[^()]*\)/gu;
/** The tape machine of a mix: `Mixed by Artist to Studer A80`. */
const MIX_TARGET_PATTERN = /\s+to\s.*$/;
/** The end of a sentence, but not the dot of an initial or a title: "A. Name", "Dr. Name". */
const SENTENCE_END_PATTERN = /(?<!(?:^|[\s.])(?:\p{L}|mr|mrs|dr|st|jr|sr|prof|feat|ft|vs))\.(?:\s.*)?$/iu;
/** The most words of a line that holds a credit and nothing else. */
const MAX_CREDIT_LINE_WORDS = 8;

/**
 * Tells whether the letter case of the names in a line can be any: the line is a credit, not a sentence.
 *
 * @param line - The line of the text.
 * @param isDescription - Whether the line is from the description, where a sentence may have no capitals.
 * @returns True for a short line without a full stop, and for credits written without capitals.
 */
function isCreditLine(line: string, isDescription: boolean): boolean {
  const isShort = line.split(/\s+/).length <= MAX_CREDIT_LINE_WORDS && !/[^.]\.$/.test(line);

  return isShort || (!isDescription && !/\p{Lu}/u.test(line));
}

/**
 * Keeps the names of a sentence up to its first ordinary word: `Artist Name somewhere in the north`.
 *
 * @param names - The names as the text has them.
 * @returns The names in front of the prose, none for "German lyrics" or "band photos, Artist Name".
 */
function cutProse(names: string[]): string[] {
  const result: string[] = [];

  for (const name of names) {
    const words = name.split(/\s+/);
    const proseStart = /^\P{L}*(?:dj|mc)\s+\S+$/iu.test(name) ? -1 : words.findIndex(word => ORDINARY_WORD_PATTERN.test(word) && !NAME_PARTICLES.has(word));

    if (proseStart === -1) {
      result.push(name);
      continue;
    }

    const nameWords = words.slice(0, proseStart);

    // One word in front is an adjective as often as a name: "German lyrics"
    if (nameWords.filter(word => !NAME_PARTICLES.has(word)).length > 1) {
      result.push(nameWords.join(' '));
    }

    break;
  }

  return result;
}

/**
 * Leaves only the names of a captured credit: no studio, address or prose.
 *
 * @param text - The text after the role, in its original letter case.
 * @param isCredit - Whether the line is a credit and not a sentence.
 * @returns The names joined by commas, or an empty string when there are none.
 */
function cleanCreditNames(text: string, isCredit: boolean): string {
  const parts = text
    .replace(ADDRESS_PATTERN, '')
    .replace(/[([]\s*[)\]]/g, '')
    .replace(EXCEPTION_PATTERN, ', ')
    .replace(AFTER_NAME_PATTERN, ending => (NAME_PART_PATTERN.test(ending) ? ending : ''))
    .replace(OPEN_BRACKET_PATTERN, '')
    .replace(oxfordPattern, ' $1 ')
    .split(joinerPattern);
  const names = removeAliases(parts)
    // The odd parts are the joiners
    .filter((_part, index) => index % 2 === 0)
    .map(name => name.replace(/^[\s:–—-]+|[\s:,;|–—-]+$/g, ''))
    .filter(name => name && !PROSE_START_PATTERN.test(name));

  return (isCredit ? names : cutProse(names)).join(', ');
}

/**
 * Adds the names to the credits, each role of a name once.
 *
 * @param names - The cleaned names, joined by commas.
 * @param role - The Discogs role.
 * @param extraArtists - Mutated array where the credits are stored.
 */
function addCredits(names: string, role: string, extraArtists: ArtistCredit[]): void {
  if (!isValidCreditPhrase(names)) {
    return;
  }

  parseArtists(names).forEach(({ name }) => {
    if (!extraArtists.some(existing => existing.name === name && existing.role === role)) {
      extraArtists.push({ name, role });
    }
  });
}

/**
 * Collects the credits a title never holds: the engineers, the photographer, the authors of the music and the lyrics.
 *
 * @param line - The line, or one credit of it, in its original letter case.
 * @param extraArtists - Mutated array where the credits are stored.
 * @param isCredit - Whether the line is a credit and not a sentence.
 */
function extractStudioCredits(line: string, extraArtists: ArtistCredit[], isCredit: boolean): void {
  for (const [, roles, text] of line.matchAll(TEXT_CREDIT_PATTERN)) {
    const names = cleanCreditNames(text.replace(NAME_REMARK_PATTERN, '').replace(SENTENCE_END_PATTERN, '').replace(MIX_TARGET_PATTERN, ''), isCredit);

    // "Music: 2026" is a date
    if (/\b\d{4}\b/.test(names)) {
      continue;
    }

    const keywords = roles.match(TEXT_ROLE_PATTERN) ?? [];

    Object.entries(TEXT_CREDIT_ROLES)
      .filter(([, pattern]) => keywords.some(keyword => pattern.test(keyword)))
      .forEach(([role]) => addCredits(names, role, extraArtists));
  }
}

/**
 * Collects the credits of one line of a description or of the credits of a release. A title holds
 * little but names, a text also has studios, addresses and prose around them.
 *
 * @param line - The line in its original letter case, which tells a name from prose.
 * @param extraArtists - Mutated array where found credits are stored.
 * @param isDescription - Whether the line is from the description and not from the credits.
 *
 * @example
 * ```typescript
 * const credits = [];
 * extractTextCredits('Mastered by Artist Name at Studio Name', credits);
 * // credits: [{ name: 'Artist Name', role: 'Mastered By' }]
 * ```
 */
export function extractTextCredits(line: string, extraArtists: ArtistCredit[], isDescription = false): void {
  const text = line.trim();
  const isCredit = isCreditLine(text, isDescription);
  const lineStart = text.match(TRACK_CREDIT_PATTERN)?.[1];
  // The author of one track is not credited on the whole release
  const isTrackCredit = Boolean(lineStart && !/^credits$/i.test(lineStart) && lineStart.search(TEXT_ROLE_PATTERN) === -1);

  for (const credit of text.split(TEXT_CREDIT_SEPARATOR_PATTERN)) {
    extractExtraArtists(credit, extraArtists, [], names => cleanCreditNames(names, isCredit));

    if (!isTrackCredit) {
      extractStudioCredits(credit, extraArtists, isCredit);
    }
  }
}
