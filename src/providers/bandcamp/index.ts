import type { ArtistCredit, StoreAdapter, TrackData } from '@/types';
import { LABEL_NAME_PATTERN, VARIOUS_ARTISTS } from '@/config';
import { normalizeMainArtists, replaceCompilationArtist } from '@/domain/normalizers/artists';
import { normalizeReleaseDate } from '@/domain/normalizers/date';
import { normalizeDuration } from '@/domain/normalizers/duration';
import { is24BitText } from '@/domain/normalizers/format';
import { extractTextCredits } from '@/domain/normalizers/text-credits';
import { normalizeAlbumTitle, splitArtistTitle } from '@/domain/normalizers/titles';
import { getManyTextFromTags, getTextFromTag } from '@/utils/dom';
import { escapeRegExp } from '@/utils/regex';
import { cleanString } from '@/utils/string';
import { isWebarchive, matchUrls } from '@/utils/url';

/** The release date line of the store, e.g. "released April 14, 2023"; archived pages may have the day first. */
const RELEASE_DATE_PATTERN = /\brelease[sd]\s+((?:[a-z]+\s+\d{1,2},|\d{1,2}\s+[a-z]+)\s+\d{4})/i;
/** The title of the release; the snapshots of 2011 have no `#name-section`. */
const TITLE_SELECTOR = '#name-section .trackTitle, #trackInfoInner dl .trackTitle';
/**
 * The archived home page of a band, which may show a release instead of the list of them.
 * The archive serves an address with and without the scheme.
 */
