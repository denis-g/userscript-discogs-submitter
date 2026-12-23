import type { ArtistCredit } from '@/types';
import { REMOVE_FROM_TITLE } from '@/config';
import { capitalizeString, cleanString, extractBpm } from '@/utils/string';
import { extractExtraArtists, normalizeArtists } from './artists';

/** `(feat Artist - Extended Mix)`: a credit and a version that share one pair of brackets. */
const FEAT_WITH_VERSION_PATTERN = /([([]\s*(?:(?:featuring|feat|ft)\b|f\/)[^()[\]]*[^()[\]\s])\s+[-–—]\s+((?=\S)[^()[\]]*\b(?:mix|remix|rmx|edit|version|rework|dub)\s*[)\]])/gi;

/**
 * Gives the version its own brackets, so it is not read as a part of the artist name.
 *
 * @param title - The title to split.
 * @returns The title with `(feat Artist) (Extended Mix)`.
 */
function separateVersionFromFeat(title: string): string {
  return title.replace(FEAT_WITH_VERSION_PATTERN, '$1) ($2');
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

  let title = capitalizeString(separateVersionFromFeat(rawTitle));

  REMOVE_FROM_TITLE.forEach((pattern) => {
    title = title.replace(pattern, '').trim();
  });

  if (extraArtists) {
    title = extractExtraArtists(title, extraArtists, ['Remix']);
  }

  // Add space before brackets
  title = title.replace(/(\S)([[(])/g, '$1 $2');

  return cleanString(title) || '';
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
 * // title: "Album Title (Artist Two Remix)"
 * // credits: [{name: "Artist One", role: "Featuring"}]
 * ```
 */
export function normalizeAlbumTitle(rawTitle: string | null | undefined, extraArtists: ArtistCredit[]): string {
  const titleCredits: ArtistCredit[] = [];
  const title = normalizeTitle(rawTitle, titleCredits);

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
}

/**
 * Attempts to split a single string (often a track title) into separate artist and title components.
 *
 * @param rawTitle - The composite string containing artist and title (e.g. "Artist - Title").
 * @param defaultArtists - Fallback artist list if splitting fails.
 * @param extraArtists - Array to accumulate parsed credits.
 * @returns An object containing the extracted `artists`, track `title`, and parsed `bpm`.
 *
 * @example
 * ```typescript
 * const split = splitArtistTitle('Artist Name - Track Title', [], []);
 * ```
 */
export function splitArtistTitle(rawTitle: string | null | undefined, defaultArtists: ArtistCredit[], extraArtists: ArtistCredit[]): SplitArtistTitleResult {
  let cleanTitleForSplit = separateVersionFromFeat(rawTitle || '');

  REMOVE_FROM_TITLE.forEach((pattern) => {
    cleanTitleForSplit = cleanTitleForSplit.replace(pattern, '').trim();
  });

  // "Artist - Feat Artist - Title", "Title - Feat Artist": this hyphen belongs to the credit
  cleanTitleForSplit = cleanTitleForSplit.replace(/\s+[-–—]\s*(?=(?:(?:featuring|feat|ft)\b|f\/)\.?\s*[^\s.-])/i, ' ');

  // Try to split by em dash, en dash, or hyphen
  const splitMatch = cleanTitleForSplit.match(/^(\S(?:.*?\S)?)\s+[-–—]\s*(\S.*)$/) || cleanTitleForSplit.match(/^(\S(?:.*?\S)?)[-–—]\s+(\S.*)$/);

  if (splitMatch) {
    const artistPart = splitMatch[1].trim();
    const titlePart = splitMatch[2].trim();
    const technicalParts = /^(?:intro|outro|skit|reprise|interlude)$/i;

    // Heuristic: Intro/Outro/etc are usually not artists or titles in this context (splitting hyphen)
    if (!technicalParts.test(artistPart) && !technicalParts.test(titlePart)) {
      return {
        artists: normalizeArtists(artistPart, extraArtists),
        title: normalizeTitle(titlePart, extraArtists),
        bpm: extractBpm(rawTitle),
      };
    }
  }

  return {
    artists: defaultArtists,
    title: normalizeTitle(rawTitle || '', extraArtists),
    bpm: extractBpm(rawTitle),
  };
}
