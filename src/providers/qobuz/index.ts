import type { QobuzProduct } from './types';
import type { ArtistCredit, StoreAdapter, TrackData } from '@/types';
import { LOG_PREFIX, VARIOUS_ARTIST_NAME } from '@/config';
import { normalizeArtists, normalizeMainArtists } from '@/domain/normalizers/artists';
import { normalizeDuration } from '@/domain/normalizers/duration';
import { is24BitText } from '@/domain/normalizers/format';
import { normalizeAlbumTitle, normalizeTitle } from '@/domain/normalizers/titles';
import { getTextFromTag } from '@/utils/dom';
import { matchUrls } from '@/utils/url';

/**
 * Checks whether the row of a track names only its remixers.
 *
 * @param track - The parsed track.
 * @returns True when every artist of the track is credited as its remixer.
 */
function hasOnlyRemixers(track: TrackData): boolean {
  return track.artists.every(({ name }) => track.extraartists.some(credit => credit.role === 'Remix' && credit.name.toLowerCase() === name.toLowerCase()));
}

/**
 * Scrapes metadata directly from JSON-LD schema injected in the DOM.
 *
 * @returns The parsed structured data or null.
 */
function getData(): QobuzProduct | null {
  const scripts = document.querySelectorAll('script[type="application/ld+json"]');
  let data: QobuzProduct | null = null;

  Array.from(scripts).some((script) => {
    try {
      const jsonData: QobuzProduct = JSON.parse(script.textContent || '{}');

      if (jsonData['@type'] === 'Product') {
        data = jsonData;

        return true;
      }
    }
    catch {
      return false;
    }

    return false;
  });

  return data;
}

/**
 * Finds the rows of the tracks loaded so far.
 *
 * @returns The rows in the order of the page.
 */
function getTrackItems(): Element[] {
  return Array.from(document.querySelectorAll('#playerTracks > .player__item'));
}

/**
 * Reads the number of tracks the album has.
 *
 * @returns The number of tracks, or 0 when the page does not tell it.
 */
function getTrackCount(): number {
  return Number(getTextFromTag('#playerTracks', null, 'data-nbtracks')) || 0;
}

/**
 * Asks the page for the next tracks: with its button "See more", or its loader function when it has none.
 */
function requestMoreTracks(): void {
  const button = document.querySelector<HTMLElement>('.player-more__button');

  if (button) {
    button.click();
  }
  else {
    (unsafeWindow as typeof unsafeWindow & { infiniteScroll: (path: string) => void }).infiniteScroll('/v4/ajax/album/load-tracks');
  }
}

/**
 * Waits until the page adds rows to the track list, for 10 seconds at most.
 *
 * @param loaded - The number of rows before the request.
 */
async function waitForMoreTracks(loaded: number): Promise<void> {
  for (let attempt = 0; attempt < 100 && getTrackItems().length <= loaded; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 100));
  }
}

/**
 * Adapter configuration for the Qobuz digital store.
 */
export const qobuz: StoreAdapter = {
  id: 'qobuz',
  test: matchUrls(
    'https://www.qobuz.com/*/album/*',
  ),
  supports: {
    formats: ['WAV', 'FLAC', 'AIFF', 'MP3'],
  },
  beforeParse: async () => {
    // The page shows 50 tracks and adds 50 more per request. A failure is left to `parse`, which
    // refuses an incomplete list
    try {
      let loaded = -1;

      while (getTrackItems().length < getTrackCount() && getTrackItems().length > loaded) {
        loaded = getTrackItems().length;
        requestMoreTracks();
        await waitForMoreTracks(loaded);
      }
    }
    catch (error) {
      console.warn(`${LOG_PREFIX} Qobuz did not load more tracks:`, error);
    }
  },
  parse: async () => {
    const trackItems = getTrackItems();

    if (trackItems.length < getTrackCount()) {
      throw new Error(`Only ${trackItems.length} of ${getTrackCount()} tracks are loaded. Click "See more" below the tracks until all are shown and try again.`);
    }

    const data = getData();
    const smallCover = getTextFromTag('.album-cover__image', null, 'src');
    const albumCover = smallCover?.replace(/_\d+(\.[a-z0-9]+)$/i, '_max$1') || null;
    const albumExtraArtists: ArtistCredit[] = [];
    const albumArtists = normalizeMainArtists(getTextFromTag('.album-meta__title .artist-name'), albumExtraArtists);
    const albumTitle = normalizeAlbumTitle(getTextFromTag('.album-meta__title .album-title'), albumExtraArtists);
    const albumLabel = getTextFromTag('.album-meta__item a[href*="/label/"]');
    const albumReleased = data?.releaseDate || null;
    const albumTracks = trackItems.map((track: Element, index: number) => {
      const artistRow = getTextFromTag('.track__item--artist', track);
      const trackPosition = `${index + 1}`;
      const trackExtraArtists: ArtistCredit[] = [];
      const trackArtists = artistRow ? normalizeArtists([artistRow], trackExtraArtists) : albumArtists;
      const trackTitle = normalizeTitle(getTextFromTag('.track__item--name', track), trackExtraArtists);
      const trackDuration = normalizeDuration(getTextFromTag('.track__item--duration', track));

      return {
        pos: trackPosition,
        extraartists: trackExtraArtists,
        artists: trackArtists,
        title: trackTitle,
        duration: trackDuration,
      };
    });
    const toKey = (name: string) => name.toLowerCase().replace(/^the /, '');
    const albumArtistNames = new Set(albumArtists.map(({ name }) => toKey(name)));
    // A mix or a compilation under one name: its tracks are by other artists. One named in the title made that version
    const hasOtherPerformers = albumTracks.some(({ artists, title }) =>
      !artists.some(({ name }) => albumArtistNames.has(toKey(name)) || title.toLowerCase().includes(name.toLowerCase())));

    // The row of a remix may name only the remixer
    if (albumArtists[0]?.name !== VARIOUS_ARTIST_NAME && !hasOtherPerformers) {
      for (const track of albumTracks.filter(hasOnlyRemixers)) {
        track.artists = albumArtists;
      }
    }

    return {
      thumb: smallCover,
      cover: albumCover,
      extraartists: albumExtraArtists,
      artists: albumArtists,
      title: albumTitle,
      label: albumLabel,
      released: albumReleased,
      is24Bit: is24BitText(getTextFromTag('.album-meta .album-quality')),
      tracks: albumTracks,
    };
  },
};
