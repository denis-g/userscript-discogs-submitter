import type { SevenDigitalTrack } from './types';
import type { ArtistCredit, StoreAdapter } from '@/types';
import { normalizeArtists, normalizeMainArtists } from '@/domain/normalizers/artists';
import { normalizeReleaseDate } from '@/domain/normalizers/date';
import { normalizeDuration } from '@/domain/normalizers/duration';
import { is24BitText } from '@/domain/normalizers/format';
import { isBonusTrack, normalizeAlbumTitle, normalizeTitle } from '@/domain/normalizers/titles';
import { networkRequest } from '@/libs/network';
import { getManyTextFromTags, getTextFromTag } from '@/utils/dom';
import { isWebarchive, matchUrls } from '@/utils/url';

/** The size of the cover asked from the API, also a part of the image address it returns. */
const COVER_SIZE = 800;
/** The size of the cover shown in the widget. */
const THUMB_SIZE = 350;
/** The row of a track in the layout since 2016 and in the one of 2013. */
const PAGE_TRACK_SELECTOR = '.release-track, .tracklist tr[itemprop="tracks"]';

/**
 * Fetches the tracks of the release from the 7digital API. The API ignores `page` and `pagesize` and
 * always returns the whole release, also one of more than 200 tracks.
 *
 * @returns Array of parsed track items.
 * @throws {Error} When the page has no release ID.
 * @throws {Error} When the API returns no tracks.
 */
async function getData(): Promise<SevenDigitalTrack[]> {
  const releaseId = getTextFromTag('.release-info', null, 'data-releaseid');

  if (!releaseId) {
    throw new Error('Release ID not found on the page.');
  }

  const { tracks } = await networkRequest<{ tracks?: SevenDigitalTrack[] }>({
    url: `https://api.7digital.com/1.2/release/tracks?releaseid=${releaseId}&imagesize=${COVER_SIZE}&usageTypes=download&oauth_consumer_key=7digital.com`,
    headers: {
      Accept: 'application/json',
    },
    responseType: 'json',
  });
  // A digital booklet is listed among the tracks
  const audioTracks = tracks?.filter(({ type }) => !type || type === 'audio');

  if (!audioTracks?.length) {
    throw new Error('No tracks found for this release.');
  }

  return audioTracks;
}

/**
 * Reads the tracks from an archived page, as the API is not in the archive. The layout of 2013 has the
 * version of a track in its own element, the one since 2016 in the title.
 *
 * @returns The tracks in the shape of the API answer.
 * @throws {Error} When the page has no tracks.
 */
function getPageData(): SevenDigitalTrack[] {
  const artistName = getTextFromTag('.release-info-artist a, #release-artist') ?? '';
  const image = getTextFromTag('.release-packshot-image img, img[itemprop="image"]', null, 'src') ?? '';
  const release = {
    title: getTextFromTag('.release-info-title, #release-title') ?? '',
    artist: { name: artistName },
    label: { name: getTextFromTag('.release-label-info .release-data-info, .release-details .recordlabel') ?? '' },
    image: image.replace(/^\/\//, 'https://'),
  };
  const tracks = Array.from(document.querySelectorAll(PAGE_TRACK_SELECTOR), row => ({
    release,
    // The artist stands under the title: "by Artist Name"
    artist: { name: getTextFromTag('[data-artist]', row, 'data-artist') ?? getTextFromTag('.release-track-list-additional a', row) ?? artistName },
    title: getManyTextFromTags('.release-track-name p:not(.release-track-list-additional), .trackname a, .trackadditional', row).join(' '),
    duration: getTextFromTag('.release-track-time, .tracktime', row) ?? '',
  }));

  if (tracks.length === 0) {
    throw new Error('No tracks found for this release.');
  }

  return tracks;
}

/**
 * Adds the version to the track title. Many titles already have it: `Track (Artist Remix)` with the
 * version `Artist Remix`.
 *
 * @param track - The track of the API.
 * @returns The title with the version.
 */
function getFullTitle(track: SevenDigitalTrack): string {
  const { title } = track;
  // The title does not repeat the mark: `Track (Artist Remix)` with the version `Artist Remix [Explicit]`
  const version = track.version?.replace(/\s*\[explicit\]$/i, '');
  const hasVersion = !version || [`(${version})`, `[${version}]`].some(part => title.toLowerCase().includes(part.toLowerCase()));

  return hasVersion ? title : `${title} (${version})`;
}

/**
 * Reads the release date of the page. The store of the USA writes the month first (`11/08/2019`),
 * the one of the UK the day (`08/11/2019`).
 *
 * @returns The date with the day first, or null when the page has none.
 */
function getReleaseDate(): string | null {
  // In 2013: "Released 5/1/2001 on Label Name"
  const date = getTextFromTag('.release-data-label + .release-data-info') ?? getTextFromTag('.release-details li:has(.recordlabel)');

  // An archived address holds the one of the store
  return /\/us\.7digital\.com/.test(location.href) ? date?.replace(/(\d+)\/(\d+)\/(?=\d{4})/, '$2/$1/') ?? null : date;
}

/**
 * Adapter configuration for the 7digital store.
 */
export const sevendigital: StoreAdapter = {
  id: '7digital',
  test: matchUrls(
    'https://*.7digital.com/artist/*/release/*',
    // The archived URL may have no scheme, so the wildcard takes it
    'https://web.archive.org/web/*/*7digital.com*/artist/*/release/*',
  ),
  // The calendar of the archive has the address of a release too
  hasRelease: () => !isWebarchive() || document.querySelector(PAGE_TRACK_SELECTOR) !== null,
  supports: {
    formats: ['FLAC', 'MP3'],
  },
  parse: async () => {
    const data = isWebarchive() ? getPageData() : await getData();
    const smallCover = data[0].release.image?.replace(`_${COVER_SIZE}`, `_${THUMB_SIZE}`);
    const albumCover = data[0].release.image;
    const albumExtraArtists: ArtistCredit[] = [];
    const albumArtists = normalizeMainArtists([data[0].release.artist.name], albumExtraArtists);
    const rawAlbumTitle = data[0].release.title;
    const albumTitle = normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists);
    const albumLabel = data[0].release.label.name;
    const albumReleased = normalizeReleaseDate(getReleaseDate());
    const albumTracks = data.map((track, index) => {
      const trackPosition = `${index + 1}`;
      const trackExtraArtists: ArtistCredit[] = [];
      const trackArtists = normalizeArtists(track.artist.name, trackExtraArtists);
      const rawTrackTitle = getFullTitle(track);
      const trackTitle = normalizeTitle(rawTrackTitle, trackExtraArtists);
      const trackDuration = normalizeDuration(track.duration);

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
      thumb: smallCover,
      cover: albumCover,
      extraartists: albumExtraArtists,
      artists: albumArtists,
      title: albumTitle,
      rawTitle: rawAlbumTitle,
      label: albumLabel,
      released: albumReleased,
      is24Bit: getManyTextFromTags('.release-info .release-format-label, .release-info .package-info-type').some(is24BitText),
      tracks: albumTracks,
    };
  },
};
