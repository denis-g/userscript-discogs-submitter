import { buildCreditRegexes } from '@/utils/regex';

/** Goes after a role keyword and rejects only "Mix Tape": it is a format, not a mix by "Tape". */
const NOT_TAPE = '(?<!(?<!re-)\\bmix(?=(?:\\s+|-)tape\\b))';
/** Words in front of "Remix" that name its kind, not the remixer: `(Club Remix)`, `(Artist 175 BPM Remix)`. */
const REMIX_KIND = '(?:vip|extended|instrumental|club|radio|single|dub|dnb|short|bonus|\\d{2,3}\\s*bpm)';
/** Keywords of a remix credit. */
const REMIX_KEYWORDS = ['remix', 'rmx', 'remixed', 'mix', 'mixed', 're-mix', 're-mixed', 'version', 'edit', 'edited', 're-edit', 're-edited', 'rework', 'reworked', 'rebuild', 'rebuilt'];
/** Template of a credit in brackets that starts with the role: `(Remix by Artist)`, `[Mastered: Artist]`. */
const createBracketedCredit = (afterRole = ''): string => `(?:\\(|\\[)\\s*{{p}}\\b${afterRole}${NOT_TAPE}\\s*(?:by)?\\s*[:\\s-]*([^()[\\]]+)(?:\\)|\\])`;
/** Role keywords that stores join into one credit: `(Written & Produced by Artist)`. */
const COMBINED_ROLE = '(?:compiled|selected|curated|performed|written|produced|master(?:ed|ing)?|artwork|cover|design(?:ed)?|layout|(?:re-?)?mix(?:ed)?|(?:re-)?edit(?:ed)?|reworked|rebuilt)';
/** A role keyword that is not the name of a version: "Mix" in `Club Mix, Produced by Artist` is no role. */
const NAMED_ROLE = `(?!(?:re-?)?(?:mix|edit)\\b)${COMBINED_ROLE}`;
/** What stands between the role keywords of one credit. */
const ROLE_SEPARATOR = '(?:\\s*[,/&]\\s*(?:(?:&|and)\\s+)?|\\s+and\\s+)';
/** Ends the role keywords of a credit. */
const ROLES_END = '(?:\\s+by\\b|\\s*:)';
/** Several role keywords and one "by" or colon: `Written, Produced & Mixed by`. Captures the roles. */
const COMBINED_ROLES = `(${COMBINED_ROLE}(?:${ROLE_SEPARATOR}${COMBINED_ROLE})+)${ROLES_END}`;
/** The roles that start a further credit, one or several of them. */
const NEXT_CREDIT = `${COMBINED_ROLE}(?:${ROLE_SEPARATOR}${COMBINED_ROLE})*${ROLES_END}`;
/** The number of a version: `2`, `2.0`, `2b`, `#2`, `II`, `A`, `One`, `No. 2`, `Part Two`. */
const VERSION_NUMBER = '(?:(?:no|nr|number|part|pt|vol|volume)\\b\\.?\\s*)?(?:#\\s*)?(?:v?\\d+(?:\\.\\d+)*(?:st|nd|rd|th|[a-z])?|[ivxl]+|[a-hjkm-uwyz]|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\\b';
/** One or several numbers after a role keyword: ` One`, `-2`, ` 1 & 2`, ` 1 of 2`, ` 1 / Mix 2`. */
const VERSION_NUMBERS = `(?:\\s+|\\s*-\\s*)${VERSION_NUMBER}(?:\\s*(?:[,/&+-]|(?:and|of)\\b)\\s*(?:(?:mix|version|edit)\\s+)?${VERSION_NUMBER})*`;
/** Words after the number that still name the version: `Mix 1 Extended`, `Version 2 Remastered`. */
const VERSION_KIND = `(?:\\s+(?:${REMIX_KIND}|remaster(?:ed)?|remix|mix|version|edit))*`;
/**
 * Goes after the keyword of a mix. Skips a number in front of "by": `(Mix One by Artist)`. Rejects one that stands
 * alone, `(Mix One)`: it names the version, not an artist. A name may start with it: `(Remix One Artist)`.
 */
