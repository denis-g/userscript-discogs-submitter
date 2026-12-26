import { buildCreditRegexes } from '@/utils/regex';

/** A BPM value, except the one that names a version: "175 BPM Mix". */
const BPM = '\\d{2,3}\\s*bpm\\b(?!\\s+(?:mix|remix|rmx|re-mix|edit|version|rework|dub)\\b)';
/** A term alone in its brackets or after the last dash of a title. */
const TERM_TEMPLATES = ['\\(\\s*{{p}}\\s*\\)', '\\[\\s*{{p}}\\s*\\]', '-\\s*{{p}}\\b$'];

/** The marks of a bonus track: "Track Title (Bonus Track)", "Bonus: Track Title". A part of `REMOVE_FROM_TITLE`. */
export const BONUS_TRACK_PATTERNS = [
  ...buildCreditRegexes(['digital bonus track', 'digital bonus', 'bonus track', 'bonus'], TERM_TEMPLATES),
  // In front of a dash "Bonus" alone may be the name of an artist
  /^\s*(?:digital\s+)?bonus(?:(?:\s+track)?\s*:|\s+track\s+[-–—])\s*(?=\S)/gi,
];

/**
 * Patterns of common terms, version info, or promotional text to remove from track/album titles.
 * Includes technical details like BPM, bit depth, and "Bonus Track" markers.
 */
export const REMOVE_FROM_TITLE = [
  ...buildCreditRegexes(['original mix', 'original', 'remaster', 'remastered', 'explicit'], TERM_TEMPLATES),
  ...BONUS_TRACK_PATTERNS,
  ...buildCreditRegexes(['24bit', '24 bit', '16bit', '16 bit'], TERM_TEMPLATES),
  // Some stores (e.g. Qobuz) append the "Explicit" content-warning badge as plain trailing
  // text with no separator, e.g. "Track Title! Explicit"
  ...buildCreditRegexes(['explicit'], ['\\s+{{p}}\\s*$']),
  // Alone in its brackets: "(128 bpm)"
  /[([]\s*\d{2,3}\s*bpm\s*(?:[)\]]|$)/gi,
  // First in the title or in its brackets, with the separator after it: "(128 bpm, Extended Mix)"
  new RegExp(`(?<=^\\s*|[([]\\s*)${BPM}\\s*(?:[-–—,/|]\\s*)?`, 'gi'),
  // Anywhere else, with the separator in front of it: "Track Title - 128 bpm"
  new RegExp(`\\s*(?:[-–—,/|]\\s*)?\\b${BPM}`, 'gi'),
];
