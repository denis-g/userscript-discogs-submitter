import type { ArtistCredit, ReleaseData, StoreAdapter } from '@/types';
import { normalizeArtists, normalizeMainArtists } from '@/domain/normalizers/artists';
import { normalizeReleaseDate } from '@/domain/normalizers/date';
import { normalizeDuration } from '@/domain/normalizers/duration';
import { is24BitText } from '@/domain/normalizers/format';
import { isBonusTrack, normalizeAlbumTitle, normalizeTitle } from '@/domain/normalizers/titles';
import { getManyTextFromTags, getTextFromTag } from '@/utils/dom';
import { isWebarchive, matchUrls } from '@/utils/url';

/** The row of a track in the layout of 2013 - 2019. */
const OLD_TRACK_SELECTOR = '#track-table tr[id^="track_"]';

/**
 * Parses the layout of 2013 - 2019, which only the Web Archive still has. It names no artist of a track.
 *
 * @returns The release data.
 */
function parseOldLayout(): ReleaseData {
  // "Artist:", "Label:" and "Release Date:" are lines of one list
  const details = new Map(Array.from(document.querySelectorAll('.album-main-details li'), line => [getTextFromTag('.label', line), line]));
  const albumExtraArtists: ArtistCredit[] = [];
  // Without its line the search would take the links of the whole page
  const readLinks = (name: string): string[] => {
    const line = details.get(name);

    return line ? getManyTextFromTags('a', line) : [];
  };
  const albumArtists = normalizeMainArtists(readLinks('Artist:'), albumExtraArtists);
  const rawTitle = getTextFromTag('.product-name h1');
  const cover = getTextFromTag('.product-image img', null, 'src');

  return {
    thumb: cover,
    cover,
    extraartists: albumExtraArtists,
    artists: albumArtists,
    title: normalizeAlbumTitle(rawTitle, albumExtraArtists),
    rawTitle,
    label: readLinks('Label:')[0] ?? null,
    released: normalizeReleaseDate(details.get('Release Date:')?.textContent),
    is24Bit: is24BitText(getTextFromTag('.product-available-format')),
    tracks: Array.from(document.querySelectorAll(OLD_TRACK_SELECTOR), (row, index) => {
      const extraArtists: ArtistCredit[] = [];
      const rawTrackTitle = getTextFromTag('.track-name', row);

      return {
        pos: `${index + 1}`,
        extraartists: extraArtists,
        artists: albumArtists,
        title: normalizeTitle(rawTrackTitle, extraArtists),
        duration: normalizeDuration(getTextFromTag('.track-name + td', row)),
        isBonus: isBonusTrack(rawTrackTitle),
      };
    }),
  };
}

/**
 * Adapter configuration for the HDtracks digital store.
 */
export const hdtracks: StoreAdapter = {
  id: 'hdtracks',
  test: matchUrls(
    'https://*.hdtracks.com/*#/album/*',
    // The address of an album was its name alone, so the page tells a release. Later pages are empty in the archive
    'https://web.archive.org/web/*/*hdtracks.com*/*',
  ),
  hasRelease: () => !isWebarchive() || document.querySelector(OLD_TRACK_SELECTOR) !== null,
  supports: {
    formats: ['WAV', 'FLAC', 'AIFF', 'ALAC', 'DSF'],
    // DSF holds 1-bit DSD audio
    formats24Bit: ['WAV', 'FLAC', 'AIFF', 'ALAC'],
  },
  parse: async () => {
    if (document.querySelector(OLD_TRACK_SELECTOR)) {
      return parseOldLayout();
    }

    // The page being swiped away stays in the DOM: prefer the one that is not
    const context = document.querySelector('.list-page.page-current:not(.page-swipeback-active)') || document.querySelector('.list-page.page-current');
    const albumCover = getTextFromTag('.list-info .list-cover', context, 'style')?.match(/background-image:\s*url\("?(.*?)"?\)/)?.[1] ?? null;
    const albumExtraArtists: ArtistCredit[] = [];
    const albumArtists = normalizeMainArtists(getTextFromTag('.list-info .list-artist', context), albumExtraArtists);
    const rawTitle = getTextFromTag('.list-info .list-title h2', context);
    const albumTitle = normalizeAlbumTitle(rawTitle, albumExtraArtists);
    const labelLine = getTextFromTag('.list-info .list-artist + p', context);
    // Without a label the line holds the year of the recording: "P2023"
    const albumLabel = labelLine && /^[P℗]\s?\d{4}$/.test(labelLine) ? null : labelLine;
    const albumReleased = normalizeReleaseDate(getTextFromTag('.list-content .list-footer p:first-child', context));
    const albumTracks = Array.from((context || document).querySelectorAll('.tracks-table .list:not(.tracks-table-header) > ul > li')).map((track: Element, index: number) => {
      const trackPosition = `${index + 1}`;
      const trackExtraArtists: ArtistCredit[] = [];
      const trackArtists = normalizeArtists(getTextFromTag('.item-cell.artist', track, '', true), trackExtraArtists);
      const rawTrackTitle = getTextFromTag('.item-cell.title', track, '', true);
      const trackTitle = normalizeTitle(rawTrackTitle, trackExtraArtists);
      const trackDuration = normalizeDuration(getTextFromTag('.item-cell.duration .duration-container', track));

      return {
        pos: trackPosition,
        extraartists: trackExtraArtists,
        artists: trackArtists,
        title: trackTitle,
        duration: trackDuration,
        isBonus: isBonusTrack(rawTrackTitle),
      };
    });

    // The page is shown before its data has loaded
    if (!rawTitle || albumTracks.length === 0) {
      throw new Error('No album found on the page. Wait until it is loaded and try again.');
    }

    return {
      thumb: albumCover,
      cover: albumCover,
      extraartists: albumExtraArtists,
      artists: albumArtists,
      title: albumTitle,
      rawTitle,
      label: albumLabel,
      released: albumReleased,
      is24Bit: is24BitText(getTextFromTag('.list-info .quality', context)),
      tracks: albumTracks,
    };
  },
};