const NOT_VERSION_NUMBER = `(?:${VERSION_NUMBERS}(?=\\s+by\\b)|(?!${VERSION_NUMBERS}${VERSION_KIND}\\s*(?:[()[\\]]|$|[,;/]\\s*\\w+\\s+by\\b)))`;
/** The roles of a combined credit after a title, where "Mix", "Edit", "Cover" or "Master" can name the version. */
const OPEN_COMBINED_ROLES = `((?:(?!(?:cover|master)\\b)${NAMED_ROLE}${ROLE_SEPARATOR})+${COMBINED_ROLE})${ROLES_END}`;
/** Captures the names after "by". A bracket inside a name is taken whole: `Artist (UK)`. */
const CREDIT_NAMES = '((?:[^()[\\]]|\\([^()]*\\)|\\[[^[\\]]*\\]|[([])+?)';
/**
 * Shared regex templates for capturing artist credits.
 * These templates use the `{{p}}` placeholder which is replaced by specific role keywords
 * (e.g. "mastered") during regex construction.
 */
const GLOBAL_CREDIT_REGEX: string[] = [
  createBracketedCredit(),
  `(?:\\s+|^)(?:\\w+\\s+(?:and|&)\\s+)?{{p}}(?:\\s+(?:and|&)\\s+\\w+)?\\s+by\\b\\s*[:\\s-]*${CREDIT_NAMES}(?=\\s*(?:[)\\]]|\\/|;|\\b[A-Z][a-z]+:(?=\\s*\\S)|,|$))`,
  `(?:\\s+|^)(?:\\w+\\s+(?:and|&)\\s+)?{{p}}(?:\\s+(?:and|&)\\s+\\w+)?\\b${NOT_TAPE}\\s*[:-]\\s*${CREDIT_NAMES}(?=\\s*(?:[)\\]]|\\/|;|\\b[A-Z][a-z]+:(?=\\s*\\S)|,|$))`,
  `(?:\\s+|^){{p}}(?:\\s+\\w+)*\\s+by\\b\\s*[:\\s-]*${CREDIT_NAMES}(?=\\s*(?:[)\\]]|\\/|;|,|$))`,
];

/** Matches each role keyword of a combined credit. */
export const COMBINED_ROLE_PATTERN = new RegExp(`\\b${COMBINED_ROLE}\\b`, 'gi');

/**
 * Matches a separator that can start a further credit: the comma in `Produced by Artist One, Mixed by Artist Two`,
 * but not the one between the roles of a single credit: `Written, Produced by Artist`.
 */
export const NEXT_CREDIT_PATTERN = new RegExp(
  `(?:(?<!\\b${NAMED_ROLE}\\s*)\\s*[,/;]\\s*(?:(?:&|and)\\s+)?|(?<!(?:[,/;]|\\b${NAMED_ROLE}|^\\s*${COMBINED_ROLE})\\s*)\\s+(?:&|and)\\s+)(?=${NEXT_CREDIT})`,
  'gi',
);

/**
 * Matches a combined credit in brackets: `(Written, Produced & Mixed by Artist)`.
 * Captures the opening bracket, the roles, all the text after "by", and the closing bracket.
 */
export const COMBINED_CREDIT_PATTERN = new RegExp(`([([])\\s*${COMBINED_ROLES}([^()[\\]]+)([)\\]])`, 'gi');

/**
 * Matches a combined credit without brackets: `Track Title Written & Produced by Artist`.
 * Captures the roles and the text after "by", up to a separator, a further credit, an opening bracket
 * or the end of the line.
 */
export const OPEN_COMBINED_CREDIT_PATTERN = new RegExp(`(?<!\\S)${OPEN_COMBINED_ROLES}([^()[\\]\\n/;,:]+?)(?=[/;,([\\n]|\\s${NEXT_CREDIT}|$)`, 'gi');

/** Matches a credit in plain text, `Written & Produced by`, wherever it starts. */
export const CREDIT_PATTERN = new RegExp(`\\b${NEXT_CREDIT}`, 'i');

/** Matches the name of a version at the end of a text: `Track Title Club Mix`. */
export const VERSION_END_PATTERN = /\S\s+(?:(?:re-?)?mix|(?:re-)?edit)$/i;

/** Role keywords that mean a remix only alone in brackets: "Written & Mixed by" names the engineer. */
export const STUDIO_ROLE_PATTERN = /^(?:mix|edit)(?:ed)?$/i;

/**
 * Matches a lowercase "f." that stands for "feat.": `Track Title f. Artist`. With a capital it is an initial, so the
 * text must still have its original letter case.
 */
