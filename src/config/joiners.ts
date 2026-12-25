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
  'X',
  '×',
  'With',
  'w/',
  'Vs',
  'Vs.',
  'Versus',
  'Present',
  'Pres.',
  'Aka',
  'Meets',
];

/** Matches a joiner between two artists. */
export const joinerPattern = buildJoinerPattern(ARTIST_JOINERS);

/** Matches a joiner with an Oxford comma in front: ", &". */
export const oxfordPattern = buildOxfordPattern(ARTIST_JOINERS);
