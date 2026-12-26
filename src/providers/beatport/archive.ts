import type { BeatportArtist, BeatportRelease, BeatportReleaseData, BeatportTrack, BeatportTracksPage } from './types';
import { getManyTextFromTags, getTextFromTag } from '@/utils/dom';

/** The data that the page of 2025 was drawn from, as JSON. */
const NEXT_DATA_SELECTOR = 'script#__NEXT_DATA__';
/** The row of a track in the layout of 2018 - 2021. */
const BUCKET_TRACK_SELECTOR = '.interior-release-tracks .bucket-item.track';
/** The data of a track in the layout of 2012 - 2014: an attribute of its row or of the button in it. */
const GRID_TRACK_SELECTOR = '.track-grid-release [data-json]';

/** The part of the page data with the release and the answers of the API saved for it. */
interface NextData {
  props: {
    pageProps: {
      release?: BeatportRelease;
      dehydratedState?: {
        queries: { queryKey: unknown[]; state: { data?: unknown } }[];
      };
    };
  };
}

/** The data of a track in the layout of 2012 - 2014. */
interface GridTrack {
  name: string;
  mixName: string;
  length: string;
  bpm: number;
  /** The type is "artist" or "remixer", in 2012 with a capital. */
  artists: (BeatportArtist & { type: string })[];
}

/**
 * Checks whether the archived page holds the tracks of a release.
 *
 * @returns True when there is something to parse.
 */
export function hasArchivedTracks(): boolean {
  return document.querySelector(`${BUCKET_TRACK_SELECTOR}, ${GRID_TRACK_SELECTOR}`) !== null
    || Boolean(document.querySelector(NEXT_DATA_SELECTOR)?.textContent.includes('"mix_name"'));
}

/**
 * Reads the names of the matching elements as artists of the API. The store may name one twice.
 *
 * @param selector - The CSS selector of the elements, one per artist.
 * @param parent - The element to search in.
 * @returns The artists.
 */
function readArtists(selector: string, parent: Element | null = null): BeatportArtist[] {
  return Array.from(new Set(getManyTextFromTags(selector, parent)), name => ({ name }));
}

/**
 * Reads a table of the release details: "Release Date", "Label" and "Catalog".
 *
 * @param row - The CSS selector of a line.
 * @param name - The CSS selector of its name.
 * @param value - The CSS selector of its value.
 * @returns The details in the shape of the API.
 */
function readDetails(row: string, name: string, value: string): Pick<BeatportRelease, 'label' | 'catalog_number' | 'publish_date'> {
  const lines = Array.from(document.querySelectorAll(row), line => ({ name: getTextFromTag(name, line) ?? '', value: getTextFromTag(value, line) ?? '' }));
  const find = (start: string): string => lines.find(line => line.name.startsWith(start))?.value ?? '';

  return {
    label: { name: find('Label') },
    catalog_number: find('Catalog'),
    publish_date: find('Release Date'),
  };
}

/**
 * Reads the page of 2025, which holds the answers of the API.
 *
 * @param json - The data of the page.
 * @returns The release, or null when the page has no release or no tracks.
 * @throws {Error} When the page holds only the first tracks of the release.
 */
function parseNextData(json: string): BeatportReleaseData | null {
  const { release, dehydratedState } = (JSON.parse(json) as NextData).props.pageProps;
  const tracksPage = dehydratedState?.queries.find(({ queryKey }) => queryKey[0] === 'tracks')?.state.data as BeatportTracksPage | undefined;

  if (!release || !tracksPage) {
    return null;
  }

  if (tracksPage.next) {
    throw new Error(`The archived page holds only the first ${tracksPage.results.length} tracks of this release.`);
  }

  return { ...release, tracks: tracksPage.results };
}

/**
 * Reads the layout of 2018 - 2021.
 *
 * @returns The release in the shape of the API.
 */
function parseBucketLayout(): BeatportReleaseData {
  return {
    ...readDetails('.interior-release-chart-content-item', '.category', '.value'),
    name: getTextFromTag('.interior-release-chart-content h1') ?? '',
    artists: readArtists('.interior-release-chart-content-list a[data-artist]'),
    image: { uri: getTextFromTag('.interior-release-chart-artwork', null, 'src') ?? '' },
    tracks: Array.from(document.querySelectorAll(BUCKET_TRACK_SELECTOR), (row): BeatportTrack => ({
      name: getTextFromTag('.buk-track-primary-title', row) ?? '',
      mix_name: getTextFromTag('.buk-track-remixed', row) ?? '',
      artists: readArtists('.buk-track-artists a', row),
      remixers: readArtists('.buk-track-remixers a', row),
      length: getTextFromTag('.buk-track-length', row) ?? '',
      bpm: Number(getTextFromTag('.buk-track-bpm', row)),
    })),
  };
}

/**
 * Reads the layout of 2012 - 2014. Its visible list of artists does not tell the remixers.
 *
 * @returns The release in the shape of the API.
 */
function parseGridLayout(): BeatportReleaseData {
  return {
    ...readDetails('.meta-data tr', '.meta-data-label', '.meta-data-value'),
    name: getTextFromTag('.release-detail h2') ?? '',
    artists: readArtists('.release-detail h2 + div a'),
    image: { uri: getTextFromTag('.release-detail .tile-image', null, 'src') ?? '' },
    tracks: Array.from(document.querySelectorAll(GRID_TRACK_SELECTOR), (element): BeatportTrack => {
      const { name, mixName, length, bpm, artists } = JSON.parse(element.getAttribute('data-json') ?? '') as GridTrack;
      const isRemixer = ({ type }: { type: string }): boolean => type.toLowerCase() === 'remixer';

      return {
        name,
        mix_name: mixName,
        artists: artists.filter(artist => !isRemixer(artist)),
        remixers: artists.filter(isRemixer),
        length,
        bpm,
      };
    }),
  };
}

/**
 * Reads a release from a page of the Web Archive, where no API answers.
 *
 * @returns The release in the shape of the API.
 * @throws {Error} When the page holds no tracks.
 */
export function getArchivedData(): BeatportReleaseData {
  const json = document.querySelector(NEXT_DATA_SELECTOR)?.textContent;
  let data: BeatportReleaseData | null = null;

  if (json) {
    data = parseNextData(json);
  }
  else if (document.querySelector(BUCKET_TRACK_SELECTOR)) {
    data = parseBucketLayout();
  }
  else if (document.querySelector(GRID_TRACK_SELECTOR)) {
    data = parseGridLayout();
  }

  if (!data) {
    throw new Error('The archived page holds no tracks of a release.');
  }

  // The page of a compilation names no artist, the API lists those of all tracks
  if (data.artists.length === 0) {
    const names = new Set(data.tracks.flatMap(track => track.artists.map(artist => artist.name)));

    data.artists = Array.from(names, name => ({ name }));
  }

  return data;
}
