import type { ArtistCredit, ReleaseData, StoreAdapter, TrackData } from '@/types';
import { creditListedRemixers, normalizeArtists, normalizeMainArtists, removeReleaseGuests } from '@/domain/normalizers/artists';
import { normalizeReleaseDate } from '@/domain/normalizers/date';
import { normalizeDuration } from '@/domain/normalizers/duration';
import { normalizeAlbumTitle, normalizeTitle } from '@/domain/normalizers/titles';
import { getManyTextFromTags, getTextFromTag } from '@/utils/dom';
import { matchUrls } from '@/utils/url';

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
    ?.replace(/^(?:[℗©\s]+(?:\d{4}\b[\s:]*)?)+/, '')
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
  const albumTitle = normalizeAlbumTitle(getTextFromTag('[data-testid="PageHeaderMetadata_Headline"]'), albumExtraArtists);
  const copyright = Array.from(document.querySelectorAll('div'))
    .find(element => element.children.length === 0 && /^\s*[℗©]/.test(element.textContent));
  const albumTracks = Array.from(document.querySelectorAll('[data-testid="ListItem,album-descriptive-row-item"]')).map((track, index) => {
    const trackExtraArtists: ArtistCredit[] = [];
    // The row names the artist only when it differs from the album artist.
    const trackArtistNames = getManyTextFromTags('a[href*="/artists/"]', track);
    const trackArtists = normalizeArtists(trackArtistNames.length > 0 ? trackArtistNames : albumArtists.map(artist => artist.name), trackExtraArtists);
    const trackTitle = normalizeTitle(track.getAttribute('aria-label'), trackExtraArtists);
    // The duration comes after the title, which may look like a duration too.
    const trackDuration = Array.from(track.querySelectorAll('[aria-label]'), element => element.getAttribute('aria-label') || '')
      .findLast(label => /^\d+(?::\d{2})+$/.test(label));

    return {
      pos: `${index + 1}`,
      extraartists: trackExtraArtists,
      artists: trackArtists,
      title: trackTitle,
      duration: normalizeDuration(trackDuration),
    };
  });

  return {
    thumb: albumThumb,
    // Without the size suffix (`._UR256,256_`) the image server returns the original image.
    cover: albumThumb?.replace(/\._[^/]*_(?=\.\w+$)/, '') ?? null,
    extraartists: albumExtraArtists,
    artists: albumArtists,
    title: albumTitle,
    label: stripCopyright(copyright?.textContent ?? null),
    released: normalizeReleaseDate(getTextFromTag('[data-testid="PageHeaderMetadata_TertiaryBox_ReleaseDate"]')),
    tracks: albumTracks,
  };
}

/**
 * Parses the previous layout, built from `music-*` elements; the player on `www.amazon.*` still has it.
 *
 * @returns The release data.
 */
function parsePreviousLayout(): ReleaseData {
  const albumCover = getTextFromTag('#main_content music-detail-header', null, 'image-src');
  const albumExtraArtists: ArtistCredit[] = [];
  const albumArtists = normalizeMainArtists(getTextFromTag('#main_content music-detail-header', null, 'primary-text'), albumExtraArtists);
  const albumTitle = normalizeAlbumTitle(getTextFromTag('#main_content music-detail-header', null, 'headline'), albumExtraArtists);
  const albumLabel = stripCopyright(getTextFromTag('#main_content .music-tertiary-text'));
  let albumTracks: TrackData[] = [];
  let albumReleased = getTextFromTag('#main_content music-detail-header', null, 'tertiary-text');

  if (albumReleased) {
    // Text format: 2 SONGS • 8 MINUTES • APR 19 2024
    const dateParts = albumReleased.split('•');

    albumReleased = normalizeReleaseDate(dateParts[dateParts.length - 1].trim());
  }

  const tracklistContainer = document.querySelector('#main_content music-container');
  const tracklistRows = (tracklistContainer?.shadowRoot ?? tracklistContainer)?.querySelectorAll('music-text-row') || [];

  if (tracklistRows.length) {
    albumTracks = Array.from(tracklistRows).map((track: Element, index: number) => {
      const trackPosition = `${index + 1}`;
      const trackExtraArtists: ArtistCredit[] = [];
      const trackArtists = normalizeArtists(getTextFromTag('.col3 > music-link', track, 'title') || albumArtists.map(artist => artist.name), trackExtraArtists);
      const trackTitle = normalizeTitle(getTextFromTag('.col1 > music-link', track), trackExtraArtists);
      const trackDuration = normalizeDuration(getTextFromTag('.col4 > music-link', track, 'title'));

      return {
        pos: trackPosition,
        extraartists: trackExtraArtists,
        artists: trackArtists,
        title: trackTitle,
        duration: trackDuration,
      };
    });
  }

  return {
    thumb: albumCover,
    cover: albumCover,
    extraartists: albumExtraArtists,
    artists: albumArtists,
    title: albumTitle,
    label: albumLabel,
    released: albumReleased,
    tracks: albumTracks,
  };
}

/**
 * Adapter configuration for the Amazon Music digital store.
 * @type {StoreAdapter}
 */
export const amazonmusic: StoreAdapter = {
  id: 'amazonmusic',
  test: matchUrls(
    'https://music.amazon.*/albums/*',
    'https://www.amazon.*/music/player/albums/*',
  ),
  supports: {
    formats: ['MP3'],
  },
  parse: async () => {
    const release = document.querySelector('music-detail-header') ? parsePreviousLayout() : parseCurrentLayout();

    if (!release.title || release.tracks.length === 0) {
      throw new Error('No album found on the page. Wait until it is loaded and try again.');
    }

    // The store lists the remixers among the artists
    const tracks = release.tracks.map(track => ({ ...track, artists: creditListedRemixers(track.artists, track.title, track.extraartists) }));

    return { ...release, tracks, artists: removeReleaseGuests(release.artists, tracks) };
  },
};
