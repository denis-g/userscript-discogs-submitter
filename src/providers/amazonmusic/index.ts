import type { ArtistCredit, ReleaseData, StoreAdapter } from '@/types';
import { creditListedRemixers, normalizeArtists, normalizeMainArtists, removeReleaseGuests } from '@/domain/normalizers/artists';
import { normalizeReleaseDate } from '@/domain/normalizers/date';
import { normalizeDuration } from '@/domain/normalizers/duration';
import { isBonusTrack, normalizeAlbumTitle, normalizeTitle } from '@/domain/normalizers/titles';
import { getManyTextFromTags, getTextFromTag } from '@/utils/dom';
import { isWebarchive, matchUrls } from '@/utils/url';

/** The element of the previous layout whose attributes hold the data of the album; a placeholder has none. */
const HEADER_SELECTOR = 'music-detail-header[headline]';
/** The row of a track in the current layout. */
const TRACK_SELECTOR = '[data-testid="ListItem,album-descriptive-row-item"]';
/** The row of a track in the previous layout. */
const PREVIOUS_TRACK_SELECTOR = 'music-text-row';
/** The row of a track in the oldest layout, a table. */
const OLDEST_TRACK_SELECTOR = 'tr.albumDetailsListItem';
/** The start of a copyright line; an old album has letters for the signs: "(C) 2004 Label Name". */
const COPYRIGHT_PATTERN = /^\s*(?:[℗©]|\([CP]\)\s*\d{4}\b)/i;

/**
 * Takes the label name out of the copyright line: without the signs and years in front
 * (`℗ 2023 © 2023 Label Name`), the second notice and the license behind it. The name itself may
 * start with a digit.
 *
 * @param copyright - The copyright line of the album.
 * @returns The label name, or null when the page has no such line.
 */
function stripCopyright(copyright: string | null): string | null {
  return copyright
    ?.replace(/\([CP]\)(?=\s*\d{4}\b)/gi, '©')
    .replace(/^(?:[℗©\s]+(?:\d{4}\b[\s:]*)?)+/, '')
    .replace(/[℗©].*|,?\s+under\s+(?:an?\s+)?(?:exclusive\s+)?licen[cs]e\b.*/is, '')
    .trim() ?? null;
}

/**
 * Parses the current layout of `music.amazon.*`, whose only stable hooks are the `data-testid` and
 * `aria-label` attributes.
 *
 * @returns The release data.
 */
function parseCurrentLayout(): ReleaseData {
  const albumThumb = getTextFromTag('[data-testid="Tile_ImageBackground"] img', null, 'src');
  const albumExtraArtists: ArtistCredit[] = [];
  const albumArtists = normalizeMainArtists(getTextFromTag('[data-testid="PageHeaderMetadata_Primary"]'), albumExtraArtists);
  const rawAlbumTitle = getTextFromTag('[data-testid="PageHeaderMetadata_Headline"]');
  const albumTitle = normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists);
  const copyright = Array.from(document.querySelectorAll('div'))
    .find(element => element.children.length === 0 && COPYRIGHT_PATTERN.test(element.textContent));
  const albumTracks = Array.from(document.querySelectorAll(TRACK_SELECTOR)).map((track, index) => {
    const trackExtraArtists: ArtistCredit[] = [];
    // The row names the artist only when it differs from the album artist
    const trackArtistNames = getManyTextFromTags('a[href*="/artists/"]', track);
    const trackArtists = normalizeArtists(trackArtistNames.length > 0 ? trackArtistNames : albumArtists.map(artist => artist.name), trackExtraArtists);
    const rawTrackTitle = track.getAttribute('aria-label');
    const trackTitle = normalizeTitle(rawTrackTitle, trackExtraArtists);
    // The duration comes after the title, which may look like a duration too
    const trackDuration = Array.from(track.querySelectorAll('[aria-label]'), element => element.getAttribute('aria-label') || '')
      .findLast(label => /^\d+(?::\d{2})+$/.test(label));

    return {
      pos: `${index + 1}`,
      extraartists: trackExtraArtists,
      artists: trackArtists,
      title: trackTitle,
      duration: normalizeDuration(trackDuration),
      isBonus: isBonusTrack(rawTrackTitle),
    };
  });

  return {
    thumb: albumThumb,
    // Without the size suffix (`._UR256,256_`) the image server returns the original image
    cover: albumThumb?.replace(/\._[^/]*_(?=\.\w+$)/, '') ?? null,
    extraartists: albumExtraArtists,
    artists: albumArtists,
    title: albumTitle,
    rawTitle: rawAlbumTitle,
    label: stripCopyright(copyright?.textContent ?? null),
    released: normalizeReleaseDate(getTextFromTag('[data-testid="PageHeaderMetadata_TertiaryBox_ReleaseDate"]')),
    tracks: albumTracks,
  };
}

/**
 * Parses the previous layout, built from `music-*` elements; the player on `www.amazon.*` still has it.
 * The archived pages of 2022 - 2024 have no `#main_content` around it.
 *
 * @returns The release data.
 */