export const SHORT_FEAT_PATTERN = /(?<=\S\s+|[([]\s*)f\.\s*(?=[\p{Lu}\p{N}])/gu;

/** Role keywords that credit a remixer. */
export const REMIX_ROLE_PATTERN = /^(?:(?:re-?)?mix(?:ed)?|(?:re-)?edit(?:ed)?|reworked|rebuilt)$/i;

/**
 * Roles read only from the text of a release, with their keywords. In a title the same words name
 * a version or a remix: `(Mixed by Artist)`.
 */
export const TEXT_CREDIT_ROLES: Record<string, RegExp> = {
  'Engineer': /^(?:\w+\s+)?engineer(?:s|ed|ing)?$/i,
  'Mixed By': /^mix(?:ed|ing)?$/i,
  'Recorded By': /^record(?:ed|ing)$/i,
  'Photography By': /^photo(?:s|graph(?:s|y|ed)?)?$/i,
  'Music By': /^music$/i,
  'Lyrics By': /^lyrics$/i,
  'Words By': /^words$/i,
  'Arranged By': /^arrange(?:d|ments?)$/i,
};

/** One role keyword of a text: those of {@link TEXT_CREDIT_ROLES} and the ones that can stand next to them. */
const TEXT_ROLE = '(?:(?:(?:recording|mix(?:ing)?|sound|audio)\\s+)?engineer(?:s|ed|ing)?|mix(?:ed|ing)?|record(?:ed|ing)|photo(?:s|graph(?:s|y|ed)?)?|music|lyrics|words|arrange(?:d|ments?)|written|composed|produced|master(?:ed|ing)?|compiled|performed|played|edited|curated|selected|design(?:ed)?|artwork|layout)\\b';
/** One or several role keywords: `Recorded, mixed & mastered`. */
const TEXT_ROLES = `${TEXT_ROLE}(?:\\s*(?:[,/&+]|\\band\\b)\\s*(?:(?:&|and)\\s+)?${TEXT_ROLE})*`;

/**
 * Matches a credit in the text of a release: `Recorded live by Artist`, `Mix: Artist`, `Photography - Artist`.
 * It starts the line or follows a separator, so "a live mix by Artist" is prose.
 * "Recorded:" leads to a date or a place. Captures the roles and the names.
 */
export const TEXT_CREDIT_PATTERN = new RegExp(
  `(?:^|[,;/|(&+]\\s*|\\.\\s+|\\b(?:and|with)\\s+)(?:(?:all|original|additional|cover)\\s+){0,2}(${TEXT_ROLES})`
  + `(?:(?:(?<=ed)(?:\\s+\\w+){1,6}?)?\\s+by\\b|(?<!recorded)(?:\\s*:|\\s+[-–—](?=\\s)))[\\s:]*`
  + `([^\\s:()[\\]/;,](?:[^()[\\]/;,]|\\([^()]*\\))*?)(?=[)[\\]/;,]|$|\\s(?:and|&|with)\\s+(?:\\w+\\s+)?(?:${TEXT_ROLES}|\\w+)\\s+by\\b)`,
  'gi',
);

/** Matches the sign between two credits of a line: `Artwork by Artist One | Mastered by Artist Two`. */
export const TEXT_CREDIT_SEPARATOR_PATTERN = new RegExp(`\\s+[|•·–—-]\\s+(?=(?:\\w+\\s+){0,2}(?:${TEXT_ROLES}|art)(?:\\s+by\\b|\\s*:))`, 'i');

/** Matches each role keyword of a credit in a text. */
export const TEXT_ROLE_PATTERN = new RegExp(`\\b${TEXT_ROLE}`, 'gi');

/** A credit of one track: `Track Title: music by Artist`. Captures the text in front of the colon. */
export const TRACK_CREDIT_PATTERN = new RegExp(`^([^:]+):\\s*(?:\\w+\\s+)?${TEXT_ROLES}\\s+by\\b`, 'i');

/** Matches the DJ of a mix in the title of a release: `(Mixed by Artist)`, `(Compiled & Mixed by Artist)`. */
export const DJ_MIX_TITLE_PATTERN = /([([])\s*(?:(compiled|selected|curated)\s*(?:[,&+]|and\b)\s*)?mix(?:ed)?(?:\s*(?:[,&+]|and\b)\s*(compiled|selected|curated))?\s+by\b[\s:]*([^\s:()[\]](?:[^()[\]]|\([^()]*\))*)([)\]])/gi;

/**
 * Mapping of standardized Discogs artist credit roles to their specific regex patterns.
 * Patterns are built using `buildCreditRegexes` to combine role keywords with regex templates.
 *
 * @see {@link GLOBAL_CREDIT_REGEX} for the templates most roles share.
 */
export const ARTIST_CREDIT_ROLES: Record<string, RegExp[]> = {
  'Featuring': buildCreditRegexes(
    ['featuring', 'feat', 'ft', 'f/'],
    [
      '(?:\\(|\\[)\\s*{{p}}\\b\\.?\\s*([^()[\\]]+)(?:\\)|\\])',
      // Takes the hyphen or comma in front along and stops at any bracket: `(Artist Remix - feat. Artist)`
      '(?:,?\\s+(?:[-–—]\\s*)?|^){{p}}\\b\\.?\\s*(.+?)(?=\\s+(?:[-–—]\\s*)?\\b(?:feat|ft|prod|remix|vs|with)\\b|\\s*[()[\\]]|$)',
    ],
  ),
  'Remix': [
    // (Remix By Artist)
    ...buildCreditRegexes(
      REMIX_KEYWORDS,
      [
        // A name does not start with "&" or "and": (Reworked & Rebuilt: 2020), (Mix and Match)
        createBracketedCredit(`(?!\\s*(?:&|and\\b))${NOT_VERSION_NUMBER}`),
        `(?:\\s+|^)-\\s*{{p}}\\b${NOT_VERSION_NUMBER}${NOT_TAPE}\\s*(?:by)?\\s*[:\\s-]*(.+?)(?=\\s*[\\[\\(]|$)`,
      ],
    ),
    // (Artist Remix), but not (Artist's Title Remix), which the next group reads.
    // A name does not end in "the", so "Radio" stays in (Artist On The Radio Remix)
    ...buildCreditRegexes(
      ['remix', 'rmx', 're-mix'],
      [
        `(?:\\(|\\[)(?!\\s*(?:${REMIX_KIND}\\s+)+{{p}}\\b)(?![^()[\\]]+'s\\s)\\s*([^()[\\]]+?)(?<!\\bthe)\\s+(?:${REMIX_KIND}\\s+)*{{p}}\\b\\s*(?:\\)|\\])`,
      ],
    ),
    // (Artist's Remix)
    ...buildCreditRegexes(
      REMIX_KEYWORDS,
      [
        '(?:\\(|\\[)\\s*([^()[\\]]+)\'s(?:\\s+.*?)?\\s+{{p}}\\b\\s*(?:\\)|\\])',
      ],
    ),
  ],
  'DJ Mix': buildCreditRegexes(
    ['dj mix', 'dj-mix'],
    [createBracketedCredit(NOT_VERSION_NUMBER), ...GLOBAL_CREDIT_REGEX.slice(1)],
  ),
  'Compiled By': buildCreditRegexes(
    ['compiled', 'selected'],
    GLOBAL_CREDIT_REGEX,
  ),
  'Artwork': buildCreditRegexes(
    ['artwork', 'art work', 'art', 'design', 'designed', 'cover', 'cover art', 'layout'],
    GLOBAL_CREDIT_REGEX,
  ),
  'Producer': buildCreditRegexes(
    ['produced', 'producer', 'prod\\b\\.?'],
    GLOBAL_CREDIT_REGEX,
  ),
  'Written-By': buildCreditRegexes(
    ['written', 'written-by', 'writing'],
    GLOBAL_CREDIT_REGEX,
  ),
  'Written-By, Producer': buildCreditRegexes(
    ['w&p', 'w & p', 'written & produced', 'written and produced', 'produced & written', 'produced and written'],
    GLOBAL_CREDIT_REGEX,
  ),
  'Mastered By': buildCreditRegexes(
    ['mastered', 'mastering', 'master', 'mastering engineer'],
    GLOBAL_CREDIT_REGEX,
  ),
  'Curated By': buildCreditRegexes(
    ['curated', 'curated by', 'curation', 'curator'],
    GLOBAL_CREDIT_REGEX,
  ),
  'Performer': buildCreditRegexes(
    ['performer', 'performed', 'performing'],
    GLOBAL_CREDIT_REGEX,
  ),
};
