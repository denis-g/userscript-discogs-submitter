/** Words written in capitals, whatever casing the store gives them. Listed in upper case, without dots. */
export const UPPERCASE_WORDS = new Set([
  // Abbreviations
  'FM',
  'VHS',
  'VIP',
  'UFO',
  'WTF',
  'WWII',
  'WWIII',
  'LSD',
  'TNT',
  'DNA',
  'BBQ',
  'MK',
  'TV',
  'NYC',
  'XXL',
  'MSG',
  'OMG',
  'FTG',
  'RPM',
  'FKA',
  // Computers
  'CPU',
  'FDD',
  'HDD',
  'USB',
  'FTP',
  'IRC',
  'IRQ',
  // Roman numerals
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
  'XIII',
  'XIV',
  'XV',
  'XVI',
  'XVII',
  'XVIII',
  'XIX',
  'MMC',
  // Music
  'BPM',
  'DJ',
  'MC',
  'EP',
  'LP',
  'EDM',
  'MPC',
  // Parts of artist names
  'LTJ',
  'RMC',
  'XCX',
  'YSR',
  // Catalogs of classical works
  'BWV',
  'HWV',
  'RV',
  'VB',
  // Formats
  'CD',
  'DVD',
  'HD',
  'MP3',
  'DAT',
  // Organizations
  'BBC',
  'NASA',
  'FBI',
  'CIA',
  'KGB',
  'MI6',
  // Countries
  'UK',
  'USA',
  'USSR',
  'GDR',
  'DDR',
]);

/**
 * Abbreviations that are also words of some language ("va", "og", "est"). They stay in capitals only where the store
 * writes them so and the text around them is not in capitals too.
 */
export const AMBIGUOUS_UPPERCASE_WORDS = new Set(['EST', 'OG', 'VA']);

/**
 * Country codes that stores put after the name of an artist: "Artist Name (FR)". Many are words too ("It", "No"), so
 * they stay in capitals under the same conditions as {@link AMBIGUOUS_UPPERCASE_WORDS} and only alone in brackets.
 */
export const COUNTRY_CODES = new Set(
  ('AD AE AL AM AR AT AU AZ BA BE BG BO BR BY CA CH CL CN CO CR CU CY CZ DE DK DO DZ EC EE EG ES FI FR GB GE GR GT HK HN HR HU '
    + 'ID IE IL IN IQ IR IS IT JM JP KE KR KZ LB LT LU LV MA MD ME MK MT MX MY NG NI NL NO NZ PA PE PH PK PL PR PT PY RO RS RU '
    + 'SA SE SG SI SK SN SV TH TN TR TW UA US UY UZ VE VN ZA').split(' '),
);

/** Matches the number of a classical work, in upper case: "RV418", "BWV1007". */
export const WORK_NUMBER_PATTERN = /^(?:BWV|HWV|RV|VB)\d+$/;

/**
 * Matches the Roman numerals `UPPERCASE_WORDS` does not list, in upper case: "XXI", "LXIV", "MMXXVI".
 * Those of two letters only with an X in front, as "Di", "Li" and "Mi" are names. The words that look
 * like a numeral are left out: "Mix", "Dix", "Liv", "Div", "Mmm".
 */
export const ROMAN_NUMERAL_PATTERN = /^(?!(?:MIX|DIX|LIV|DIV|MMM)$)(?=X.|.{3})M{0,3}(?:C[MD]|D?C{0,3})(?:X[CL]|L?X{0,3})(?:I[XV]|V?I{0,3})$/;
