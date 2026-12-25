/**
 * Normalizes duration strings or numbers (e.g. seconds, HH:MM:SS, or ISO 8601)
 * into the M:SS or H:MM:SS format.
 *
 * @param rawDuration - The raw duration value scraped from the store.
 * @returns The normalized duration string, or an empty string if input is falsy.
 *
 * @example
 * ```typescript
 * console.log(normalizeDuration(326)); // '5:26'
 * console.log(normalizeDuration('00:01:01')); // '1:01'
 * console.log(normalizeDuration('P00H03M10S')); // '3:10'
 * ```
 */
export function normalizeDuration(rawDuration: string | number | null | undefined): string {
  if (!rawDuration) {
    return '';
  }

  const trimmed = String(rawDuration).trim();
  // ISO 8601 duration (e.g. P00H03M10S, PT3M10S, PT45S) - Bandcamp JSON-LD, schema.org
  const isoMatch = trimmed.match(/^PT?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/i);

  if (isoMatch && (isoMatch[1] || isoMatch[2] || isoMatch[3])) {
    const hours = Number.parseInt(isoMatch[1] || '0', 10);
    const minutes = Number.parseInt(isoMatch[2] || '0', 10);
    const seconds = Math.round(Number.parseFloat(isoMatch[3] || '0'));
    const totalSeconds = hours * 3600 + minutes * 60 + seconds;

    return normalizeDuration(totalSeconds);
  }

  // Seconds (e.g. 326 or 397.24) - Bandcamp, Juno Download, 7digital
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const totalSeconds = Math.round(Number.parseFloat(trimmed));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const timeParts = [minutes, seconds].map(value => String(value).padStart(2, '0'));

    if (hours > 0) {
      timeParts.unshift(String(hours));
    }
    else {
      // The first part has no leading zero: "5:23", not "05:23"
      timeParts[0] = Number.parseInt(timeParts[0], 10).toString();
    }

    return timeParts.join(':');
  }

  // Minutes or hours in front (e.g. 01:23 or 01:23:45) - Qobuz
  if (/^(?:\d+:)?\d{1,2}:\d{2}$/.test(trimmed)) {
    const parts = trimmed.split(':').map(part => part.padStart(2, '0'));

    if (parts.length === 3 && Number.parseInt(parts[0], 10) === 0) {
      parts.shift();
    }

    parts[0] = Number.parseInt(parts[0], 10).toString();

    return parts.join(':');
  }

  return trimmed;
}