const ARCHIVED_HOME_PATTERN = /^https:\/\/web\.archive\.org\/web\/[^/]+\/(?:https?:\/\/)?[^/?#]+\.bandcamp\.com(?::\d+)?\/?(?:[?#].*)?$/i;
/** A catalog number without a space: "ABC001", "ABC-001", "ABC001LP". A year is none: "LIVE-2026". */
const FUSED_NUMBER = '(?!VOL|PART|PT|DISC)[A-Z]{2,10}(?!-?(?:19|20)\\d{2}\\b)-?(?:0\\d{1,4}|[1-9]\\d{2,4})[A-Z]{0,3}';
/** With a space only a zero in front tells a number, "ABC 001", from the words of a title: "TITLE 33". */
const CATALOG_NUMBER = `${FUSED_NUMBER}|(?!(?:VOL|VOLUME|PART|PT|DISC|CD|LP|EP|MIX|TRACK|EPISODE|CHAPTER)\\b)[A-Z]{2,10} 0\\d{1,4}[A-Z]{0,3}`;
/** A catalog number that is the whole title. */
const NUMBER_TITLE_PATTERN = new RegExp(`^${FUSED_NUMBER}$`);
/** A catalog number in front of the title: "[ABC001] Album Title", "ABC001 - Album Title". */
const LEADING_NUMBER_PATTERN = new RegExp(`^(?:[[(](${CATALOG_NUMBER})[)\\]]\\s*(?:[-:|]\\s*)?|(${CATALOG_NUMBER})(?:\\s+[-|/]+|:)\\s+)(?=\\S)`);
/** A catalog number after the title: "Album Title [ABC001]", "Album Title - ABC001". */
const TRAILING_NUMBER_PATTERN = new RegExp(`(?<=\\S)(?:\\s*[[(](${CATALOG_NUMBER})[)\\]]|\\s+[-|/]+\\s+(${CATALOG_NUMBER}))$`);
/** The name in front of the title of a release: "Artist Name - Album Title", "Artist Name: Album Title". */
const TITLE_ARTIST_PATTERN = /^(\S(?:.*?\S)??)(?:\s+[-|]|:)\s+(?=\S)/;
/** Matches the release and track pages. */
const isReleaseUrl = matchUrls(
  'https://*.bandcamp.com/album/*',
  'https://*.bandcamp.com/track/*',
  // The archived URL may have no scheme or keep the original one and the port
  // (e.g. `http://...bandcamp.com:80/album/`), so the wildcards take both
  'https://web.archive.org/web/*/*.bandcamp.com*/album/*',
  'https://web.archive.org/web/*/*.bandcamp.com*/track/*',
);

/**
 * Builds a case-insensitive regex that captures the value following any of the given prefixes.
 * Each prefix is regex-escaped and its internal whitespace made flexible (`\s+`), so
 * `'Catalog Number'` also matches `'Catalog  Number'`.
 *
 * @param prefixes - Label/catalog prefixes to match (e.g. `['Cat.', 'Catalog Number']`).
 * @returns A RegExp whose first capture group is the text following the matched prefix.
 */
function buildPrefixRegex(prefixes: string[]): RegExp {
  const escaped = prefixes.map(prefix => escapeRegExp(prefix).replace(/\s+/g, '\\s+'));

  return new RegExp(`(?:${escaped.join('|')})[\\s:-]+(\\S.+)`, 'i');
}

/**
 * Builds a case-insensitive regex that captures a catalog-number-shaped token following any of
 * the given prefixes. Unlike {@link buildPrefixRegex}, the capture is bounded to a single token
 * (e.g. `CAT001`) so a prefix embedded mid-sentence (e.g. in a prose "about" blurb) doesn't
 * swallow the rest of the sentence.
 *
 * @param prefixes - Catalog-number prefixes to match (e.g. `['Cat.', 'Catalog Number']`).
 * @returns A RegExp whose first capture group is the catalog number token following the matched prefix.
 */
function buildCatalogRegex(prefixes: string[]): RegExp {
  const escaped = prefixes.map(prefix => escapeRegExp(prefix).replace(/\s+/g, '\\s+'));

  return new RegExp(`(?:${escaped.join('|')})[\\s:-]+([A-Za-z0-9][\\w./-]{1,19})`, 'i');
}

/**
 * Extracts catalog number from credits and about items.
 *
 * @param items - Array of string items describing the release.
 * @returns The parsed catalog number or null.
 */
function extractCatalogNumber(items: string[]): string | null {
  const catPrefixes = [
    'Catalog Number',
    'Catalog No.',
    'Catalog No',
    'Catalogue N°',
    'Cat.#',
    'Cat#',
    'CatNo',
    'Cat.no',
    'Cat. Number',
    'Cat. No.',
    'Cat. No',
    'Cat No.',
    'Cat No',
    'Cat.',
    'Catalog#',
    'Catalog #',
    'Catalogue Number',
    'Catalogue #',
    'Catalogue No.',
    'Catalogue No',
  ];
  const catRegex = buildCatalogRegex(catPrefixes);
  const bracketedCatRegex = /\[([A-Z0-9-]{3,15})\]/;
  let labelNumber: string | null = null;

  items.some((element) => {
    // Try standard prefixes
    const match = element.match(catRegex);

    // A bare "No" in front of a lowercase word is prose: "catalog no longer available"
    if (match?.[1] && !/\b[Nn][Oo]\s+[a-z]+[./-]*$/.test(match[0])) {
      labelNumber = cleanString(match[1]);

      return true;
    }

    // Try bracketed format like [CAT001]
    const bracketMatch = element.match(bracketedCatRegex);

    if (bracketMatch?.[1]) {
      labelNumber = cleanString(bracketMatch[1]);

      return true;
    }

    return false;
  });

  // Fall back to a line that looks like a catalog number
  if (!labelNumber) {
    const suspectedCat = items.find(item => /^[A-Z0-9]{3,10}-\d{1,5}$/.test(item) || /^[A-Z]{2,4}\d{3,6}$/.test(item));

    if (suspectedCat) {
      labelNumber = suspectedCat;
    }
  }

  return labelNumber;
}

/**
 * Extracts the catalog number at the end of a line that names the label: `Label Name 2022 | ABC001`.
 *
 * @param items - Lines of the description and the credits.
 * @param label - The label of the release.
 * @returns The parsed catalog number or null.
 */
function extractLabelLineNumber(items: string[], label: string): string | null {
  const labelLine = items.find(item => item.toLowerCase().includes(label.toLowerCase()) && TRAILING_NUMBER_PATTERN.test(item));
  const match = labelLine?.match(TRAILING_NUMBER_PATTERN);

  return match?.[1] || match?.[2] || null;
}

/**
 * Cuts the artist of the page or "Various Artists" off the front of a release title.
 *
 * @param title - The title of the release.
 * @param artist - The artist as the page names it.
 * @returns The title without the name.
 */
function removeTitleArtist(title: string, artist: string | null): string {
  const match = title.match(TITLE_ARTIST_PATTERN);

  if (!match) {
    return title;
  }

  const isPageArtist = match[1].toLowerCase() === artist?.toLowerCase();
  const isVarious = VARIOUS_ARTISTS.some(pattern => match[1].search(pattern) !== -1);

  return isPageArtist || isVarious ? title.slice(match[0].length) : title;
}

/**
 * Separates the title of a release from the artist and the catalog number that stand next to it.
 *
 * @param rawTitle - The title as the page shows it.
 * @param artist - The artist as the page names it.
 * @returns The title and the catalog number, if the title has one.
 */
function splitReleaseTitle(rawTitle: string | null, artist: string | null): { title: string; number: string | null } {
  const title = removeTitleArtist(rawTitle ?? '', artist);

  if (NUMBER_TITLE_PATTERN.test(title)) {
    return { title, number: title };
  }

  const match = title.match(LEADING_NUMBER_PATTERN) || title.match(TRAILING_NUMBER_PATTERN);

  if (!match) {
    return { title, number: null };
  }

  return { title: removeTitleArtist(title.replace(match[0], ''), artist), number: match[1] || match[2] };
}

/**
 * Extracts the label name from the link "more from <label>" on a page of an artist of the label.
 * The snapshots of about 2016 keep the name in its own element, later pages after a line break.
 *
 * @returns The label name or null when the page has no such link.
 */
function extractLinkedLabel(): string | null {
  const [linkText] = getManyTextFromTags('.back-to-label-link .back-link-text', null, true);

  return getTextFromTag('.back-to-label-link .back-to-label-name') || cleanString(linkText?.split('\n').slice(1).join(' '));
}

/**
 * Extracts the label name that follows a label prefix.
 *
 * @param items - Lines of the description and the credits.
 * @returns The parsed label name or null.
 */
function extractLabelName(items: string[]): string | null {
  const labelPrefixes = ['Label', 'Released on', 'Record Label'];
  const labelRegex = buildPrefixRegex(labelPrefixes);
  let albumLabel: string | null = null;

  items.some((element) => {
    if (/label|released\s+on/i.test(element) && element.length < 100) {
      const match = element.match(labelRegex);

      if (match?.[1]) {
        albumLabel = cleanString(match[1]);

        return true;
      }
    }

    return false;
  });

  return albumLabel;
}

/**
 * Extracts track duration on single-track Bandcamp pages where `#track_table` is absent.
 * Checks audio player DOM elements, `data-tralbum` script attribute,
 * `unsafeWindow.TralbumData`, JSON-LD schema metadata, and duration meta tags.
 *
 * @returns The normalized duration string, or an empty string if not found.
 */
function extractSingleTrackDuration(): string {
  const domDuration = getTextFromTag('.time_total') || getTextFromTag('.time');

  if (domDuration) {
    const normalized = normalizeDuration(domDuration);

    if (normalized) {
      return normalized;
    }
  }

  const tralbumScript = document.querySelector('script[data-tralbum]');

  if (tralbumScript) {
    try {
      const tralbumData = JSON.parse(tralbumScript.getAttribute('data-tralbum') || '{}');
      const trackDuration = tralbumData.trackinfo?.[0]?.duration;

      if (trackDuration != null) {
        const normalized = normalizeDuration(trackDuration);

        if (normalized) {
          return normalized;
        }
      }
    }
    catch {
      // Ignore JSON parse errors in malformed script attributes
    }
  }

  try {
    const windowTralbum = (unsafeWindow as typeof unsafeWindow & { TralbumData?: { trackinfo?: { duration?: number }[] } }).TralbumData;
    const trackDuration = windowTralbum?.trackinfo?.[0]?.duration;

    if (trackDuration != null) {
      const normalized = normalizeDuration(trackDuration);

      if (normalized) {
        return normalized;
      }
    }
  }
  catch {
    // Ignore unsafeWindow access errors
  }

  const jsonLdScript = document.querySelector('script[type="application/ld+json"]');

  if (jsonLdScript) {
    try {
      const jsonLd = JSON.parse(jsonLdScript.textContent || '{}');

      if (jsonLd.duration) {
        const normalized = normalizeDuration(jsonLd.duration);

        if (normalized) {
          return normalized;
        }
      }
    }
    catch {
      // Ignore JSON parse errors
    }
  }

  const metaDuration = getTextFromTag('meta[itemprop="duration"]', null, 'content');

  if (metaDuration) {
    return normalizeDuration(metaDuration);
  }

  return '';
}

/**
 * Adapter configuration for the Bandcamp digital store.
 * Handles pattern matching, DOM extraction, and normalization for Bandcamp release and track pages.
 */
export const bandcamp: StoreAdapter = {
  id: 'bandcamp',
  test: url => isReleaseUrl(url) || ARCHIVED_HOME_PATTERN.test(url),
  hasRelease: () => document.querySelector(`${TITLE_SELECTOR}, #track_table .track_row_view`) !== null,
  supports: {
    formats: ['WAV', 'FLAC', 'AIFF', 'MP3'],
  },
  parse: async () => {
    const smallCover = isWebarchive()
      ? getTextFromTag('#tralbumArt img[itemprop="image"]', null, 'src')
      : getTextFromTag('a.popupImage img', null, 'src');
    const albumCover = isWebarchive()
      ? smallCover
      : getTextFromTag('a.popupImage', null, 'href');
    const albumExtraArtists: ArtistCredit[] = [];
    const about = getManyTextFromTags('.tralbum-about', null, true);
    const credits = getManyTextFromTags('.tralbum-credits', null, true);
    // Before the credits of the text: a compiler named there would replace the artist of the page
    const rawArtist = isWebarchive()
      // Older snapshots expose the artist as schema.org microdata; newer snapshots mirror the
      // live layout, so fall back to the same `#name-section` heading the live branch reads.
      // The snapshots of 2011 have neither
      ? getTextFromTag('[itemtype*="MusicGroup"] meta[itemprop="name"]', null, 'content') || getTextFromTag('#name-section [itemprop="byArtist"]') || getTextFromTag('#name-section h3 > span:last-of-type') || getTextFromTag('#trackInfoInner dl h3 > a:last-of-type')
      : getTextFromTag('#name-section [itemprop="byArtist"]') || getTextFromTag('#name-section h3 > span:last-of-type') || getTextFromTag('#band-name-location .title');
    const albumArtists = normalizeMainArtists(rawArtist, albumExtraArtists);

    about.flatMap(text => text.split(/\r?\n/)).forEach(line => extractTextCredits(line, albumExtraArtists, true));
    credits.flatMap(text => text.split(/\r?\n/)).forEach(line => extractTextCredits(line, albumExtraArtists));

    const { title: rawTitle, number: titleNumber } = splitReleaseTitle(getTextFromTag(TITLE_SELECTOR), rawArtist);
    // A number in place of the title keeps its capitals
    const isNumberTitle = rawTitle === titleNumber;
    const albumTitle = isNumberTitle ? rawTitle : normalizeAlbumTitle(rawTitle, albumExtraArtists);
    let albumTracks: TrackData[] = Array.from(document.querySelectorAll('#track_table .track_row_view')).map((track, index) => {
      const trackPosition = `${index + 1}`;
      const trackExtraArtists: ArtistCredit[] = [];
      const { artists: trackArtists, title: trackTitle, bpm: trackBpm, isBonus } = splitArtistTitle(getTextFromTag('.title > span, .title > a', track), albumArtists, trackExtraArtists);
      const trackDuration = normalizeDuration(getTextFromTag('.time', track));

      return {
        pos: trackPosition,
        extraartists: trackExtraArtists,
        artists: trackArtists,
        title: trackTitle,
        duration: trackDuration,
        bpm: trackBpm,
        isBonus,
      };
    });

    if (albumTracks.length === 0 && rawTitle) {
      const trackExtraArtists: ArtistCredit[] = [];
      const { artists: trackArtists, title: trackTitle, bpm: trackBpm, isBonus } = splitArtistTitle(rawTitle, albumArtists, trackExtraArtists);
      const trackDuration = extractSingleTrackDuration();

      albumTracks = [
        {
          pos: '1',
          extraartists: trackExtraArtists,
          artists: trackArtists,
          title: isNumberTitle ? albumTitle : trackTitle,
          duration: trackDuration,
          bpm: trackBpm,
          isBonus,
        },
      ];
    }

    const location = document.querySelector('#band-name-location');
    const accountName = location ? getTextFromTag('.title', location) : null;
    // A label may have its page under the one of a shop
    const isLabelAccount = accountName !== null && LABEL_NAME_PATTERN.test(accountName) && accountName.toLowerCase() !== rawArtist?.toLowerCase();
    // On the page of an artist of a label the account name is the artist
    let albumLabel = (isLabelAccount ? null : extractLinkedLabel()) || accountName;
    const aboutItems = about.flatMap(credit => credit.split(/\r?\n/).map(line => cleanString(line)).filter(Boolean) as string[]);
    const creditItems = credits.flatMap(credit => credit.split(/\r?\n/).map(line => cleanString(line)).filter(Boolean) as string[]);
    const combinedItems = [...aboutItems, ...creditItems];

    if (!albumLabel) {
      albumLabel = extractLabelName(combinedItems);
    }

    if (!albumLabel) {
      albumLabel = getTextFromTag('[itemprop="publisher"]');
    }

    const labelNumber = titleNumber || extractCatalogNumber(combinedItems) || (albumLabel ? extractLabelLineNumber(combinedItems, albumLabel) : null);
    const releaseText = isWebarchive()
      // Newer snapshots keep the "released ..." line in `.tralbum-credits` (matched first, since the
      // generic `.tralbumData` class also tags the dateless `.tralbum-about` block); older snapshots
      // only carry `.tralbumData`, where the description may come first, so prefer the one with the date line
      ? getTextFromTag('.tralbum-credits') || getManyTextFromTags('.tralbumData').find(text => RELEASE_DATE_PATTERN.test(text)) || getTextFromTag('.tralbumData')
      : getTextFromTag('.tralbum-credits');
    // The credits may name other dates, e.g. of the recording
    let albumReleased = normalizeReleaseDate(releaseText?.match(RELEASE_DATE_PATTERN)?.[1] ?? releaseText);

    // Discard release dates before Bandcamp's September 2008 launch: they are unreliable
    if (albumReleased) {
      const dateParts = albumReleased.split('-');
      const year = Number.parseInt(dateParts[0], 10);
      const month = dateParts[1] ? Number.parseInt(dateParts[1], 10) : 0;
      const isOldYear = year < 2008;
      const isOldMonth = year === 2008 && month < 9;
      const isPre2008 = isOldYear || isOldMonth;

      if (isPre2008) {
        albumReleased = null;
      }
    }

    return {
      thumb: smallCover,
      cover: albumCover,
      extraartists: albumExtraArtists,
      // The page of a label names it as the artist of a compilation
      artists: replaceCompilationArtist(albumArtists, albumTracks),
      title: albumTitle,
      rawTitle,
      label: albumLabel,
      number: labelNumber,
      released: albumReleased,
      is24Bit: is24BitText(getTextFromTag('.audio-quality')),
      tracks: albumTracks,
    };
  },
};
