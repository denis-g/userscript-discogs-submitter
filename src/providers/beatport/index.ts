import type { BeatportArtist, BeatportRelease, BeatportReleaseData, BeatportTrack, BeatportTracksPage } from './types';
import type { ArtistCredit, StoreAdapter } from '@/types';
import { VARIOUS_ARTIST_NAME } from '@/config';
import { extractExtraArtists, normalizeMainArtists, removeReleaseGuests } from '@/domain/normalizers/artists';
import { normalizeAlbumTitle, normalizeTitle } from '@/domain/normalizers/titles';
import { networkRequest } from '@/libs/network';
import { capitalizeString, cleanString } from '@/utils/string';

/**
 * Matches a release page (`/release/<slug>/<id>`, with an optional locale prefix) and captures its ID.
 * Track, artist, and label paths end with an ID too, but the API would resolve it to an unrelated release.
 */
const RELEASE_URL_PATTERN = /^https:\/\/(?:[^/]+\.)?beatport\.com(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/release\/[^/]+\/(\d+)\/?(?:[?#].*)?$/i;
/** The releases of the store's API. */
const RELEASES_API_URL = 'https://api.beatport.com/v4/catalog/releases';
/** The width and height of the cover shown in the widget. */
const THUMB_SIZE = '350';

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
    url: 'https://www.beatport.com/api/auth/refresh-anon-token',
    method: 'POST',
    responseType: 'json',
  });
  const accessToken = accessTokenResponse.access_token;

  if (!accessToken) {
    throw new Error('Beatport access token not found');
  }

  const [meta, tracks] = await Promise.all([
    networkRequest<BeatportRelease>({
      url: `${RELEASES_API_URL}/${releaseId}`,
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      responseType: 'json',
    }),
    getTracks(releaseId, accessToken),
  ]);

  return { ...meta, tracks };
}

/**
 * Loads the whole track list. The API returns at most 100 tracks a page.
 *
 * @param releaseId - The ID of the release.
 * @param accessToken - The anonymous access token.
 * @returns The tracks of all pages.
 */
async function getTracks(releaseId: string, accessToken: string): Promise<BeatportTrack[]> {
  const tracks: BeatportTrack[] = [];
  let hasNext = true;

  for (let page = 1; hasNext; page++) {
    const { results, next } = await networkRequest<BeatportTracksPage>({
      url: `${RELEASES_API_URL}/${releaseId}/tracks?per_page=100&page=${page}`,
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      responseType: 'json',
    });

    tracks.push(...results);
    hasNext = Boolean(next);
  }

  return tracks;
}

/**
 * Turns the artists of the API into credits. Each entry is one artist, so a joiner inside a name
 * (`Above & Beyond`) does not split it.
 *
 * @param artists - The artists of a release or a track.
 * @param extraArtists - Array to collect the credits found inside the names.
 * @returns The credits without the empty names.
 */
function toCredits(artists: BeatportArtist[], extraArtists: ArtistCredit[]): ArtistCredit[] {
  return artists
    .map(artist => ({ name: capitalizeString(extractExtraArtists(cleanString(artist.name) ?? '', extraArtists)), join: ',' }))
    .filter(artist => artist.name);
}

/**
 * Checks whether the remixers are only the performers again: labels also fill the list for a version
 * that nobody remixed (`Extended Mix`).
 *
 * @param mixName - The name of the version.
 * @param artists - The artists of the track.
 * @param remixers - The remixers the store lists for the track.
 * @returns True when nobody else made the version.
 */
function isOwnVersion(mixName: string, artists: ArtistCredit[], remixers: ArtistCredit[]): boolean {
  const names = new Set(artists.map(({ name }) => name));

  return artists.length === remixers.length
    && remixers.every(({ name }) => names.has(name) && !mixName.toLowerCase().includes(name.toLowerCase()))
    && !/remix|rmx|rework/i.test(mixName);
}

/**
 * Adapter configuration for the Beatport digital store.
 */
export const beatport: StoreAdapter = {
  id: 'beatport',
  test: url => RELEASE_URL_PATTERN.test(url),
  supports: {
    formats: ['WAV', 'FLAC', 'AIFF', 'MP3'],
  },
  parse: async () => {
    const data = await getData();
    const smallCover = data.image.dynamic_uri?.replace('{w}', THUMB_SIZE).replace('{h}', THUMB_SIZE) ?? null;
    const albumCover = data.image.uri;
    const albumExtraArtists: ArtistCredit[] = [];
    const albumTitle = normalizeAlbumTitle(data.name, albumExtraArtists);
    const albumLabel = data.label.name;
    const labelNumber = data.catalog_number;
    const albumReleased = data.publish_date;
    const albumTracks = data.tracks.map((track, index) => {
      const trackPosition = `${index + 1}`;
      let trackExtraArtists: ArtistCredit[] = [];
      let trackArtists = toCredits(track.artists, trackExtraArtists);
      const trackTitle = normalizeTitle(track.mix_name !== '' ? `${track.name} (${track.mix_name})` : track.name, trackExtraArtists);
      const remixers = toCredits(track.remixers ?? [], trackExtraArtists);

      // The store's own list is exact where the mix name is not (`Club Remix`), but labels also fill it for originals
      if (remixers.length > 0 && !/^original\b/i.test(track.mix_name)) {
        trackExtraArtists = trackExtraArtists.filter(credit => credit.role !== 'Remix');

        if (!isOwnVersion(track.mix_name, trackArtists, remixers)) {
          trackExtraArtists.push(...remixers.map(({ name }) => ({ name, role: 'Remix' })));
        }
      }

      if (trackExtraArtists.length > 0) {
        const extraArtistNames = new Set(trackExtraArtists.map(extraArtist => extraArtist.name.toLowerCase()));
        const filteredArtists = trackArtists.filter(trackArtist => !extraArtistNames.has(trackArtist.name.toLowerCase()));

        if (filteredArtists.length > 0) {
          trackArtists = filteredArtists;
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
    // The store lists remixers and featured artists among those of the release; without them it may be no "Various"
    const releaseArtists = removeReleaseGuests(toCredits(data.artists, albumExtraArtists), albumTracks);
    // Without the credits: a compiler named in the title would come back instead of "Various"
    const mainArtists = normalizeMainArtists(releaseArtists.map(artist => artist.name));
    const albumArtists = mainArtists[0]?.name === VARIOUS_ARTIST_NAME ? mainArtists : releaseArtists;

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
