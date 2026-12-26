/** The side of the window the widget and its button are docked to. */
export type DockSide = 'left' | 'right' | 'bottom';

/**
 * Represents an individual artist credit for a track or release.
 */
export interface ArtistCredit {
  /** The normalized name of the artist. */
  name: string;
  /** The specific role the artist performed (e.g. "Remix", "Producer"). */
  role?: string;
  /** The joining string if this artist is listed alongside others (e.g. "feat.", "&", ","). */
  join?: string;
}

/**
 * Describes the audio formats supported by a specific digital store.
 */
export interface StoreFormatOptions {
  /** A list of available format names (e.g. ["MP3", "WAV", "FLAC"]). */
  formats: string[];
  /** The formats a 24-bit release has in 24-bit; without it all but MP3. */
  formats24Bit?: string[];
}

/**
 * An adapter interface for parsing release data from a specific digital store.
 */
export interface StoreAdapter {
  /** The unique identifier for the store (e.g. "bandcamp", "qobuz"). */
  id: string;
  /**
   * Tests if the adapter can handle the given URL.
   *
   * @param _url - The URL to evaluate.
   * @returns True if the URL belongs to this store.
   */
  test: (_url: string) => boolean;
  /**
   * Optional check of the page itself, for a store with release pages that have nothing to parse.
   * Asked again after each change of the page; without it the URL alone decides.
   *
   * @returns True if the open page holds a release to parse.
   */
  hasRelease?: () => boolean;
  /** The audio formats supported by this store. */
  supports: StoreFormatOptions;
  /**
   * Optional lifecycle hook invoked right before `parse()`. Use it for any host-page side-effect
   * that needs to settle before scraping, e.g. nudging an SPA to render hidden DOM, triggering a
   * lazy data load, scrolling into view. Failures must be swallowed by the hook itself; the parse
   * flow continues regardless.
   *
   * @returns A promise or void.
   */
  beforeParse?: () => Promise<void> | void;
  /**
   * Extracts the full release data from the store's current page.
   *
   * @returns A promise that resolves to the standardized release data.
   */
  parse: () => Promise<ReleaseData>;
}

/**
 * Represents the parsed data for an individual track.
 */
export interface TrackData {
  /** The track's position (e.g. "1", "A1"). */
  pos: string;
  /** The main artists credited for this track. */
  artists: ArtistCredit[];
  /** Additional contributors (e.g. remixers, producers). */
  extraartists: ArtistCredit[];
  /** The track title. */
  title: string;
  /** The track duration in the M:SS or H:MM:SS format. */
  duration: string;
  /** The track's Beats Per Minute, if available. */
  bpm?: number;
  /** Whether the store marks it as a bonus track; the release notes name it. */
  isBonus?: boolean;
}

/**
 * Describes the physical or digital format of the Discogs release.
 */
export interface DiscogsFormat {
  /** The name of the format (e.g. "File", "Vinyl"). */
  name: string;
  /** The quantity of items in this format (e.g. "1", "2"). */
  qty: string;
  /** The file format and the format descriptions (e.g. ["MP3", "EP"]). */
  desc: string[];
  /** Free-text description for the format. */
  text: string;
}

/**
 * Represents a label and catalog number combination in Discogs.
 */
export interface DiscogsLabel {
  /** The name of the record label. */
  name: string;
  /** The catalog number for this release. */
  catno: string;
}

/**
 * Represents a track formatted specifically for Discogs ingestion.
 */
export interface DiscogsTrack {
  /** The track's position code (e.g. "1", "A1"). */
  pos: string;
  /** The main artists credited for this track. */
  artists: ArtistCredit[];
  /** Additional contributors for this track. */
  extraartists: ArtistCredit[];
  /** The track title. */
  title: string;
  /** The track duration. */
  duration: string;
}

/**
 * Represents the structure expected by the Discogs submission payload and UI preview.
 */
export interface DiscogsPayloadData {
  /** The direct URL to the full-resolution cover image. */
  cover: string | null;
  /** The overall release title. */
  title: string;
  /** The main artists credited for the entire release. */
  artists: ArtistCredit[];
  /** Additional contributors credited for the entire release. */
  extraartists: ArtistCredit[];
  /** The release country. */
  country: string;
  /** The release date (YYYY-MM-DD or similar standard format). */
  released: string;
  /** List of labels and catalog numbers. */
  labels: DiscogsLabel[];
  /** List of formats. */
  format: DiscogsFormat[];
  /** The tracks included in the release. */
  tracks: DiscogsTrack[];
  /** Release notes (e.g. store URLs, context). */
  notes: string;
  /** Submission notes (context for the submission). */
  submissionNotes: string;
}

/**
 * The standardized raw release data parsed from a digital store.
 */
export interface ReleaseData {
  /** The direct URL to the thumbnail cover image. */
  thumb: string | null;
  /** The direct URL to the full-resolution cover image. */
  cover: string | null;
  /** The overall release title. */
  title: string;
  /** The title before the cleaning, which cuts words such as "Remastered" that tell the format. */
  rawTitle?: string | null;
  /** The main artists credited for the entire release. */
  artists: ArtistCredit[];
  /** Additional contributors credited for the entire release. */
  extraartists: ArtistCredit[];
  /** The primary label name (if parsed directly). */
  label: string | null;
  /** The catalog number (if available). */
  number?: string | null;
  /** The release country. */
  country?: string | null;
  /** The release date. */
  released: string | null;
  /** True when the store shows that this release is sold in 24-bit. */
  is24Bit?: boolean;
  /** The parsed tracks. */
  tracks: TrackData[];
  /** Release notes (e.g. store URLs, context). */
  notes?: string;
  /** Submission notes (context for the submission). */
  submissionNotes?: string;
}

/**
 * Options configuring how the Discogs payload is built.
 */
export interface BuildPayloadOptions {
  /** The chosen audio format (e.g. "MP3", "WAV"). */
  format?: string;
  /** Manually selected format descriptions (e.g. ["Deluxe Edition", "EP"]). */
  descriptions?: string[];
  /** Custom free-text for the format (e.g. "320 kbps", "Remastered"). */
  formatText?: string;
  /** User-edited country. */
  country?: string;
}

/**
 * The final output required to submit a draft to Discogs.
 */
export interface DiscogsPayload {
  /** A strictly structured preview object. */
  _previewObject: DiscogsPayloadData;
  /** The JSON string representing the full submission data payload. */
  full_data: string;
  /** Additional submission notes injected into the submission flow. */
  sub_notes: string;
}
