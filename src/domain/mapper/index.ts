import type {
  ArtistCredit,
  BuildPayloadOptions,
  DiscogsPayload,
  DiscogsPayloadData,
  DiscogsTrack,
  ReleaseData,
  TrackData,
} from '@/types';
import { DEFAULT_COUNTRY, DEFAULT_FILE_FORMAT, MIN_VARIOUS_ARTISTS, NO_CATALOG_NUMBER, NOT_ON_LABEL, VARIOUS_ARTIST_NAME } from '@/config';
import { groupExtraArtists } from '@/domain/normalizers/artists';
import { extractFormatFromTitle, resolveFormatText } from '@/domain/normalizers/format';

/**
 * Transforms raw scraped store data into the strict JSON payload schema required by Discogs.
 *
 * Logic handles track level vs release level artist deduplication, cover mapping,
 * format configurations, and standardizing notes.
 *
 * Data the user edited comes first. The widget applies the defaults that must be visible and
 * editable (e.g. "Not On Label" or the "Worldwide" country) before the data gets here; they are
 * applied here again for a field the user has cleared.
 *
 * @param data - The raw or edited data extracted from a store.
 * @param sourceUrl - The originating URL where the data was scraped.
 * @param options - Configuration options determining format and audio quality.
 * @returns The fully constructed JSON payload split into `_previewObject`, `full_data`, and `sub_notes`.
 *
 * @example
 * ```typescript
 * const payload = mapToPayload(releaseData, window.location.href, { format: 'WAV' });
 * console.log(payload.full_data);
 * ```
 */
export function mapToPayload(data: ReleaseData, sourceUrl: string, options?: BuildPayloadOptions): DiscogsPayload {
  const { format = DEFAULT_FILE_FORMAT } = options || {};
  const releaseArtists = data.artists || [];
  const tracks = data.tracks || [];
  const firstTrackArtists = tracks[0]?.artists || [];
  const allTracksShareSameArtists = tracks.length > 0 && tracks.every((track) => {
    const trackArtists = track.artists || [];

    if (trackArtists.length !== firstTrackArtists.length) {
      return false;
    }

    return trackArtists.every((artist, index) => artist.name === firstTrackArtists[index].name && artist.join === firstTrackArtists[index].join);
  });
  // The common artist of the tracks becomes the release artist only when there is none: an edit stays
  let finalReleaseArtists = releaseArtists;

  if ((!finalReleaseArtists.length || (finalReleaseArtists.length === 1 && !finalReleaseArtists[0].name)) && allTracksShareSameArtists && firstTrackArtists.length > 0) {
    finalReleaseArtists = firstTrackArtists;
  }

  const allTracksMatchRelease = hasReleaseArtists(tracks, finalReleaseArtists);
  const labelName = data.label || NOT_ON_LABEL;
  const releaseFormat = options?.descriptions || extractFormatFromTitle(data.rawTitle || data.title);
  const totalTracks = String(tracks.length || 1);
  // A release without an artist whose tracks have many different ones is a "Various" release
  let finalArtists = finalReleaseArtists;

  if ((!finalArtists.length || finalArtists[0]?.name === '') && tracks.length > 1) {
    const uniqueArtists = new Set(tracks.map(track => (track.artists?.[0]?.name || '').toLowerCase()).filter(Boolean));

    if (uniqueArtists.size >= MIN_VARIOUS_ARTISTS) {
      finalArtists = [{ name: VARIOUS_ARTIST_NAME, join: ',' }];
    }
  }

  const payload: DiscogsPayloadData = {
    cover: data.cover || null,
    title: data.title || '',
    artists: finalArtists.length ? finalArtists : [{ name: '', join: ',' }],
    extraartists: groupExtraArtists(data.extraartists || []),
    country: options?.country !== undefined ? options.country : (data.country || DEFAULT_COUNTRY),
    released: data.released || '',
    labels: [{ name: labelName, catno: data.number || NO_CATALOG_NUMBER }],
    format: [{
      name: 'File',
      qty: totalTracks,
      desc: [
        format,
        ...releaseFormat,
      ],
      text: resolveFormatText(format, options?.formatText),
    }],
    tracks: tracks.map((track): DiscogsTrack => ({
      pos: track.pos || '',
      artists: allTracksMatchRelease ? [] : track.artists || [],
      extraartists: groupExtraArtists(track.extraartists || []),
      title: track.title || '',
      duration: track.duration || '',
    })),
    notes: data.notes ?? createNotes(tracks),
    submissionNotes: data.submissionNotes || `${sourceUrl}\n---\nA digital release has been added.`,
  };

  return {
    _previewObject: payload,
    full_data: JSON.stringify(payload),
    sub_notes: payload.submissionNotes,
  };
}

/**
 * Writes the release notes: the bonus tracks, which the titles no longer name, and the BPM list.
 *
 * @param tracks - The tracks of the release.
 * @returns The notes, or an empty string when there is nothing to tell.
 */
function createNotes(tracks: TrackData[]): string {
  const bonusNotes = tracks.filter(track => track.isBonus).map(track => `Track ${track.pos} is a bonus track.`);
  const bpmNotes = tracks.filter(track => track.bpm).map(track => `${track.pos}: ${track.bpm}`);

  return [
    bonusNotes.join('\n'),
    bpmNotes.length > 0 ? `BPM's:\n${bpmNotes.join('\n')}` : '',
  ].filter(Boolean).join('\n\n');
}

/**
 * Tells whether every track has exactly the artists of the release, in any order: such tracks show
 * and submit no artists of their own. A release artist just added and not named yet does not count.
 *
 * @param tracks - The tracks to check.
 * @param releaseArtists - The artists of the release.
 * @returns True if the tracks need no artists of their own.
 */
function hasReleaseArtists(tracks: Pick<TrackData, 'artists'>[], releaseArtists: ArtistCredit[]): boolean {
  const toSortedNames = (artists: ArtistCredit[]) => artists.map(artist => (artist.name || '').trim().toLowerCase()).sort();
  const haveNames = (releaseNames: string[]) => tracks.every((track) => {
    const trackNames = toSortedNames(track.artists || []);

    return trackNames.length === releaseNames.length && trackNames.every((name, index) => name === releaseNames[index]);
  });
  const releaseNames = toSortedNames(releaseArtists);

  return tracks.length > 0 && (haveNames(releaseNames) || haveNames(releaseNames.filter(Boolean)));
}
