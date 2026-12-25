import type { ArtistCredit, StoreAdapter } from '@/types';
import { normalizeArtists, normalizeMainArtists } from '@/domain/normalizers/artists';
import { normalizeReleaseDate } from '@/domain/normalizers/date';
import { normalizeDuration } from '@/domain/normalizers/duration';
import { is24BitText } from '@/domain/normalizers/format';
import { normalizeAlbumTitle, normalizeTitle } from '@/domain/normalizers/titles';
import { getManyTextFromTags, getTextFromTag } from '@/utils/dom';
import { cleanString } from '@/utils/string';
import { matchUrls } from '@/utils/url';

/** The block of the page with the data of the release. */
const DETAILS_SELECTOR = '.product-page .product-details';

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
  hasRelease: () => document.querySelector(DETAILS_SELECTOR) !== null,
  supports: {
    formats: ['WAV', 'FLAC', 'MP3'],
    formats24Bit: ['WAV'],
  },
  parse: async () => {
    const albumMainArtistsRaw = getManyTextFromTags(`${DETAILS_SELECTOR} .main-artists a`);
    const albumMainArtistsSource = albumMainArtistsRaw.length > 0
      ? albumMainArtistsRaw
      : getTextFromTag(`${DETAILS_SELECTOR} .artist a`);
    const pageCover = getTextFromTag('.product-page .main-product-image img', null, 'src');
    // The image server keeps three sizes: `/r/s/`, `/r/g/` (on the page) and `/r/b/`. An archived
    // address does not match: the archive may hold only the size of the page
    const sizePattern = /^(https:\/\/[^/]+\/r\/)[a-z](?=\/)/;
    const smallCover = pageCover?.replace(sizePattern, '$1s') ?? null;
    const albumCover = pageCover?.replace(sizePattern, '$1b') ?? null;
    const albumExtraArtists: ArtistCredit[] = [];
    const albumArtists = normalizeMainArtists(albumMainArtistsSource, albumExtraArtists);
    const albumTitle = normalizeAlbumTitle(getTextFromTag(`${DETAILS_SELECTOR} .release-title`), albumExtraArtists);
    const albumLabel = getTextFromTag(`${DETAILS_SELECTOR} .label`);
    const labelNumber = getTextFromTag(`${DETAILS_SELECTOR} .catalogue-number`);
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
      const trackTitle = normalizeTitle(getTextFromTag('.track-name [itemprop="name"]', track), trackExtraArtists);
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
      thumb: smallCover,
      cover: albumCover,
      extraartists: albumExtraArtists,
      artists: albumArtists,
      title: albumTitle,
      label: albumLabel,
      released: albumReleased,
      is24Bit: getManyTextFromTags('.digital-description').some(is24BitText),
      number: labelNumber,
      tracks: albumTracks,
    };
  },
};
