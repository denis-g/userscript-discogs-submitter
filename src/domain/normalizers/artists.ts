import type { ArtistCredit, TrackData } from '@/types';
import { ARTIST_CREDIT_ROLES, ARTIST_JOINERS, joinerPattern, oxfordPattern, REMOVE_FROM_ARTIST, VARIOUS_ARTISTS } from '@/config';
import { capitalizeString, cleanString } from '@/utils/string';

/** Promotional words that disqualify a captured phrase from being treated as an artist credit. */
const PROMO_BLACKLIST_PATTERN = /\b(?:tracks?|music|album|exclusive|material|songs?|ep|lp|release|available|digital|vinyl|download|stream|out\s+now|listen|debut|compilation|collection)\b/i;
/** Lowercased tokens that legitimately precede a full stop inside a name (titles/abbreviations). */
const NAME_PREFIXES = new Set(['mr', 'mrs', 'dr', 'st', 'vs', 'feat', 'ft', 'prof', 'bros', 'inc', 'ltd', 'vol']);

/**
 * Heuristic check to determine if a captured string is likely a credit (artist name)
 * or just ordinary descriptive text (prose).
 *
 * @param text - The string to check.
 * @returns True if it looks like a valid artist name, false if it is likely prose
 *          (e.g. "Includes digital bonus tracks").
 *
 * @example
 * ```typescript
 * console.log(isValidCreditPhrase('Artist Name')); // true
 * console.log(isValidCreditPhrase('This album was recorded in 1999')); // false
 * ```
 */
