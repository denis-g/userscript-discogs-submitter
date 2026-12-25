/** The first three letters of the English month names, in the order of the year. */
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** Date formats of the stores, tried in this order. A pattern without a month yields the year alone. */
const DATE_PATTERNS = [
  // 05 Aug 2024 or Aug 2024 - Bandcamp
  /(?:(?<day>\d{1,2})\s+)?(?<month>[a-z]{3,})\s+(?<year>\d{4})/i,
  // 05/08/2024, 05.08.2024 or 05-08-2024 - 7digital
  /(?<day>\d{1,2})[/.-](?<month>\d{1,2})[/.-](?<year>\d{4})/,
  // 14 April, 2011 - Juno Download
  /(?<day>\d{1,2})\s+(?<month>[a-z]{3,}),?\s+(?<year>\d{4})/i,
  // JUN 17 2021 or June 17, 2021 - Amazon Music
  /(?<month>[a-z]{3,})\s+(?<day>\d{1,2}),?\s+(?<year>\d{4})/i,
  // Released 2021-11-12 - HDtracks, 2021/11/12 - 7digital in Singapore
  /^(?:Released )?(?<year>\d{4})[-/](?<month>\d{2})[-/](?<day>\d{2})/,
  // 1954, 2009
  /(?<![\d-])\b(?<year>(?:19|20)\d{2})\b(?![\d-])/,
];

/**
 * Converts a month number or an English month name to a two-digit number.
 *
 * @param month - The month as captured from the date string.
 * @returns The two-digit month, or null if the word is not a month.
 */
function parseMonth(month: string): string | null {
  if (/^\d/.test(month)) {
    return month.padStart(2, '0');
  }

  const index = MONTHS.indexOf(month.substring(0, 3).toLowerCase());

  return index === -1 ? null : String(index + 1).padStart(2, '0');
}

/**
 * Normalizes various raw date strings into standard `YYYY-MM-DD` or `YYYY` formats.
 * A month without a day gives `YYYY-MM-00`.
 *
 * Supports patterns from specific stores (e.g. Bandcamp's `DD Mmm YYYY`).
 *
 * @param date - The raw date string scraped from a store.
 * @returns A normalized date string, or null if the input is falsy. Falls back to original string if no patterns match.
 *
 * @example
 * ```typescript
 * console.log(normalizeReleaseDate('05 Aug 2024')); // '2024-08-05'
 * console.log(normalizeReleaseDate('14 April, 2011')); // '2011-04-14'
 * console.log(normalizeReleaseDate('Aug 2024')); // '2024-08-00'
 * console.log(normalizeReleaseDate('2009')); // '2009'
 * ```
 */
export function normalizeReleaseDate(date: string | null | undefined): string | null {
  if (!date) {
    return null;
  }

  // 28th July 2017 - Boomkat
  const plainDate = date.replace(/\b(\d{1,2})(?:st|nd|rd|th)\b/gi, '$1');

  for (const pattern of DATE_PATTERNS) {
    const groups = plainDate.match(pattern)?.groups;

    if (!groups) {
      continue;
    }

    if (!groups.month) {
      return groups.year;
    }

    const month = parseMonth(groups.month);

    if (month) {
      return `${groups.year}-${month}-${(groups.day ?? '').padStart(2, '0')}`;
    }
  }

  return date;
}
