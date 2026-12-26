import { buildCreditRegexes } from '@/utils/regex';

/** The name Discogs uses for a release by many artists. */
export const VARIOUS_ARTIST_NAME = 'Various';

/** The number of different track artists that makes a release without a main artist a "Various" one. */
export const MIN_VARIOUS_ARTISTS = 4;

/**
 * Patterns of a "Various Artists" name in different languages and abbreviations.
 * A match is replaced with `VARIOUS_ARTIST_NAME`.
 */
export const VARIOUS_ARTISTS = buildCreditRegexes(
  [
    'VA',
    'V.A',
    'V.A.',
    'V. A',
    'V. A.',
    'V A',
    'V\\/A',
    'Various',
    'Various Artists',
    'Varios',
    'Varios Artistas',
    'Různí',
    'Různí interpreti',
  ],
  ['^{{p}}$'],
);