export function isValidCreditPhrase(text: string | null | undefined): boolean {
  if (!text || text.length > 150) {
    return false;
  }

  // Remove common promotional words
  if (PROMO_BLACKLIST_PATTERN.test(text)) {
    return false;
  }

  const blocks = text.split(joinerPattern).filter(Boolean);
  const hasLongSentence = blocks.some((block) => {
    const cleanBlock = block.trim().replace(/[.,;!"'()[\]{}<>:]/g, '');

    return cleanBlock.split(/\s+/).filter(Boolean).length > 5;
  });

  return !hasLongSentence;
}

/**
 * Parses a string containing one or more artists separated by joiners (e.g., ",", "&", "feat").
 *
 * @param artistString - Raw string to parse.
 * @param extraArtists - Optional array to collect any side-effect credits found.
 * @returns An array of normalized ArtistCredit objects.
 *
 * @example
 * ```typescript
 * const extraArtists = [];
 * const credits = parseArtists('Artist One & Artist Two feat. Artist Three', extraArtists);
 * // credits: [{name: "Artist One", join: "&"}, {name: "Artist Two", join: ","}]
 * // extraArtists: [{name: "Artist Three", role: "Featuring"}]
 * ```
 */
export function parseArtists(artistString: string | null | undefined, extraArtists: ArtistCredit[] | null = null): ArtistCredit[] {
  if (!artistString) {
    return [];
  }

  let processedString = artistString;

  if (oxfordPattern) {
    processedString = artistString.replace(oxfordPattern, ' $1 ');
  }

  if (extraArtists) {
    processedString = extractExtraArtists(processedString, extraArtists);
  }

  const parts = processedString.split(joinerPattern);
  const artists: ArtistCredit[] = [];

  for (let index = 0; index < parts.length; index += 2) {
    const rawName = parts[index].trim();
    const join = parts[index + 1] || null;

    if (rawName) {
      const name = normalizeArtistName(rawName, extraArtists);

      if (name) {
        const originalJoin = join && ARTIST_JOINERS.find(joiner => joiner.toLowerCase() === join.trim().toLowerCase());

        artists.push({ name, join: originalJoin || join || ',' });
      }
    }
  }

  return artists;
}

/**
 * Scans text for artist credits (e.g. "Remix by...", "feat. ...") using patterns.
 * When found, it adds the credit to the extraArtists array and removes it from the original text.
 *
 * @param text - The text to scan.
 * @param extraArtists - Mutated array where found credits are stored.
 * @param preserveRoles - List of roles that should NOT be removed from the text (e.g., "Remix" often stays in title).
 * @returns Cleaned text with credits removed (unless preserved).
 *
 * @example
 * ```typescript
 * const extra = [];
 * const clean = extractExtraArtists('Track Title (Remix by Artist One)', extra);
 * // clean: "Track Title"
 * // extra: [{name: "Artist One", role: "Remix"}]
 * ```
 */
export function extractExtraArtists(text: string, extraArtists: ArtistCredit[], preserveRoles: string[] = []): string {
  if (!text) {
    return '';
  }

  let processedText = text;

  for (const [role, patterns] of Object.entries(ARTIST_CREDIT_ROLES)) {
    for (const pattern of patterns) {
      processedText = processedText.replace(pattern, (fullMatch, capturedName) => {
        if (typeof capturedName !== 'string') {
          return fullMatch;
        }

        let cleanCapture = capturedName.replace(/[:,;\s]+$/, '').replace(/(?<!\b[a-z])\.\s*$/i, '').trim();
        const chunks = cleanCapture.split(/\.\s+/);

        if (chunks.length > 1) {
          let validName = chunks[0];

          for (let chunkIndex = 1; chunkIndex < chunks.length; chunkIndex++) {
            const prevChunk = chunks[chunkIndex - 1];
            const words = prevChunk.split(/\s+/);
            const lastWord = words.at(-1)?.toLowerCase() || '';

            if (lastWord.length === 1 || NAME_PREFIXES.has(lastWord)) {
              validName += `. ${chunks[chunkIndex]}`;
            }
            else {
              break;
            }
          }

          cleanCapture = validName;
        }

        if (isValidCreditPhrase(cleanCapture)) {
          const items = parseArtists(cleanCapture, extraArtists);

          items.forEach((artist) => {
            if (artist.name && !extraArtists.some(existing => existing.name === artist.name && existing.role === role)) {
              extraArtists.push({ name: artist.name, role });
            }
          });

          return preserveRoles.includes(role) ? fullMatch : '';
        }

        return fullMatch;
      });
    }
  }

  return processedText.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Cleans and capitalizes a single artist name, moving any credits found in it to `extraArtists`.
 *
 * @param rawName - One artist name, already split from its neighbors.
 * @param extraArtists - Mutated array for passing along side-effect credits.
 * @returns The normalized name, or an empty string if nothing is left of it.
 */
function normalizeArtistName(rawName: string, extraArtists: ArtistCredit[] | null): string {
  let name = cleanString(rawName) ?? '';

  if (extraArtists) {
    name = extractExtraArtists(name, extraArtists);
  }

  for (const pattern of REMOVE_FROM_ARTIST) {
    name = name.replace(pattern, '').trim();
  }

  return capitalizeString(name);
}

/**
 * Cleans and standardizes artist names while extracting extra credits.
 *
 * @param artists - The raw artist string or array of strings.
 * @param extraArtists - Mutated array for passing along side-effect credits.
 * @returns A normalized array of ArtistCredit objects.
 *
 * @example
 * ```typescript
 * const credits = normalizeArtists('Raw Name', []);
 * ```
 */
export function normalizeArtists(artists: string | string[] | null | undefined, extraArtists: ArtistCredit[] | null = null): ArtistCredit[] {
  if (!artists) {
    return [{ name: '', join: ',' }];
  }

  return parseArtists(Array.isArray(artists) ? artists.filter(Boolean).join(', ') : artists, extraArtists);
}

/**
 * Builds the pattern of a name as whole words.
 */
function createNameRegex(name: string): RegExp {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  return new RegExp(`(?<![\\p{L}\\p{N}])${escapedName}(?![\\p{L}\\p{N}])`, 'iu');
}

/**
 * Checks whether a text has the name as whole words.
 */
function hasName(text: string, name: string): boolean {
  return createNameRegex(name).test(text);
}

/**
 * Moves the remixers from the track artists to the credits, for a store that lists them together.
 * A remixer is an artist named in the brackets of a version: `(Artist Two Club Remix)`. The first
 * artist stays: a store lists the performer there, who may remix the track too.
 *
 * @param artists - The artists of the track.
 * @param title - The normalized track title.
 * @param extraArtists - The credits of the track; the listed name replaces a longer or a shorter one.
 * @returns The artists without the remixers.
 */
export function creditListedRemixers(artists: ArtistCredit[], title: string, extraArtists: ArtistCredit[]): ArtistCredit[] {
  const versions = title.match(/[([][^()[\]]*\b(?:remix|rmx|mix|edit|rework|version|dub)\b[^()[\]]*[)\]]/gi) ?? [];
  const remixers = artists.slice(1).filter(({ name }) => name && versions.some(version => hasName(version, name)));

  if (remixers.length === 0) {
    return artists;
  }

  // A shorter credit is a cut name, unless the version names it on its own too
  const otherNames = remixers.reduce((text, { name }) => text.replace(createNameRegex(name), ''), versions.join(' '));
  const isListed = (name: string) => remixers.some(remixer => hasName(name, remixer.name) || (hasName(remixer.name, name) && !hasName(otherNames, name)));
  const otherCredits = extraArtists.filter(({ name, role }) => role !== 'Remix' || !isListed(name));

  extraArtists.splice(0, extraArtists.length, ...otherCredits, ...remixers.map(({ name }) => ({ name, role: 'Remix' })));

  return closeArtistList(artists.filter(artist => !remixers.includes(artist)));
}

/**
 * Leaves out the release artists who only remix its tracks or are featured on them.
 *
 * @param artists - The artists of the release.
 * @param tracks - The parsed tracks, with the guests in their credits.
 * @returns The artists without the guests, or the same list when nobody else is in it.
 */
export function removeReleaseGuests(artists: ArtistCredit[], tracks: TrackData[]): ArtistCredit[] {
  const performers = new Set(tracks.flatMap(track => track.artists.map(({ name }) => name.toLowerCase())));
  const guests = new Set(tracks.flatMap(track => track.extraartists
    .filter(({ role }) => role === 'Remix' || role === 'Featuring')
    .map(({ name }) => name.toLowerCase())));
  const others = artists.filter(({ name }) => performers.has(name.toLowerCase()) || !guests.has(name.toLowerCase()));

  return others.length > 0 ? closeArtistList(others) : artists;
}

/**
 * Gives the last artist the default joiner: the artist it led to may be gone.
 */
function closeArtistList(artists: ArtistCredit[]): ArtistCredit[] {
  return artists.map((artist, index) => (index === artists.length - 1 ? { ...artist, join: ',' } : artist));
}

/**
 * Normalizes and standardizes the release-level artist list.
 *
 * Logic flow:
 * 1. "Compiled By" artists become primary if found.
 * 2. Long artist lists (more than 5) default to "Various".
 * 3. Fallbacks to common "Various Artists" expressions.
 *
 * @param rawArtists - Original artist string or array from store.
 * @param extraArtists - Current collected credits (used for compiler detection).
 * @returns Standardized Discogs-ready artist list.
 *
 * @example
 * ```typescript
 * const artists = normalizeMainArtists('Various Artists', null);
 * // [{name: 'Various', join: ','}]
 * ```
 */
export function normalizeMainArtists(rawArtists: string | string[] | null | undefined, extraArtists: ArtistCredit[] | null = null): ArtistCredit[] {
  const normalized = normalizeArtists(rawArtists, extraArtists);

  if (Array.isArray(extraArtists)) {
    const compilers = extraArtists.filter(artist => artist.role === 'Compiled By');

    if (compilers.length > 0) {
      // Deduplicate compilers: keep the most complete name
      const compilerMap = new Map<string, string>();

      compilers.forEach((compiler) => {
        const normalizedName = compiler.name.toLowerCase();
        let found = false;

        for (const [existingName] of compilerMap.entries()) {
          if (existingName.includes(normalizedName) || normalizedName.includes(existingName)) {
            if (normalizedName.length > existingName.length) {
              compilerMap.delete(existingName);
              compilerMap.set(normalizedName, compiler.name);
            }

            found = true;

            break;
          }
        }

        if (!found) {
          compilerMap.set(normalizedName, compiler.name);
        }
      });

      return Array.from(compilerMap.values()).map(name => ({ name, join: ',' }));
    }
  }

  // If there are too many artists, default to "Various"
  if (normalized.length > 5) {
    return [{ name: 'Various', join: ',' }];
  }

  if (VARIOUS_ARTISTS.length > 0) {
    // `search`, not `test`: the patterns are global, so `test` would resume from its previous match
    const isVA = normalized.some(artist => VARIOUS_ARTISTS.some(pattern => artist.name.search(pattern) !== -1));

    if (isVA) {
      return [{ name: 'Various', join: ',' }];
    }
  }

  return normalized;
}

/**
 * Merges multiple credits for the same artist into a single entry with combined roles.
 *
 * @param artists - List of potentially duplicate artist credits.
 * @returns Unified list with deduplicated names and merged roles.
 *
 * @example
 * ```typescript
 * const grouped = groupExtraArtists([{name: "Artist Name", role: "Producer"}, {name: "Artist Name", role: "Mixer"}]);
 * // [{name: "Artist Name", role: "Producer, Mixer"}]
 * ```
 */
export function groupExtraArtists(artists: ArtistCredit[]): ArtistCredit[] {
  if (!Array.isArray(artists) || !artists.length) {
    return [];
  }

  // Use a map to track casing: normalizedName -> originalCasing
  const nameKeys = new Map<string, string>();
  const roleGroups = new Map<string, Set<string>>();

  artists.forEach((artist) => {
    if (!artist.name || !artist.role) {
      return;
    }

    const trimmedName = artist.name.trim();
    const normalizedName = trimmedName.toLowerCase();

    // Preserve the first encountered casing
    if (!nameKeys.has(normalizedName)) {
      nameKeys.set(normalizedName, trimmedName);
      roleGroups.set(normalizedName, new Set());
    }

    roleGroups.get(normalizedName)!.add(artist.role.trim());
  });

  return Array.from(nameKeys.entries()).map(([key, name]) => {
    const roles = Array.from(roleGroups.get(key)!).sort((roleA, roleB) => roleA.localeCompare(roleB));

    return {
      name,
      role: roles.join(', '),
    };
  });
}
