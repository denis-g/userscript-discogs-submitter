import { DISTRIBUTOR_LABEL_PATTERN, DISTRIBUTORS, NOT_ON_LABEL } from '@/config';
import { cleanString } from '@/utils/string';

/**
 * Checks whether the label given by the store is a distribution service, not a label.
 *
 * @param label - The raw label name from the store.
 * @returns True for a known distributor (case-insensitive).
 *
 * @example
 * ```typescript
 * console.log(isDistributor('distrokid')); // true
 * console.log(isDistributor('Label Name')); // false
 * ```
 */
export function isDistributor(label: string | null | undefined): boolean {
  const name = cleanString(label)?.toLowerCase() ?? '';

  return DISTRIBUTOR_LABEL_PATTERN.test(name) || DISTRIBUTORS.some(distributor => distributor.toLowerCase() === name);
}

/**
 * Normalizes the release label by applying heuristics for self-releases.
 * If the label name matches the primary artist's name (case-insensitive),
 * it transforms the label to the standard Discogs "Not On Label" format.
 *
 * @param label - The raw label name from the store.
 * @param primaryArtistName - The name of the primary artist for the release.
 * @returns The normalized label string.
 *
 * @example
 * ```typescript
 * console.log(normalizeLabel('ARTIST NAME', 'Artist Name')); // 'Not On Label (Artist Name Self-released)'
 * console.log(normalizeLabel('Label Name', 'Artist Name')); // 'Label Name'
 * ```
 */
export function normalizeLabel(label: string | null | undefined, primaryArtistName: string | null | undefined): string {
  const cleanLabel = cleanString(label) || '';
  const cleanArtist = cleanString(primaryArtistName) || '';

  if (!cleanLabel) {
    return NOT_ON_LABEL;
  }

  if (cleanArtist && cleanLabel.toLowerCase() === cleanArtist.toLowerCase()) {
    return `${NOT_ON_LABEL} (${cleanArtist} Self-released)`;
  }

  return cleanLabel;
}
