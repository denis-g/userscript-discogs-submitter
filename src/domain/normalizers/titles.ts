import type { ArtistCredit } from '@/types';
import { BONUS_TRACK_PATTERNS, DJ_MIX_TITLE_PATTERN, REMOVE_FROM_TITLE, SHORT_FEAT_PATTERN } from '@/config';
import { capitalizeString, cleanString, extractBpm } from '@/utils/string';
import { extractExtraArtists, normalizeArtists } from './artists';

/** `(feat Artist - Extended Mix)`: a credit and a version that share one pair of brackets. */
const FEAT_WITH_VERSION_PATTERN = /([([]\s*(?:(?:featuring|feat|ft)\b|f\/)[^()[\]]*[^()[\]\s])\s+[-–—]\s+((?=\S)[^()[\]]*\b(?:mix|remix|rmx|edit|version|rework|dub)\s*[)\]])/gi;
/** A part of a release that is neither an artist nor a title of its own. */
const TECHNICAL_PART_PATTERN = /^(?:intro|outro|skit|reprise|interlude)$/i;
/** "Vol. 1", "Part II": in front of the dash it numbers the track and names no artist. */
const NUMBERED_PART_PATTERN = /^(?:volume|vol|part|pt|chapter|act|episode)(?:\.?\s*\d+|(?:\.\s*|\s+)[ivx]+)$/i;

/**
 * Spells out a short "f." and gives the version its own brackets, so it is not read as a part of the artist name.
 *
 * @param title - The title to split, in its original letter case.
 * @returns The title with `(feat Artist) (Extended Mix)`.
 */
function separateVersionFromFeat(title: string): string {
  return title.replace(SHORT_FEAT_PATTERN, 'feat. ').replace(FEAT_WITH_VERSION_PATTERN, '$1) ($2');
}

/**
 * Removes the terms that do not belong in a title: BPM, bit depth, "Original Mix".
 *
 * @param title - The title to clean.
 * @returns The title without them.
 */
function removeTitleTerms(title: string): string {
  return REMOVE_FROM_TITLE
    .reduce((text, pattern) => text.replace(pattern, '').trim(), title)
    // The space in front of a term cut out of a bracket, "(Acoustic [Explicit])", or of a comma
    .replace(/\s+(?=[)\],])/g, '');
}

/**
 * Tells whether the title marks a bonus track. The cleaning cuts the mark off, so it is read from the original title.
 *
 * @param rawTitle - The original title of the track.
 * @returns True if the cleaning removes the mark of a bonus track from the title.
 *
 * @example
 * ```typescript
 * isBonusTrack('Track Title (Bonus Track)'); // true
 * isBonusTrack('Bonus Beats'); // false
 * ```
 */
export function isBonusTrack(rawTitle: string | null | undefined): boolean {
  let title = rawTitle ?? '';

  // In the order of the cleaning: the mark may stand in front of another term, "- Bonus Track - Explicit"
  return REMOVE_FROM_TITLE.some((pattern) => {
    const cleanedTitle = title.replace(pattern, '').trim();
    const isMark = BONUS_TRACK_PATTERNS.includes(pattern) && cleanedTitle !== title.trim();

    title = cleanedTitle;

    return isMark;
  });
}

/**
 * Cleans titles (tracks or albums), standardizes casing, and extracts side-effect artist credits.
 *
 * @param rawTitle - The original title string.
 * @param extraArtists - Array to collect associated credits (e.g. remixers).
 * @returns Cleaned and formatted title.
 *
 * @example
 * ```typescript
 * const title = normalizeTitle('Track Title (Remix by Artist Name)', []);
 * ```
 */
