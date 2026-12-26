import type { ReleaseData, StoreFormatOptions } from '@/types';
import { TITLE_FORMAT } from '@/config';
import { escapeRegExp } from '@/utils/regex';

/** Free-text of an MP3 release when the user has not typed another one. */
const MP3_FORMAT_TEXT = '320 kbps';
/** Free-text of a release that the store sells in 24-bit. */
const HIGH_BIT_DEPTH_TEXT = '24-bit';

/**
 * Checks whether a quality label of a store names 24-bit audio.
 *
 * @param text - The text of the page, e.g. `24-Bit/96 kHz` or `88.2kHz · 24bit`.
 * @returns True for 24-bit audio.
 */
export function is24BitText(text: string | null): boolean {
  return /\b24[\s-]?bits?\b/i.test(text ?? '');
}

/**
 * Lists the formats in which the store sells a release in 24-bit.
 *
 * @param release - The parsed release, or null before the parse.
 * @param supports - The formats of the store.
 * @returns The formats, none for a release that is not 24-bit.
 */
export function get24BitFormats(release: ReleaseData | null, supports: StoreFormatOptions = { formats: [] }): string[] {
  return release?.is24Bit ? supports.formats24Bit ?? supports.formats : [];
}

/**
 * Gives the format free-text of a release the user has not edited.
 *
 * @param format - The selected file format.
 * @param formats24Bit - The formats in which the store sells the release in 24-bit.
 * @returns The bitrate for MP3, the bit depth for a 24-bit format, or an empty text.
 */
export function getDefaultFormatText(format: string, formats24Bit: string[]): string {
  if (format === 'MP3') {
    return MP3_FORMAT_TEXT;
  }

  return formats24Bit.includes(format) ? HIGH_BIT_DEPTH_TEXT : '';
}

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
 * @param title - The release title to scan, before its cleaning.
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
    if (Array.isArray(keywords) && keywords.length === 0) {
      continue;
    }

    const regex = Array.isArray(keywords)
      ? new RegExp(`\\b(?:${keywords.map(keyword => escapeRegExp(keyword)).join('|')})\\b`, 'i')
      : keywords;

    if (regex.test(title)) {
      detectedFormats.add(description);
    }
  }

  return Array.from(detectedFormats);
}
