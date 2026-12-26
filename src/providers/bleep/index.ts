import type { ArtistCredit, ReleaseData, StoreAdapter } from '@/types';
import { normalizeArtists, normalizeMainArtists } from '@/domain/normalizers/artists';
import { normalizeReleaseDate } from '@/domain/normalizers/date';
import { normalizeDuration } from '@/domain/normalizers/duration';
import { is24BitText } from '@/domain/normalizers/format';
import { isBonusTrack, normalizeAlbumTitle, normalizeTitle } from '@/domain/normalizers/titles';
import { getManyTextFromTags, getTextFromTag } from '@/utils/dom';
import { cleanString } from '@/utils/string';
import { matchUrls } from '@/utils/url';

/** The block of the page with the data of the release. */
const DETAILS_SELECTOR = '.product-page .product-details';
/** An EAN or UPC barcode. */
const BARCODE_PATTERN = /^\d{12,13}$/;
/** The block with the data of the release in the layout of 2013. */
const OLD_DETAILS_SELECTOR = '#itemDetail';

/**
 * Builds the addresses of the cover. The image server keeps three sizes: `/r/s/`, `/r/g/` (on the page) and
 * `/r/b/`. An archived address does not match: the archive may hold only the size of the page.
 *
 * @param pageCover - The address of the cover on the page.
 * @returns The small and the large cover.
 */
function getCovers(pageCover: string | null): { thumb: string | null; cover: string | null } {
  const sizePattern = /^(https:\/\/[^/]+\/r\/)[a-z](?=\/)/;

  return {
    thumb: pageCover?.replace(sizePattern, '$1s') ?? null,
    cover: pageCover?.replace(sizePattern, '$1b') ?? null,
  };
}

/**
 * Parses the layout of 2013, which only the Web Archive still has: a list without class names and a table.
 *
 * @returns The release data.
 */
