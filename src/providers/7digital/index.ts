import type { SevenDigitalTrack } from './types';
import type { ArtistCredit, StoreAdapter } from '@/types';
import { normalizeArtists, normalizeMainArtists } from '@/domain/normalizers/artists';
import { normalizeReleaseDate } from '@/domain/normalizers/date';
import { normalizeDuration } from '@/domain/normalizers/duration';
import { is24BitText } from '@/domain/normalizers/format';
import { normalizeAlbumTitle, normalizeTitle } from '@/domain/normalizers/titles';
import { networkRequest } from '@/libs/network';
import { getManyTextFromTags, getTextFromTag } from '@/utils/dom';
import { matchUrls } from '@/utils/url';

/** The size of the cover asked from the API, also a part of the image address it returns. */
const COVER_SIZE = 800;
/** The size of the cover shown in the widget. */
const THUMB_SIZE = 350;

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

  if (!tracks?.length) {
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
  const { title, version } = track;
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
  const date = getTextFromTag('.release-data-label + .release-data-info');

  return location.hostname === 'us.7digital.com' ? date?.replace(/^(\d+)\/(\d+)\//, '$2/$1/') ?? null : date;
}

/**
 * Adapter configuration for the 7digital store.
 */
export const sevendigital: StoreAdapter = {
  id: '7digital',
  test: matchUrls(
    'https://*.7digital.com/artist/*/release/*',
  ),
  supports: {
    formats: ['FLAC', 'MP3'],
  },
  parse: async () => {
    const data = await getData();
    const smallCover = data[0].release.image?.replace(`_${COVER_SIZE}`, `_${THUMB_SIZE}`);
    const albumCover = data[0].release.image;
    const albumExtraArtists: ArtistCredit[] = [];
    const albumArtists = normalizeMainArtists([data[0].release.artist.name], albumExtraArtists);
    const albumTitle = normalizeAlbumTitle(data[0].release.title, albumExtraArtists);
    const albumLabel = data[0].release.label.name;
    const albumReleased = normalizeReleaseDate(getReleaseDate());
    const albumTracks = data.map((track, index) => {
      const trackPosition = `${index + 1}`;
      const trackExtraArtists: ArtistCredit[] = [];
      const trackArtists = normalizeArtists(track.artist.name, trackExtraArtists);
      const trackTitle = normalizeTitle(getFullTitle(track), trackExtraArtists);
      const trackDuration = normalizeDuration(track.duration);

      return {
        pos: trackPosition,
        extraartists: trackExtraArtists,
        artists: trackArtists,
        title: trackTitle,
        duration: trackDuration,
      };
    });

    return {
      thumb: smallCover,
      cover: albumCover,
      extraartists: albumExtraArtists,
      artists: albumArtists,
      title: albumTitle,
      label: albumLabel,
      released: albumReleased,
      is24Bit: getManyTextFromTags('.release-info .release-format-label').some(is24BitText),
      tracks: albumTracks,
    };
  },
};
