import type { ArtistCredit, ReleaseData, TrackData } from '@/types';
import { ALIAS_JOINER_PATTERN, ARTIST_CREDIT_ROLES, ARTIST_JOINERS, BRACKETED_ALIAS_PATTERN, COMBINED_CREDIT_PATTERN, COMBINED_ROLE_PATTERN, CREDIT_PATTERN, joinerPattern, MIN_VARIOUS_ARTISTS, NEXT_CREDIT_PATTERN, OPEN_COMBINED_CREDIT_PATTERN, oxfordPattern, PRESENTER_JOINER_PATTERN, REMIX_ROLE_PATTERN, SHORT_FEAT_PATTERN, STUDIO_ROLE_PATTERN, VARIOUS_ARTIST_NAME, VARIOUS_ARTISTS, VERSION_END_PATTERN } from '@/config';
import { escapeRegExp } from '@/utils/regex';
import { capitalizeName, cleanString } from '@/utils/string';

/** The longest phrase, in characters, that can be an artist credit. */
const MAX_CREDIT_LENGTH = 150;
/** The most words one name of a credit can have. */
const MAX_NAME_WORDS = 5;
/** A guest of two or three words and a band of up to five: "Artist Name of Long Band Name". An article starts prose. */
const MEMBER_OF_BAND_PATTERN = /^(?!(?:the|an?)\s)\S+(?:\s+\S+){1,2}\s+of\s+\S+(?:\s+\S+){0,4}$/i;
/** The most artists a release lists by name before it becomes a "Various" one. */
const MAX_RELEASE_ARTISTS = 5;
/** Promotional words that disqualify a captured phrase from being treated as an artist credit. */
const PROMO_BLACKLIST_PATTERN = /\b(?:tracks?|music|album|exclusive|material|songs?|ep|lp|release|available|digital|vinyl|download|stream|out\s+now|listen|debut|compilation|collection)\b/i;
/** Lowercased tokens that legitimately precede a full stop inside a name (titles/abbreviations). */
const NAME_PREFIXES = new Set(['mr', 'mrs', 'dr', 'st', 'vs', 'feat', 'ft', 'prof', 'bros', 'inc', 'ltd', 'vol']);

/**
 * Tells whether a captured string is likely a credit (artist name) and not ordinary
 * descriptive text (prose).
 *
 * @param text - The string to check.
 * @param canNameBand - Whether a name may be longer when it ends with a band: "Artist Name of Long Band Name".
 * @returns True if it looks like an artist name, false for prose (e.g. "Includes digital bonus tracks").
 *
 * @example
 * ```typescript
 * console.log(isValidCreditPhrase('Artist Name')); // true
 * console.log(isValidCreditPhrase('This album was recorded in 1999')); // false
 * ```
 */
