import { TITLE_FORMAT } from '@/config';
import { escapeRegExp } from '@/utils/regex';

/** Free-text of an MP3 release when the user has not typed another one. */
const MP3_FORMAT_TEXT = '320 kbps';

/**
 * Applies the MP3 bitrate default to the format free-text: fills it in for MP3 and drops it
 * for every other format. Text the user typed is kept.
 *
 * @param format - The selected file format.
 * @param formatText - The current free-text.
 * @returns The free-text to show and submit.
 *
 * @example
 * ```typescript
 * console.log(resolveFormatText('MP3')); // '320 kbps'
 * console.log(resolveFormatText('WAV', '320 kbps')); // ''
 * ```
 */
export function resolveFormatText(format: string | null, formatText = ''): string {
  if (format === 'MP3') {
    return formatText || MP3_FORMAT_TEXT;
  }

  return formatText === MP3_FORMAT_TEXT ? '' : formatText;
}

/**
 * Extracts Discogs format descriptions from a release title based on configurable keywords.
 * Handles variations like "(EP)", "Album Title EP", or "Album Title (2019, EP, Remastered)".
 *
 * @param title - The release title to scan.
 * @returns Array of unique Discogs format descriptions.
 *
 * @example
 * ```typescript
 * console.log(extractFormatFromTitle('Album Title (2019, EP, Remastered)')); // ['EP', 'Remastered']
 * ```
 */
export function extractFormatFromTitle(title: string | null | undefined): string[] {
  if (!title) {
    return [];
  }

  const detectedFormats = new Set<string>();

  for (const [description, keywords] of Object.entries(TITLE_FORMAT)) {
    if (keywords.length === 0) {
      continue;
    }

    const escapedKeywords = keywords.map(keyword => escapeRegExp(keyword));
    const pattern = `\\b(?:${escapedKeywords.join('|')})\\b`;
    const regex = new RegExp(pattern, 'i');

    if (regex.test(title)) {
      detectedFormats.add(description);
    }
  }

  return Array.from(detectedFormats);
}
