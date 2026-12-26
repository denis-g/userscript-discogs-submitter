import type { QobuzProduct } from './types';
import type { ArtistCredit, StoreAdapter, TrackData } from '@/types';
import { LOG_PREFIX, VARIOUS_ARTIST_NAME } from '@/config';
import { normalizeArtists, normalizeMainArtists } from '@/domain/normalizers/artists';
import { normalizeReleaseDate } from '@/domain/normalizers/date';
import { normalizeDuration } from '@/domain/normalizers/duration';
import { is24BitText } from '@/domain/normalizers/format';
import { isBonusTrack, normalizeAlbumTitle, normalizeTitle } from '@/domain/normalizers/titles';
import { getTextFromTag } from '@/utils/dom';
import { isWebarchive, matchUrls } from '@/utils/url';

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
 * Finds the rows of the tracks loaded so far. The archive also has the layouts of 2016 (`ol.tracks`) and of
 * 2019 (`.track__items` without the player around them).
 *
 * @returns The rows in the order of the page.
 */
function getTrackItems(): Element[] {
  const items = Array.from(document.querySelectorAll('#playerTracks > .player__item'));

  return items.length > 0 ? items : Array.from(document.querySelectorAll('.track__items, ol.tracks li.track'));
}

/**
 * Reads the release date from the text of a page without JSON-LD, written the way of the country in its
 * address: `Released on 9/27/19` in the USA, `Paru le 01/01/1981` or `1 juin 2009` in France.
 *
 * @returns The date as `YYYY-MM-DD`, or null when the page has none.
 */
function getPageDate(): string | null {
  const text = getTextFromTag('.album-meta__item, #info .meta p span') ?? '';
  const [, country, language] = unsafeWindow.location.pathname.match(/\/([a-z]{2})-([a-z]{2})\/album\//) ?? [];
  const numbers = text.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/);

  if (numbers) {
    const [day, month] = country === 'us' ? [numbers[2], numbers[1]] : [numbers[1], numbers[2]];
    // The store opened in 2007, but also sells what was released long before
    const century = Number(numbers[3]) > 30 ? '19' : '20';
    const year = numbers[3].length === 2 ? `${century}${numbers[3]}` : numbers[3];

    return normalizeReleaseDate(`${day}/${month}/${year}`);
  }

  const words = text.match(/(\d{1,2})(?:er|\.)?\s+(?:de\s+)?(\p{L}+)\s+(?:de\s+)?(\d{4})/u);

  if (words && language) {
    const months = Array.from({ length: 12 }, (_value, index) => new Date(Date.UTC(2000, index, 1)).toLocaleString(language, { month: 'long', timeZone: 'UTC' }).toLowerCase());
    const month = months.indexOf(words[2].toLowerCase()) + 1;

    if (month > 0) {
      return normalizeReleaseDate(`${words[1]}/${month}/${words[3]}`);
    }
  }

  return normalizeReleaseDate(text);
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
    // The archived URL may have no scheme, so the wildcard takes it
    'https://web.archive.org/web/*/*qobuz.com*/album/*',
  ),
  // The calendar of the archive has the address of a release too
  hasRelease: () => !isWebarchive() || getTrackItems().length > 0,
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
    const smallCover = getTextFromTag('.album-cover__image', null, 'src') ?? getTextFromTag('#product-cover-link img', null, 'data-src');
    // The archive may hold only the size of the page
    const albumCover = (isWebarchive() ? smallCover : smallCover?.replace(/_\d+(\.[a-z0-9]+)$/i, '_max$1')) || null;
    const albumExtraArtists: ArtistCredit[] = [];
    const albumArtists = normalizeMainArtists(getTextFromTag('.album-meta__title .artist-name, .album-meta__artist, #info h2'), albumExtraArtists);
    // Up to 2024 the heading could hold the artist too, but its tooltip is the title alone
    const rawAlbumTitle = getTextFromTag('.album-meta__title .album-title') ?? getTextFromTag('h1.album-meta__title, #info h1', null, 'title');
    const albumTitle = normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists);
    const albumLabel = getTextFromTag('.album-meta__item a[href*="/label/"], #info a[href*="/label/"]');
    const albumReleased = data?.releaseDate || (isWebarchive() ? getPageDate() : null);
    const albumTracks = trackItems.map((track: Element, index: number) => {
      const artistRow = getTextFromTag('.track__item--artist', track);
      const trackPosition = `${index + 1}`;
      const trackExtraArtists: ArtistCredit[] = [];
      const trackArtists = artistRow ? normalizeArtists([artistRow], trackExtraArtists) : albumArtists;
      const rawTrackTitle = getTextFromTag('.track__item--name, .track-title', track);
      const trackTitle = normalizeTitle(rawTrackTitle, trackExtraArtists);
      // The layout of 2016 - 2019 can hold the buttons of the row in the same element
      const trackDuration = normalizeDuration(getTextFromTag('.track__item--duration, .duration', track)?.match(/\d+(?::\d+)+/)?.[0]);

      return {
        pos: trackPosition,
        extraartists: trackExtraArtists,
        artists: trackArtists,
        title: trackTitle,
        duration: trackDuration,
        isBonus: isBonusTrack(rawTrackTitle),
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
      rawTitle: rawAlbumTitle,
      label: albumLabel,
      released: albumReleased,
      is24Bit: is24BitText(getTextFromTag('.album-meta .album-quality')),
      tracks: albumTracks,
    };
  },
};