function parseOldLayout(): ReleaseData {
  const details = document.querySelector(`${OLD_DETAILS_SELECTOR} .sectionRight`);
  const albumExtraArtists: ArtistCredit[] = [];
  const albumArtists = normalizeMainArtists(getManyTextFromTags('h2 a', details), albumExtraArtists);
  const rawAlbumTitle = getTextFromTag('li:nth-child(2)', details);
  // "CAT001 / September 2003"
  const [number, released] = (getTextFromTag('.catNum', details) ?? '').split(' / ');
  const tracks = Array.from(document.querySelectorAll('#trackList tbody tr')).map((row, index) => {
    const extraArtists: ArtistCredit[] = [];
    const rawTitle = getTextFromTag('.trackTitle', row);
    const artistNames = getManyTextFromTags('.trackArtist a', row);

    return {
      pos: `${index + 1}`,
      extraartists: extraArtists,
      artists: artistNames.length > 0 ? normalizeArtists(artistNames, extraArtists) : albumArtists,
      title: normalizeTitle(rawTitle, extraArtists),
      duration: normalizeDuration(getTextFromTag('.trackTime', row)),
      isBonus: isBonusTrack(rawTitle),
    };
  });

  return {
    ...getCovers(getTextFromTag(`${OLD_DETAILS_SELECTOR} .action img`, null, 'src')?.replace(/^\/\//, 'https://') ?? null),
    extraartists: albumExtraArtists,
    artists: albumArtists,
    title: normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists),
    rawTitle: rawAlbumTitle,
    label: getTextFromTag('li:nth-child(3)', details),
    released: normalizeReleaseDate(released),
    number: number || null,
    tracks,
  };
}

/**
 * Adapter configuration for the Bleep digital store.
 */
export const bleep: StoreAdapter = {
  id: 'bleep',
  test: matchUrls(
    'https://bleep.com/release/*',
    // The archived URL may have no scheme, so the wildcard takes it
    'https://web.archive.org/web/*/bleep.com*/release/*',
  ),
  hasRelease: () => document.querySelector(`${DETAILS_SELECTOR}, ${OLD_DETAILS_SELECTOR}`) !== null,
  supports: {
    formats: ['WAV', 'FLAC', 'MP3'],
    formats24Bit: ['WAV'],
  },
  parse: async () => {
    if (document.querySelector(OLD_DETAILS_SELECTOR)) {
      return parseOldLayout();
    }

    const albumMainArtistsRaw = getManyTextFromTags(`${DETAILS_SELECTOR} .main-artists a`);
    const albumMainArtistsSource = albumMainArtistsRaw.length > 0
      ? albumMainArtistsRaw
      : getTextFromTag(`${DETAILS_SELECTOR} .artist a`);
    const covers = getCovers(getTextFromTag('.product-page .main-product-image img', null, 'src'));
    const albumExtraArtists: ArtistCredit[] = [];
    const albumArtists = normalizeMainArtists(albumMainArtistsSource, albumExtraArtists);
    const rawAlbumTitle = getTextFromTag(`${DETAILS_SELECTOR} .release-title`);
    const albumTitle = normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists);
    const albumLabel = getTextFromTag(`${DETAILS_SELECTOR} .label`);
    const catalogueNumber = getTextFromTag(`${DETAILS_SELECTOR} .catalogue-number`);
    // A release without a catalog number shows its barcode there
    const labelNumber = catalogueNumber && BARCODE_PATTERN.test(catalogueNumber) ? null : catalogueNumber;
    const albumReleased = normalizeReleaseDate(getTextFromTag(`${DETAILS_SELECTOR} .product-release-date`));
    const albumTracks = Array.from(document.querySelectorAll('.track-list > li')).map((track: Element, index: number) => {
      const featuredArtistAnchors = new Set<Element>(track.querySelectorAll('.track-featured-artists a'));
      const mainArtistAnchors = new Set<Element>([
        ...track.querySelectorAll('.track-main-artists a'),
        ...track.querySelectorAll('.track-artist a'),
      ]);

      featuredArtistAnchors.forEach(anchor => mainArtistAnchors.delete(anchor));

      const trackMainArtists = Array.from(mainArtistAnchors)
        .map(anchor => cleanString(anchor.textContent))
        .filter((text): text is string => Boolean(text));
      const trackFeaturedArtists = getManyTextFromTags('.track-featured-artists a', track);
      const trackPosition = `${index + 1}`;
      const trackExtraArtists: ArtistCredit[] = [];
      const trackArtists = trackMainArtists.length > 0 ? normalizeArtists(trackMainArtists, trackExtraArtists) : albumArtists;
      const rawTrackTitle = getTextFromTag('.track-name [itemprop="name"], .track-name [itemprop=""]', track);
      const trackTitle = normalizeTitle(rawTrackTitle, trackExtraArtists);
      const trackDuration = normalizeDuration(getTextFromTag('.track-duration', track));

      if (trackFeaturedArtists.length > 0) {
        normalizeArtists(trackFeaturedArtists).forEach((artist) => {
          if (!trackExtraArtists.some(extraArtist => extraArtist.name === artist.name && extraArtist.role === 'Featuring')) {
            trackExtraArtists.push({ ...artist, role: 'Featuring' });
          }
        });
      }

      return {
        pos: trackPosition,
        extraartists: trackExtraArtists,
        artists: trackArtists,
        title: trackTitle,
        duration: trackDuration,
        isBonus: isBonusTrack(rawTrackTitle),
      };
    });
    const featuredArtists = getManyTextFromTags(`${DETAILS_SELECTOR} .featured-artists a`);

    if (featuredArtists.length > 0) {
      normalizeArtists(featuredArtists).forEach((artist) => {
        if (!albumExtraArtists.some(extraArtist => extraArtist.name === artist.name && extraArtist.role === 'Featuring')) {
          albumExtraArtists.push({ ...artist, role: 'Featuring' });
        }
      });
    }

    return {
      ...covers,
      extraartists: albumExtraArtists,
      artists: albumArtists,
      title: albumTitle,
      rawTitle: rawAlbumTitle,
      label: albumLabel,
      released: albumReleased,
      is24Bit: getManyTextFromTags('.digital-description').some(is24BitText),
      number: labelNumber,
      tracks: albumTracks,
    };
  },
};