export function normalizeTitle(rawTitle: string | null | undefined, extraArtists: ArtistCredit[] | null = null): string {
  if (!rawTitle) {
    return '';
  }

  // A bracket always has a space in front of it, or its first word is not capitalized. An optional
  // ending belongs to its word: "Artist(s)"
  const spacedTitle = separateVersionFromFeat(rawTitle).replace(/([^\s([])([[(])(?!(?:[a-z]|e[drs])\))/g, '$1 $2');
  let title = removeTitleTerms(capitalizeString(spacedTitle));

  if (extraArtists) {
    title = extractExtraArtists(title, extraArtists, ['Remix']);
  }

  return cleanString(title) || '';
}

/**
 * Names the DJ of a mix in the title of a release, where "Mixed by" means neither a remixer nor an engineer.
 *
 * @param title - The original title of the release.
 * @returns The title with `(Compiled by Artist) (DJ Mix by Artist)` for `(Compiled & Mixed by Artist)`.
 */
function separateDjMix(title: string): string {
  return title.replace(DJ_MIX_TITLE_PATTERN, (_credit, opening: string, roleBefore: string | undefined, roleAfter: string | undefined, names: string, closing: string) => {
    const compilerRole = roleBefore || roleAfter;
    const compiler = compilerRole ? `${opening}${compilerRole} by ${names}${closing} ` : '';

    return `${compiler}${opening}DJ Mix by ${names}${closing}`;
  });
}

/**
 * Cleans the title of a release and collects its credits, except the remixer: a remix is credited
 * on its track, and a release named after it does not repeat the credit.
 *
 * @param rawTitle - The original title of the release.
 * @param extraArtists - Array to collect the credits of the release.
 * @returns Cleaned and formatted title.
 *
 * @example
 * ```typescript
 * const credits = [];
 * const title = normalizeAlbumTitle('Album Title (feat. Artist One) (Artist Two Remix)', credits);
 * // title: 'Album Title (Artist Two Remix)'
 * // credits: [{ name: 'Artist One', role: 'Featuring' }]
 * ```
 */
export function normalizeAlbumTitle(rawTitle: string | null | undefined, extraArtists: ArtistCredit[]): string {
  const titleCredits: ArtistCredit[] = [];
  const title = normalizeTitle(separateDjMix(rawTitle ?? ''), titleCredits);
  // The text of the release says "Mixed by" about the same DJ
  const djs = new Set(titleCredits.filter(({ role }) => role === 'DJ Mix').map(({ name }) => name));
  const otherCredits = extraArtists.filter(({ name, role }) => role !== 'Mixed By' || !djs.has(name));

  extraArtists.splice(0, extraArtists.length, ...otherCredits);
  extraArtists.push(...titleCredits.filter(({ name, role }) => role !== 'Remix'
    && !extraArtists.some(existing => existing.name === name && existing.role === role)));

  return title;
}

/**
 * Result of splitting a composite title into its artist and title components.
 */
export interface SplitArtistTitleResult {
  /** The artists extracted from the artist portion (or the supplied fallback). */
  artists: ArtistCredit[];
  /** The normalized track title. */
  title: string;
  /** The BPM parsed from the raw title, if present. */
  bpm: number | undefined;
  /** Whether the raw title marks a bonus track. */
  isBonus: boolean;
}

/**
 * Splits a single string (often a track title) into separate artist and title components.
 *
 * @param rawTitle - The composite string containing artist and title (e.g. "Artist - Title").
 * @param defaultArtists - Fallback artist list if splitting fails.
 * @param extraArtists - Array to accumulate parsed credits.
 * @returns An object containing the extracted `artists`, track `title`, parsed `bpm` and the `isBonus` mark.
 *
 * @example
 * ```typescript
 * const split = splitArtistTitle('Artist Name - Track Title', [], []);
 * ```
 */
export function splitArtistTitle(rawTitle: string | null | undefined, defaultArtists: ArtistCredit[], extraArtists: ArtistCredit[]): SplitArtistTitleResult {
  // "Artist - Feat Artist - Title", "Title - Feat Artist": this hyphen belongs to the credit
  const cleanTitleForSplit = removeTitleTerms(separateVersionFromFeat(rawTitle || '')).replace(/\s+[-–—]\s*(?=(?:(?:featuring|feat|ft)\b|f\/)\.?\s*[^\s.-])/i, ' ');
  // One side of the dash may lack its space, but not both: "Artist-Name" is one word
  const splitMatch = cleanTitleForSplit.match(/^(\S(?:.*?\S)?)\s+[-–—]\s*(\S.*)$/) || cleanTitleForSplit.match(/^(\S(?:.*?\S)?)[-–—]\s+(\S.*)$/);

  if (splitMatch) {
    const artistPart = splitMatch[1].trim();
    const titlePart = splitMatch[2].trim();
    const isTitleOnly = NUMBERED_PART_PATTERN.test(artistPart)
      || TECHNICAL_PART_PATTERN.test(artistPart)
      || TECHNICAL_PART_PATTERN.test(titlePart);

    if (!isTitleOnly) {
      return {
        artists: normalizeArtists(artistPart, extraArtists),
        title: normalizeTitle(titlePart, extraArtists),
        bpm: extractBpm(rawTitle),
        isBonus: isBonusTrack(rawTitle),
      };
    }
  }

  return {
    artists: defaultArtists,
    title: normalizeTitle(rawTitle || '', extraArtists),
    bpm: extractBpm(rawTitle),
    isBonus: isBonusTrack(rawTitle),
  };
}
