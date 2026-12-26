import type { ProductGroup } from './types';
import type { ArtistCredit, StoreAdapter } from '@/types';
import { normalizeArtists, normalizeMainArtists } from '@/domain/normalizers/artists';
import { normalizeReleaseDate } from '@/domain/normalizers/date';
import { normalizeDuration } from '@/domain/normalizers/duration';
import { is24BitText } from '@/domain/normalizers/format';
import { isBonusTrack, normalizeAlbumTitle, normalizeTitle } from '@/domain/normalizers/titles';
import { getTextFromTag, getVisibleText } from '@/utils/dom';
import { cleanString } from '@/utils/string';
import { matchUrls } from '@/utils/url';

/**
 * Finds the original cover in the JSON-LD of the page: of the download, or of the first format when
 * there is none. The gallery holds a reduced copy and may show the vinyl first. The store changes
 * pages without a reload and leaves the JSON-LD of the previous ones in `<head>`, so the release is
 * matched by its address, which an archived page has at the end of its own.
 *
 * @returns The address of the cover, or null when the JSON-LD has none.
 */
function findCover(): string | null {
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const groups: ProductGroup[] = JSON.parse(script.textContent ?? '')['@graph'] ?? [];
      const release = groups.find(({ url }) => url && unsafeWindow.location.pathname.endsWith(new URL(url).pathname));
      const variants = release?.hasVariant ?? [];
      const variant = variants.find(({ category }) => category === 'Digital music download') ?? variants[0];

      if (variant?.image) {
        return variant.image;
      }
    }
    catch {
      // Not the data of a release: the next script may have it
    }
  }

  return null;
}

/**
 * Finds the tracklist of a format. A release sold in several formats has one per format and a list
 * to switch between them; with a single format there is no list.
 *
 * @param formatName - The name of the format in the list.
 * @returns The tracklist of the format, or the first one when the list does not name it.
 */
function findTracklist(formatName: string | null): Element | undefined {
  const tracklists = Array.from(document.querySelectorAll('.tracklisting-container'));
  const formatId = Array.from(document.querySelectorAll<HTMLOptionElement>('select[data-select-switcher-target] option'))
    .find(option => cleanString(option.textContent) === formatName)
    ?.value;

  return tracklists.find(tracklist => tracklist.getAttribute('data-switcher-id') === formatId) ?? tracklists[0];
}

/**
 * Adapter configuration for the Boomkat digital store.
 */
export const boomkat: StoreAdapter = {
  id: 'boomkat',
  test: matchUrls(
    'https://boomkat.com/artists/*/releases/*/*',
    // The archived URL may have no scheme. The pages at `/products/` are left out: the archive has no tracks of them
    'https://web.archive.org/web/*/*boomkat.com*/artists/*/releases/*/*',
  ),
  hasRelease: () => document.querySelector('.tracklisting-container li') !== null,
  supports: {
    formats: ['WAV', 'FLAC', 'AIFF', 'ALAC', 'MP3'],
  },
  parse: async () => {
    // Vinyl, CD and download share the page, each with its own catalog number, date and tracklist.
    // The download may be missing: removed from the store, or given only with the vinyl. With nothing
    // left on sale there is only the tracklist
    const variants = Array.from(document.querySelectorAll('[data-role="product-variant"]'));
    const download = variants.find(variant => /^(?:mp3|lossless)/i.test(getTextFromTag('h4 span', variant) ?? ''));
    const variant = download ?? variants[0];
    const lossless = variants.find(variant => /^lossless/i.test(getTextFromTag('h4 span', variant) ?? ''));
    const variantName = variant ? getTextFromTag('h4 span', variant) : null;
    const variantDetails = variant ? getTextFromTag('p', variant) : null;
    const tracklist = findTracklist(download ? 'Download' : variantName);

    if (!tracklist) {
      throw new Error('No tracklist found on the page.');
    }

    const albumCover = findCover() ?? getTextFromTag('#release_gallery_image_0 img', null, 'src');
    const albumExtraArtists: ArtistCredit[] = [];
    const albumArtists = normalizeMainArtists(getTextFromTag('[data-role="release-header-grid"] h1'), albumExtraArtists);
    const rawAlbumTitle = getTextFromTag('[data-role="release-header-grid"] [data-role="title"]');
    const albumTitle = normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists);
    const detailBlocks = Array.from(document.querySelectorAll('[data-role="release-details"] > span'));
    const labelBlock = detailBlocks.find(block => /^label:/i.test(cleanString(block.textContent) ?? ''));
    const albumLabel = labelBlock ? getTextFromTag('a', labelBlock) : null;
    const datePattern = /release date:/i;
    // CAT001 | Release date: 28th July 2017
    const [labelNumber, variantDate] = (variantDetails ?? '').split(datePattern);
    // A download that is unavailable may have no date of its own: "CAT001 |"
    const headerDate = variantDetails ? detailBlocks.find(block => datePattern.test(block.textContent))?.textContent.split(datePattern)[1] : null;
    const releaseDate = variantDate ?? headerDate;
    const albumTracks = Array.from(tracklist.querySelectorAll('li')).map((track: Element, index: number) => {
      const trackExtraArtists: ArtistCredit[] = [];
      const titleRow = track.querySelector('span.tabular-nums')?.parentElement ?? track;
      const linkedTitle = getTextFromTag('a', titleRow);
      const plainText = cleanString(getVisibleText(titleRow));
      // `Title - Artist`: the title is a link, the artist is plain text, absent for the release artist.
      // A pre-order has no link, and nothing tells the title from the artist: all of it is the title
      const trackArtistsRaw = linkedTitle && plainText?.replace(/^[-–—]\s*/, '');
      const trackArtists = trackArtistsRaw ? normalizeArtists(trackArtistsRaw, trackExtraArtists) : albumArtists;
      const rawTrackTitle = linkedTitle || plainText;
      const trackTitle = normalizeTitle(rawTrackTitle, trackExtraArtists);
      const trackDuration = normalizeDuration(getTextFromTag('div.tabular-nums', track));

      return {
        pos: `${index + 1}`,
        extraartists: trackExtraArtists,
        artists: trackArtists,
        title: trackTitle,
        duration: trackDuration,
        isBonus: isBonusTrack(rawTrackTitle),
      };
    });

    return {
      thumb: albumCover,
      cover: albumCover,
      extraartists: albumExtraArtists,
      artists: albumArtists,
      title: albumTitle,
      rawTitle: rawAlbumTitle,
      label: albumLabel,
      number: cleanString(labelNumber.replace(/\|\s*$/, '')),
      released: normalizeReleaseDate(cleanString(releaseDate)),
      is24Bit: is24BitText(lossless?.textContent ?? null),
      tracks: albumTracks,
    };
  },
};
