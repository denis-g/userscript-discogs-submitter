import { buildJoinerPattern, buildOxfordPattern } from '@/utils/regex';

/**
 * List of recognized artist joiners used to split artist strings.
 * Includes punctuation, conjunctions, and collaboration markers.
 */
export const ARTIST_JOINERS = [
  ',',
  '/',
  '|',
  'And',
  '&',
  '+',
  'X',
  '×',
  'With',
  'w/',
  'Vs',
  'Vs.',
  'Versus',
  'Present',
  'Presents',
  'Pres',
  'Pres.',
  'Aka',
  'A.k.a.',
  'Meets',
];

/** Matches a joiner after an artist who presents the next one. */
export const PRESENTER_JOINER_PATTERN = /^pres(?:ents?|\.)?$/i;

/** Matches a joiner in front of another name of the same artist. */
export const ALIAS_JOINER_PATTERN = /^a(?:ka|\.k\.a\.)$/i;

/** Matches another name of an artist in brackets: `Artist One (aka Artist Two)`. */
export const BRACKETED_ALIAS_PATTERN = /\s*[([]\s*(?:aka|a\.k\.a\.?)\s[^()[\]]+[)\]]/gi;

/** Matches a joiner between two artists. */
export const joinerPattern = buildJoinerPattern(ARTIST_JOINERS);

/** Matches a joiner with an Oxford comma in front: ", &". */
export const oxfordPattern = buildOxfordPattern(ARTIST_JOINERS);
