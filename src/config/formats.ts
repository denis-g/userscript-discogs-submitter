/**
 * Keywords for pre-selecting edition and format info from release titles.
 * These are mapped to standardized Discogs format descriptions.
 * If the keyword list is empty, the format will be available in the UI but not automatically extracted.
 * A pattern stands for keywords that name a format only in some places of a title.
 */
export const TITLE_FORMAT: Record<string, string[] | RegExp> = {
  'Album': [
    'remix album',
    'rmx album',
  ],
  'Mini-Album': [],
  'EP': [
    'EP',
    'E.P',
    'E-P',
    'Extended Play',
  ],
  'Maxi-Single': [
    'maxi single',
    'maxi-single',
  ],
  // "Title - Single", "Title (Single)", "Title Single", but not "Every Single Day" or "Single Version"
  'Single': /(?:[([,]|\s[-–—])\s*single\s*(?:[()[\],]|$)|(?<!\bmaxi)\s+single\s*(?:[)\]]|$)/i,
  // "Compiled by", "Compiled & Mixed by"
  'Compilation': /\bcompilation\b|\bcompiled(?:\s*(?:[,&+]|and\b)\s*mix(?:ed)?)?\s+by\b/i,
  'Deluxe Edition': [
    'deluxe edition',
    'deluxe version',
    'deluxe',
    'dlx',
  ],
  'Limited Edition': [
    'limited edition',
    'limited version',
    'ltd. edition',
    'ltd. version',
    'ltd edition',
    'ltd version',
  ],
  // "DJ Mix", "Mixed by", "Mixed & Compiled by", but not "Re-mixed by"
  'Mixed': /\bdj[\s-]mix(?:ed)?\b|(?<!\bre-)\bmix(?:ed)?(?:\s*(?:[,&+]|and\b)\s*(?:compiled|selected|curated))?\s+by\b/i,
  'Mixtape': [
    'mixtape',
    'mix tape',
    'mix-tape',
  ],
  'Reissue': [
    'reissue',
    're-issue',
  ],
  'Remastered': [
    'remaster',
    'remastered',
  ],
  'Sampler': [
    'sampler',
  ],
  'Unofficial Release': [
    'unofficial',
    'non official',
    'unofficial release',
  ],
};

/**
 * Derived list of all recognized release types used for UI selection dropdowns.
 */
export const RELEASE_TYPES = Object.keys(TITLE_FORMAT);

/** The file format of a release until the user picks another one. */
export const DEFAULT_FILE_FORMAT = 'WAV';