export function isValidCreditPhrase(text: string, canNameBand = false): boolean {
  if (!text || text.length > MAX_CREDIT_LENGTH) {
    return false;
  }

  if (PROMO_BLACKLIST_PATTERN.test(text)) {
    return false;
  }

  const blocks = text.split(joinerPattern).filter(Boolean);
  const hasLongSentence = blocks.some((block) => {
    const cleanBlock = block.trim().replace(/[.,;!"'()[\]{}<>:]/g, '');

    if (canNameBand && MEMBER_OF_BAND_PATTERN.test(cleanBlock)) {
      return false;
    }

    return cleanBlock.split(/\s+/).filter(Boolean).length > MAX_NAME_WORDS;
  });

  return !hasLongSentence;
}

/**
 * Tells whether a credit names only a mixing or editing engineer: "Mixed by Artist".
 *
 * @param credit - The text that starts with the roles of the credit.
 * @returns True if no other role stands in front of "by".
 */
function isStudioCredit(credit: string): boolean {
  const roles = credit.match(CREDIT_PATTERN)?.[0].match(COMBINED_ROLE_PATTERN) ?? [];

  return roles.length > 0 && roles.every(role => STUDIO_ROLE_PATTERN.test(role));
}

/**
 * Splits a text in front of every further credit. The text in front must be a credit itself or end
 * with the name of a version: "Remastered & Remixed: Album Title" is an ordinary title.
 *
 * @param text - The text to split.
 * @returns The parts, `['Produced by One', 'Mixed by Two']` for `Produced by One, Mixed by Two`.
 */
function splitCredits(text: string): string[] {
  const parts: string[] = [];
  let start = 0;

  for (const separator of text.matchAll(NEXT_CREDIT_PATTERN)) {
    const front = text.slice(start, separator.index);
    const nextStart = separator.index + separator[0].length;
    const isAfterVersion = VERSION_END_PATTERN.test(` ${front}`) && !isStudioCredit(text.slice(nextStart));

    if (CREDIT_PATTERN.test(front) || isAfterVersion) {
      parts.push(front);

      start = nextStart;
    }
  }

  return [...parts, text.slice(start)];
}

/**
 * Finds the roles to credit in a combined credit. "Mixed" and "Edited" next to other roles are the
 * work of an engineer, not a remix. Several remix roles are one credit, as the title keeps it.
 *
 * @param roles - The roles in front of "by", e.g. "Written, Produced & Mixed".
 * @returns The role keywords, or an empty list when there is nothing to split.
 */
function getCombinedRoles(roles: string): string[] {
  const creditRoles = (roles.match(COMBINED_ROLE_PATTERN) ?? []).filter(role => !STUDIO_ROLE_PATTERN.test(role));
  const remixRole = creditRoles.find(role => REMIX_ROLE_PATTERN.test(role));

  return creditRoles.filter(role => role === remixRole || !REMIX_ROLE_PATTERN.test(role));
}

/**
 * Gives each role of a combined credit its own brackets, so every role is credited.
 *
 * @param text - The text to split the credits in.
 * @param cleanNames - Cleans the text after "by".
 * @returns The text with `(Written by Artist) (Produced by Artist)` for `(Written & Produced by Artist)`.
 */
function separateCombinedRoles(text: string, cleanNames: (names: string) => string): string {
  const separatedText = splitCredits(
    text.replace(/([([])([^()[\]]+)([)\]])/g, (_group, opening: string, content: string, closing: string) => {
      const [firstPart, ...credits] = splitCredits(content);
      const parts = [firstPart, ...credits.filter(credit => !isStudioCredit(credit))];

      return parts.map(part => `${opening}${part}${closing}`).join(' ');
    }),
  ).join(', ');
  const bracketedText = separatedText.replace(COMBINED_CREDIT_PATTERN, (credit: string, opening: string, roles: string, names: string, closing: string) => {
    const creditRoles = getCombinedRoles(roles);
    const isSubtitle = credit.includes(`${roles}:`) && creditRoles.every(role => REMIX_ROLE_PATTERN.test(role));

    if (creditRoles.length === 0 || isSubtitle || !isValidCreditPhrase(names)) {
      return credit;
    }

    return creditRoles.map(role => `${opening}${role} By${names}${closing}`).join(' ');
  });

  return bracketedText.replace(OPEN_COMBINED_CREDIT_PATTERN, (credit: string, roles: string, rawNames: string) => {
    const creditRoles = getCombinedRoles(roles);
    const names = cleanNames(rawNames);

    if (creditRoles.every(role => REMIX_ROLE_PATTERN.test(role)) || !isValidCreditPhrase(names)) {
      return credit;
    }

    return creditRoles.map(role => `(${role} By ${names.trim()})`).join(' ');
  });
}

/**
 * Leaves out the other names of an artist: Discogs credits the one in front of "aka".
 *
 * @param parts - A text split by `joinerPattern`: the names at even places, the joiners between them.
 * @returns The parts without "aka" and the name after it.
 *
 * @example
 * ```typescript
 * removeAliases(['Artist One', ' aka', ' Artist Two', ' &', ' Artist Three']); // ['Artist One', ' &', ' Artist Three']
 * ```
 */
export function removeAliases(parts: string[]): string[] {
  const isAlias = (index: number) => index % 2 === 0 && ALIAS_JOINER_PATTERN.test(parts[index - 1]?.trim() ?? '');

  // The joiner "aka" stands right in front of the alias
  return parts.filter((_part, index) => !isAlias(index) && !isAlias(index + 1));
}

/**
 * Parses a string containing one or more artists separated by joiners (e.g. ",", "&", "vs").
 * An artist who presents another one also gets the role "Presenter".
 *
 * @param artistString - Raw string to parse.
 * @param extraArtists - Optional array to collect any side-effect credits found.
 * @returns An array of normalized ArtistCredit objects.
 *
 * @example
 * ```typescript
 * const extraArtists = [];
 * const credits = parseArtists('Artist One & Artist Two feat. Artist Three', extraArtists);
 * // credits: [{ name: 'Artist One', join: '&' }, { name: 'Artist Two', join: ',' }]
 * // extraArtists: [{ name: 'Artist Three', role: 'Featuring' }]
 * ```
 */
export function parseArtists(artistString: string | null | undefined, extraArtists: ArtistCredit[] | null = null): ArtistCredit[] {
  if (!artistString) {
    return [];
  }

  let processedString = artistString
    .replace(SHORT_FEAT_PATTERN, 'feat. ')
    .replace(BRACKETED_ALIAS_PATTERN, '')
    .replace(oxfordPattern, ' $1 ');

  if (extraArtists) {
    processedString = extractExtraArtists(processedString, extraArtists);
  }

  const parts = removeAliases(processedString.split(joinerPattern));
  const artists: ArtistCredit[] = [];

  for (let index = 0; index < parts.length; index += 2) {
    const rawName = parts[index].trim();
    const join = parts[index + 1] || null;

    if (rawName) {
      const name = normalizeArtistName(rawName, extraArtists);

      if (name) {
        const originalJoin = join && ARTIST_JOINERS.find(joiner => joiner.toLowerCase() === join.trim().toLowerCase());

        artists.push({ name, join: originalJoin || join || ',' });

        if (extraArtists && join && PRESENTER_JOINER_PATTERN.test(join.trim())) {
          const presenters = artists.filter(artist => !extraArtists.some(existing => existing.name === artist.name && existing.role === 'Presenter'));

          extraArtists.push(...presenters.map(presenter => ({ name: presenter.name, role: 'Presenter' })));
        }
      }
    }
  }

  return artists;
}

/**
 * Scans text for artist credits (e.g. "Remix by...", "feat. ...") using patterns.
 * Adds each found credit to `extraArtists` and removes it from the text.
 *
 * @param text - The text to scan.
 * @param extraArtists - Mutated array where found credits are stored.
 * @param preserveRoles - List of roles that stay in the text (e.g. "Remix" often stays in a title).
 * @param cleanNames - Cleans the names of a credit before they are checked; an empty result is no credit.
 * @returns Cleaned text with credits removed (unless preserved).
 *
 * @example
 * ```typescript
 * const extra = [];
 * const clean = extractExtraArtists('Track Title (Remix by Artist One)', extra);
 * // clean: 'Track Title'
 * // extra: [{ name: 'Artist One', role: 'Remix' }]
 * ```
 */
export function extractExtraArtists(text: string, extraArtists: ArtistCredit[], preserveRoles: string[] = [], cleanNames = (names: string): string => names): string {
  if (!text) {
    return '';
  }

  let processedText = separateCombinedRoles(text, cleanNames);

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
            const previousChunk = chunks[chunkIndex - 1];
            const words = previousChunk.split(/\s+/);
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

        cleanCapture = cleanNames(cleanCapture);

        // Only a guest in the brackets of a title: a line of the description is prose more often
        if (isValidCreditPhrase(cleanCapture, role === 'Featuring' && /^[([]/.test(fullMatch))) {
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

  // The separators in front of removed credits: "Club Mix, Produced by Artist"
  if (processedText !== text) {
    processedText = processedText.replace(/[\s,/;]+(?=[)\]]|$)/g, '').replace(/\s+(?=[,;])/g, '');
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

  return capitalizeName(name);
}

/**
 * Cleans and standardizes artist names while extracting extra credits.
 *
 * @param artists - The raw artist string or array of strings.
 * @param extraArtists - Mutated array for passing along side-effect credits.
 * @returns A normalized array of ArtistCredit objects, or one blank artist to fill in when the store gives none.
 *
 * @example
 * ```typescript
 * const credits = normalizeArtists('artist name', []); // [{ name: 'Artist Name', join: ',' }]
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
 *
 * @param name - The name to match.
 * @returns A case-insensitive pattern.
 */
function createNameRegex(name: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(name)}(?![\\p{L}\\p{N}])`, 'iu');
}

/**
 * Checks whether a text has the name as whole words.
 *
 * @param text - The text to search.
 * @param name - The name to find.
 * @returns True if the name is there.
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
 *
 * @example
 * ```typescript
 * const credits = [];
 * const artists = [{ name: 'Artist One', join: '&' }, { name: 'Artist Two', join: ',' }];
 * creditListedRemixers(artists, 'Track Title (Artist Two Remix)', credits); // [{ name: 'Artist One', join: ',' }]
 * // credits: [{ name: 'Artist Two', role: 'Remix' }]
 * ```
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
 *
 * @example
 * ```typescript
 * // "Artist Two" performs no track and has a "Remix" credit on one of them
 * removeReleaseGuests([{ name: 'Artist One', join: '&' }, { name: 'Artist Two', join: ',' }], tracks);
 * // [{ name: 'Artist One', join: ',' }]
 * ```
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
 * Reduces a name to the form in which two spellings of it are equal.
 *
 * @param name - The name of an artist.
 * @returns The lowercased name; stores write "é" as one character or as two.
 */
function toNameKey(name: string): string {
  return name.trim().normalize('NFC').toLowerCase();
}

/**
 * Credits a guest once. A featured artist of a track is not its main artist too, and the release does not repeat
 * a "Featuring" of its tracks: Discogs does not allow the same credit in both places.
 *
 * @param release - The parsed release.
 * @returns A copy of the release without the repeated guests.
 *
 * @example
 * ```typescript
 * // The track has the artists "Artist One" and "Artist Two" and the credit "Featuring: Artist Two"
 * removeRepeatedGuests(release).tracks[0].artists; // [{ name: 'Artist One', join: ',' }]
 * ```
 */
export function removeRepeatedGuests<Release extends Pick<ReleaseData, 'tracks' | 'extraartists'>>(release: Release): Release {
  const getGuests = (credits: ArtistCredit[]) => new Set(credits.filter(({ role }) => role === 'Featuring').map(({ name }) => toNameKey(name)));
  const tracks = release.tracks.map((track) => {
    const guests = getGuests(track.extraartists);
    const others = track.artists.filter(({ name }) => !guests.has(toNameKey(name)));

    if (others.length === track.artists.length) {
      return track;
    }

    if (others.length > 0) {
      return { ...track, artists: closeArtistList(others) };
    }

    // Nobody else performs the track, so the credit is the wrong one
    const performers = new Set(track.artists.map(({ name }) => toNameKey(name)));

    return { ...track, extraartists: track.extraartists.filter(({ name, role }) => role !== 'Featuring' || !performers.has(toNameKey(name))) };
  });
  const trackNames = new Set(tracks.flatMap(track => [...getGuests(track.extraartists), ...track.artists.map(({ name }) => toNameKey(name))]));

  return {
    ...release,
    tracks,
    extraartists: release.extraartists.filter(({ name, role }) => role !== 'Featuring' || !trackNames.has(toNameKey(name))),
  };
}

/**
 * Builds the initials of a name: "The Long Artist Name" is also known as "LAN".
 *
 * @param name - The name of an artist.
 * @returns The lowercased initials without the article, or an empty string when there are fewer than three.
 */
function getInitials(name: string): string {
  const words = toNameKey(name).split(/\s+/).filter(word => word !== 'the');

  return words.length > 2 ? words.map(word => word[0]).join('') : '';
}

/**
 * Names a compilation "Various" when the store shows its label or curator as the artist: many artists perform
 * the tracks, and the artist of the release neither performs nor remixes any of them.
 *
 * @param artists - The artists of the release.
 * @param tracks - The parsed tracks.
 * @returns "Various", or the same list when the artists take part in the release.
 *
 * @example
 * ```typescript
 * replaceCompilationArtist([{ name: 'Label Name', join: ',' }], tracks); // [{ name: 'Various', join: ',' }]
 * ```
 */
export function replaceCompilationArtist(artists: ArtistCredit[], tracks: TrackData[]): ArtistCredit[] {
  const releaseNames = new Set(artists.flatMap(({ name }) => [toNameKey(name), getInitials(name)]));
  const performers = new Set(tracks.map(track => toNameKey(track.artists[0]?.name ?? '')).filter(Boolean));
  const isOwnTrack = (track: TrackData) => {
    const versions = track.title.match(/[([][^()[\]]*[)\]]/g) ?? [];

    return track.artists.some(({ name }) => releaseNames.has(toNameKey(name)))
      || versions.some(version => artists.some(({ name }) => hasName(version, name)));
  };

  if (performers.size < MIN_VARIOUS_ARTISTS || tracks.some(isOwnTrack)) {
    return artists;
  }

  return [{ name: VARIOUS_ARTIST_NAME, join: ',' }];
}

/**
 * Gives the last artist the default joiner: the artist it led to may be gone.
 *
 * @param artists - The artists left in the list.
 * @returns A copy of the list with the last joiner replaced.
 */
function closeArtistList(artists: ArtistCredit[]): ArtistCredit[] {
  return artists.map((artist, index) => (index === artists.length - 1 ? { ...artist, join: ',' } : artist));
}

/**
 * Normalizes and standardizes the release-level artist list.
 *
 * Logic flow:
 * 1. "Compiled By" artists become primary if found.
 * 2. A list of more than `MAX_RELEASE_ARTISTS` artists becomes "Various".
 * 3. A "Various Artists" expression in any known language becomes "Various".
 *
 * @param rawArtists - Original artist string or array from store.
 * @param extraArtists - Current collected credits (used for compiler detection).
 * @returns Standardized Discogs-ready artist list.
 *
 * @example
 * ```typescript
 * const artists = normalizeMainArtists('Various Artists', null);
 * // [{ name: 'Various', join: ',' }]
 * ```
 */
export function normalizeMainArtists(rawArtists: string | string[] | null | undefined, extraArtists: ArtistCredit[] | null = null): ArtistCredit[] {
  const normalized = normalizeArtists(rawArtists, extraArtists);

  if (Array.isArray(extraArtists)) {
    const compilers = extraArtists.filter(artist => artist.role === 'Compiled By');

    if (compilers.length > 0) {
      // A store may give the same compiler twice, once with a shorter name: the longer one stays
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

  // `search`, not `test`: the patterns are global, so `test` would resume from its previous match
  const isVariousArtists = normalized.length > MAX_RELEASE_ARTISTS
    || normalized.some(artist => VARIOUS_ARTISTS.some(pattern => artist.name.search(pattern) !== -1));

  return isVariousArtists ? [{ name: VARIOUS_ARTIST_NAME, join: ',' }] : normalized;
}

/**
 * Splits the role of a credit into the single roles it names.
 *
 * @param role - The role, with several ones separated by a comma.
 * @returns The single roles, none for an empty role.
 *
 * @example
 * ```typescript
 * splitRoles('Written-By, Producer'); // ['Written-By', 'Producer']
 * ```
 */
export function splitRoles(role: string | undefined): string[] {
  return (role ?? '').split(',').map(name => name.trim()).filter(Boolean);
}

/**
 * Merges multiple credits for the same artist into a single entry with combined roles.
 *
 * @param artists - List of potentially duplicate artist credits.
 * @returns Unified list with deduplicated names and merged roles.
 *
 * @example
 * ```typescript
 * const grouped = groupExtraArtists([
 *   { name: 'Artist Name', role: 'Producer' },
 *   { name: 'Artist Name', role: 'Mastered By' },
 * ]);
 * // [{ name: 'Artist Name', role: 'Mastered By, Producer' }]
 * ```
 */
export function groupExtraArtists(artists: ArtistCredit[]): ArtistCredit[] {
  if (!Array.isArray(artists) || !artists.length) {
    return [];
  }

  // The lowercased name leads to the first casing found
  const nameKeys = new Map<string, string>();
  const roleGroups = new Map<string, Set<string>>();

  artists.forEach((artist) => {
    if (!artist.name || !artist.role) {
      return;
    }

    const trimmedName = artist.name.trim();
    const normalizedName = trimmedName.toLowerCase();

    if (!nameKeys.has(normalizedName)) {
      nameKeys.set(normalizedName, trimmedName);
      roleGroups.set(normalizedName, new Set());
    }

    splitRoles(artist.role).forEach(role => roleGroups.get(normalizedName)!.add(role));
  });

  return Array.from(nameKeys.entries()).map(([key, name]) => {
    const roles = Array.from(roleGroups.get(key)!).sort((roleA, roleB) => roleA.localeCompare(roleB));

    return {
      name,
      role: roles.join(', '),
    };
  });
}
