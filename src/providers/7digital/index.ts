import type { SevenDigitalTrack } from './types';
import type { ArtistCredit, StoreAdapter } from '@/types';
import { normalizeArtists, normalizeMainArtists } from '@/domain/normalizers/artists';
import { normalizeReleaseDate } from '@/domain/normalizers/date';
import { normalizeDuration } from '@/domain/normalizers/duration';
import { normalizeAlbumTitle, normalizeTitle } from '@/domain/normalizers/titles';
import { networkRequest } from '@/libs/network';
import { getTextFromTag } from '@/utils/dom';
import { matchUrls } from '@/utils/url';

/**
 * Fetches track details array from 7digital API.
 *
 * @returns Array of parsed track items.
 */
async function getData(): Promise<SevenDigitalTrack[]> {
  const releaseId = getTextFromTag('.release-info', null, 'data-releaseid');

  if (!releaseId) {
    throw new Error(`[Discogs Submitter] Release ID not found`);
  }

  const response = await networkRequest<{ tracks: SevenDigitalTrack[] }>({
    url: `https://api.7digital.com/1.2/release/tracks?releaseid=${releaseId}&pagesize=100&imagesize=800&usageTypes=download&oauth_consumer_key=7digital.com`,
    headers: {
      Accept: 'application/json',
    },
    responseType: 'json',
  });

  return response.tracks;
}

/**
 * Adds the version to the track title. Many titles already have it: `Track (Artist Remix)` with the
 * version `Artist Remix`.
 *
 * @param track - The track of the API.
 */
function getFullTitle(track: SevenDigitalTrack): string {
  const { title, version } = track;
  const hasVersion = !version || [`(${version})`, `[${version}]`].some(part => title.toLowerCase().includes(part.toLowerCase()));

  return hasVersion ? title : `${title} (${version})`;
}

/**
 * Reads the release date of the page. The store of the USA writes the month first (`11/08/2019`),
 * the one of the UK the day (`08/11/2019`).
 */
function getReleaseDate(): string | null {
  const date = getTextFromTag('.release-data-label + .release-data-info');

  return location.hostname === 'us.7digital.com' ? date?.replace(/^(\d+)\/(\d+)\//, '$2/$1/') ?? null : date;
}

/**
 * Adapter configuration for the 7digital store.
 * @type {StoreAdapter}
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
    const smallCover = data[0].release.image?.replace('_800', '_350');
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
      tracks: albumTracks,
    };
  },
};