function parsePreviousLayout(): ReleaseData {
  const context = document.querySelector('#main_content') ?? document;
  const albumCover = getTextFromTag(HEADER_SELECTOR, context, 'image-src');
  const albumExtraArtists: ArtistCredit[] = [];
  const albumArtists = normalizeMainArtists(getTextFromTag(HEADER_SELECTOR, context, 'primary-text'), albumExtraArtists);
  const rawAlbumTitle = getTextFromTag(HEADER_SELECTOR, context, 'headline');
  const albumTitle = normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists);
  const albumLabel = stripCopyright(getManyTextFromTags('.music-tertiary-text', context).find(text => COPYRIGHT_PATTERN.test(text)) ?? null);
  let albumReleased = getTextFromTag(HEADER_SELECTOR, context, 'tertiary-text');

  if (albumReleased) {
    // Text format: 2 SONGS • 8 MINUTES • APR 19 2024
    const dateParts = albumReleased.split('•');

    albumReleased = normalizeReleaseDate(dateParts[dateParts.length - 1].trim());
  }

  const tracklistContainer = context.querySelector('music-container');
  const tracklistRows = (tracklistContainer?.shadowRoot ?? tracklistContainer)?.querySelectorAll(PREVIOUS_TRACK_SELECTOR) || [];
  const albumTracks = Array.from(tracklistRows).map((track: Element, index: number) => {
    const trackPosition = `${index + 1}`;
    const trackExtraArtists: ArtistCredit[] = [];
    const trackArtists = normalizeArtists(getTextFromTag('.col3 > music-link', track, 'title') || albumArtists.map(artist => artist.name), trackExtraArtists);
    // The link alone: next to it stands the mark `E` of an explicit track
    const rawTrackTitle = getTextFromTag('.col1 > music-link a', track) ?? getTextFromTag('.col1 > music-link', track);
    const trackTitle = normalizeTitle(rawTrackTitle, trackExtraArtists);
    const trackDuration = normalizeDuration(getTextFromTag('.col4 > music-link', track, 'title'));

    return {
      pos: trackPosition,
      extraartists: trackExtraArtists,
      artists: trackArtists,
      title: trackTitle,
      duration: trackDuration,
      isBonus: isBonusTrack(rawTrackTitle),
    };
  });

  return {
    thumb: albumCover,
    cover: albumCover,
    extraartists: albumExtraArtists,
    artists: albumArtists,
    title: albumTitle,
    rawTitle: rawAlbumTitle,
    label: albumLabel,
    released: albumReleased,
    tracks: albumTracks,
  };
}

/**
 * Parses the oldest layout, a table of tracks, which only the Web Archive still has (2019 - 2024).
 *
 * @returns The release data.
 */
function parseOldestLayout(): ReleaseData {
  // The archive keeps the image in this size only
  const albumCover = getTextFromTag('.albumArtWrapper img', null, 'src');
  const albumExtraArtists: ArtistCredit[] = [];
  const albumArtists = normalizeMainArtists(getTextFromTag('.artistLink'), albumExtraArtists);
  const rawAlbumTitle = getTextFromTag('.viewTitle');

  return {
    thumb: albumCover,
    cover: albumCover,
    extraartists: albumExtraArtists,
    artists: albumArtists,
    title: normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists),
    rawTitle: rawAlbumTitle,
    label: stripCopyright(getTextFromTag('.copyrightContent')),
    // Text format: Released on January 1, 1991
    released: normalizeReleaseDate(getTextFromTag('.releaseDate')?.replace(/^Released on\s+/i, '')),
    tracks: Array.from(document.querySelectorAll(OLDEST_TRACK_SELECTOR), (track, index) => {
      const trackExtraArtists: ArtistCredit[] = [];
      // The row names the artist only when it differs from the album artist
      const trackArtists = normalizeArtists(getTextFromTag('.title .artist', track) ?? albumArtists.map(artist => artist.name), trackExtraArtists);
      const rawTrackTitle = getTextFromTag('.title', track, 'title');

      return {
        pos: `${index + 1}`,
        extraartists: trackExtraArtists,
        artists: trackArtists,
        title: normalizeTitle(rawTrackTitle, trackExtraArtists),
        duration: normalizeDuration(getTextFromTag('.listViewDuration', track)),
        isBonus: isBonusTrack(rawTrackTitle),
      };
    }),
  };
}

/**
 * Parses the page with the parser of its layout.
 *
 * @returns The release data.
 */
function parsePage(): ReleaseData {
  if (document.querySelector(OLDEST_TRACK_SELECTOR)) {
    return parseOldestLayout();
  }

  return document.querySelector('music-detail-header') ? parsePreviousLayout() : parseCurrentLayout();
}

/**
 * Adapter configuration for the Amazon Music digital store.
 */
export const amazonmusic: StoreAdapter = {
  id: 'amazonmusic',
  test: matchUrls(
    'https://music.amazon.*/albums/*',
    'https://www.amazon.*/music/player/albums/*',
    // The archived URL may have no scheme, so the wildcard takes it
    'https://web.archive.org/web/*/*music.amazon.*/albums/*',
    'https://web.archive.org/web/*/*amazon.*/music/player/albums/*',
  ),
  // The calendar of the archive has the address of a release too
  hasRelease: () => !isWebarchive() || document.querySelector(`${TRACK_SELECTOR}, ${PREVIOUS_TRACK_SELECTOR}, ${OLDEST_TRACK_SELECTOR}`) !== null,
  supports: {
    formats: ['MP3'],
  },
  parse: async () => {
    const release = parsePage();

    if (!release.title || release.tracks.length === 0) {
      throw new Error('No album found on the page. Wait until it is loaded and try again.');
    }

    // The store lists the remixers among the artists
    const tracks = release.tracks.map(track => ({ ...track, artists: creditListedRemixers(track.artists, track.title, track.extraartists) }));

    return { ...release, tracks, artists: removeReleaseGuests(release.artists, tracks) };
  },
};
