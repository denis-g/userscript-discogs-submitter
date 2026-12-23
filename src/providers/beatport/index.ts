import type { BeatportRelease, BeatportReleaseData, BeatportTrack } from './types';
import type { ArtistCredit, StoreAdapter } from '@/types';
import { normalizeArtists, normalizeMainArtists } from '@/domain/normalizers/artists';
import { normalizeTitle } from '@/domain/normalizers/titles';
import { networkRequest } from '@/libs/network';

/**
 * Matches a release page (`/release/<slug>/<id>`, with an optional locale prefix) and captures its ID.
 * Track, artist, and label paths end with an ID too, but the API would resolve it to an unrelated release.
 */
const RELEASE_URL_PATTERN = /^https:\/\/(?:[^/]+\.)?beatport\.com(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/release\/[^/]+\/(\d+)\/?(?:[?#].*)?$/i;

/**
 * Fetches required tokens and loads store metadata arrays via API endpoints.
 *
 * @returns Parsed JSON with combined meta and tracks payload.
 * @throws {Error} When the release ID cannot be extracted from the URL.
 * @throws {Error} When the anonymous access token request fails.
 */
async function getData(): Promise<BeatportReleaseData> {
  const releaseId = unsafeWindow.location.href.match(RELEASE_URL_PATTERN)?.[1];

  if (!releaseId) {
    throw new Error('This is not a Beatport release page. Open a release and try again.');
  }

  const accessTokenResponse = await networkRequest<{ access_token: string }>({
    url: `https://www.beatport.com/api/auth/refresh-anon-token`,
    method: 'POST',
    responseType: 'json',
  });
  const accessToken = accessTokenResponse.access_token;

  if (!accessToken) {
    throw new Error('Beatport access token not found');
  }

  const [meta, tracksResponse] = await Promise.all([
    networkRequest<BeatportRelease>({
      url: `https://api.beatport.com/v4/catalog/releases/${releaseId}`,
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      responseType: 'json',
    }),
    networkRequest<{ results: BeatportTrack[] }>({
      url: `https://api.beatport.com/v4/catalog/releases/${releaseId}/tracks?per_page=100`,
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      responseType: 'json',
    }),
  ]);
  const tracks = tracksResponse.results;

  return { ...meta, tracks };
}

/**
 * Adapter configuration for the Beatport digital store.
 * @type {StoreAdapter}
 */
export const beatport: StoreAdapter = {
  id: 'beatport',
  test: url => RELEASE_URL_PATTERN.test(url),
  supports: {
    formats: ['WAV', 'FLAC', 'AIFF', 'MP3'],
  },
  parse: async () => {
    const data = await getData();
    const smallCover = data.image.dynamic_uri?.replace('{w}', '350')?.replace('{h}', '350');
    const albumCover = data.image.uri;
    const albumExtraArtists: ArtistCredit[] = [];
    const albumArtists = normalizeMainArtists(data.artists.map(artist => artist.name), albumExtraArtists);
    const albumTitle = normalizeTitle(data.name, albumExtraArtists);
    const albumLabel = data.label.name;
    const labelNumber = data.catalog_number;
    const albumReleased = data.publish_date;
    const albumTracks = data.tracks.map((track, index) => {
      const trackPosition = `${index + 1}`;
      const trackExtraArtists: ArtistCredit[] = [];
      let trackArtists = normalizeArtists(track.artists.map(artist => artist.name), trackExtraArtists);
      const trackTitle = normalizeTitle(track.mix_name !== '' ? `${track.name} (${track.mix_name})` : track.name, trackExtraArtists);

      if (trackExtraArtists.length > 0) {
        const extraArtistNames = new Set(trackExtraArtists.map(extraArtist => extraArtist.name.toLowerCase()));
        const filteredArtists = trackArtists.filter(trackArtist => !extraArtistNames.has(trackArtist.name.toLowerCase()));

        if (filteredArtists.length > 0) {
          trackArtists = filteredArtists;
          trackArtists[trackArtists.length - 1].join = ',';
        }
      }

      const trackDuration = track.length;
      const trackBpm = track.bpm;

      return {
        pos: trackPosition,
        extraartists: trackExtraArtists,
        artists: trackArtists,
        title: trackTitle,
        duration: trackDuration,
        bpm: trackBpm,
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
      number: labelNumber,
      tracks: albumTracks,
    };
  },
};
