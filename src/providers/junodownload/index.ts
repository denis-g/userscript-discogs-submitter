import type { ArtistCredit, StoreAdapter } from '@/types';
import { VARIOUS_ARTIST_NAME } from '@/config';
import { normalizeArtists, normalizeMainArtists } from '@/domain/normalizers/artists';
import { normalizeReleaseDate } from '@/domain/normalizers/date';
import { normalizeDuration } from '@/domain/normalizers/duration';
import { isBonusTrack, normalizeAlbumTitle, normalizeTitle, splitArtistTitle } from '@/domain/normalizers/titles';
import { getManyTextFromTags, getTextFromTag } from '@/utils/dom';
import { cleanString } from '@/utils/string';
import { matchUrls } from '@/utils/url';

/** The title of a track up to September 2013. */
const OLD_TRACK_TITLE_SELECTOR = '.product_tracklist_heading_records_title';
/** The title of a track; the layouts since November 2013 share the first one. */
const TRACK_TITLE_SELECTOR = `[id^="title-"][itemprop="name"], ${OLD_TRACK_TITLE_SELECTOR}`;

/**
 * Reads the catalog number: the text after the "Cat:" label, or its own element before 2020.
 *
 * @param release - The element with the release.
 * @returns The catalog number, or null when the page has none.
 */
function getCatalogNumber(release: Element | null): string | null {
  const label = Array.from(release?.querySelectorAll('strong') ?? []).find(element => element.textContent.trim() === 'Cat:');

  return cleanString(label?.nextSibling?.textContent) || getTextFromTag('#product_info_cat_no', release);
}

/**
 * Adapter configuration for the Juno Download digital store.
 *
 * The store is closed and its API with it: only the pages kept by the Web Archive are left. The
 * selectors cover the layouts since 2020 (`.product-*`) and the ones before (`#product_*`), of which
 * the oldest, up to September 2013, has no microdata and its own track rows.
 */
export const junodownload: StoreAdapter = {
  id: 'junodownload',
  test: matchUrls(
    // The archived URL may have no scheme and no `www.`, so the wildcard takes both
    'https://web.archive.org/web/*/*junodownload.com*/products/*',
  ),
  hasRelease: () => document.querySelector(TRACK_TITLE_SELECTOR) !== null,
  supports: {
    formats: ['WAV', 'FLAC', 'AIFF', 'MP3'],
  },
  parse: async () => {
    const release = document.querySelector('[itemtype$="schema.org/MusicAlbum"]');
    const smallCover = getTextFromTag('img[itemprop="image"], #product_image_front img', release, 'src');
    const albumCover = getTextFromTag('img[data-src-full]', release, 'data-src-full') || smallCover;
    const albumExtraArtists: ArtistCredit[] = [];
    const artistLine = getTextFromTag('.product-artist, #product_heading_artist', release);
    const artistLinks = getManyTextFromTags('.product-artist a, #product_heading_artist a', release);
    // A slash without spaces may belong to a name, but not between two links
    const albumArtists = normalizeMainArtists(artistLinks.join('/') === artistLine ? artistLinks : artistLine, albumExtraArtists);
    // The link alone: the heading may hold a badge too ("EXCLUSIVE")
    const rawAlbumTitle = getTextFromTag('.product-title a, #product_heading_title a', release);
    const albumTitle = normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists);
    const albumLabel = getTextFromTag('.product-label, #product_heading_label', release);
    const albumReleased = normalizeReleaseDate(getTextFromTag('[itemprop="datePublished"], #product_info_released_on', release));
    const titleElements = Array.from(document.querySelectorAll(TRACK_TITLE_SELECTOR));
    // The oldest layout can name the artist in every title, also of a release by one artist
    const isCompilation = albumArtists[0]?.name === VARIOUS_ARTIST_NAME
      || (titleElements.length > 1 && titleElements.every(element => element.matches(OLD_TRACK_TITLE_SELECTOR) && / - /.test(element.textContent)));
    const albumTracks = titleElements.map((element, index) => {
      const row = element.closest('.product-tracklist-track, .product_tracklist_records, tr');
      const rawTitle = cleanString(element.textContent) || '';
      const rawArtist = getTextFromTag('meta[itemprop="byArtist"]', row, 'content');
      const artistPrefix = `${rawArtist} - `;
      const durationCell = row?.querySelector('meta[itemprop="duration"]')?.parentElement ?? row?.querySelector('.product_tracklist_heading_records_length');
      const trackExtraArtists: ArtistCredit[] = [];
      let trackArtists = albumArtists;
      let trackTitle: string;

      // Tracks of a compilation are named "Artist - Title"
      if (rawArtist && rawTitle.startsWith(artistPrefix)) {
        trackArtists = normalizeArtists(rawArtist, trackExtraArtists);
        trackTitle = normalizeTitle(rawTitle.slice(artistPrefix.length), trackExtraArtists);
      }
      else if (isCompilation) {
        ({ artists: trackArtists, title: trackTitle } = splitArtistTitle(rawTitle, albumArtists, trackExtraArtists));
      }
      else {
        trackTitle = normalizeTitle(rawTitle, trackExtraArtists);
      }

      return {
        pos: `${index + 1}`,
        extraartists: trackExtraArtists,
        artists: trackArtists,
        title: trackTitle,
        duration: normalizeDuration(cleanString(durationCell?.textContent)),
        bpm: Number.parseInt(durationCell?.nextElementSibling?.textContent ?? '', 10) || undefined,
        isBonus: isBonusTrack(rawTitle),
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
      number: getCatalogNumber(release),
      tracks: albumTracks,
    };
  },
};
