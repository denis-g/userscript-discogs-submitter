import type { ArtistCredit } from '@/types';
import { describe, expect, it } from 'vitest';
import { creditListedRemixers, groupExtraArtists, normalizeArtists, normalizeMainArtists, parseArtists } from '../artists';

describe('creditListedRemixers', () => {
  it.each([
    ['the first artist, who remixes a track of their own', ['Artist One', 'Artist Two'], 'Title (Artist One\'s Title Remix)'],
    ['an artist whose name is only a part of a word', ['Artist One', 'Art'], 'Title (Artful Remix)'],
    ['an artist named in the title but not as a remixer', ['Artist One', 'Artist Two'], 'Artist Two (Live)'],
  ])('keeps %s', (_case, names, title) => {
    const artists = names.map(name => ({ name, join: ',' }));

    expect(creditListedRemixers(artists, title, [])).toEqual(artists);
  });

  it('keeps another remixer whose name is a part of the listed one', () => {
    const credits = [{ name: 'Artist', role: 'Remix' }];

    creditListedRemixers([{ name: 'Artist One', join: ',' }, { name: 'Artist Two', join: ',' }], 'Title (Artist & Artist Two Remix)', credits);

    expect(credits.map(({ name }) => name)).toEqual(['Artist', 'Artist Two']);
  });

  it('replaces a credit that holds only a part of the listed name', () => {
    const credits = [{ name: 'Artist', role: 'Remix' }];

    creditListedRemixers([{ name: 'Artist One', join: ',' }, { name: 'Artist\'s Name', join: ',' }], 'Title (Artist\'s Name Remix)', credits);

    expect(credits).toEqual([{ name: 'Artist\'s Name', role: 'Remix' }]);
  });
});

describe('normalizeArtists', () => {
  it('returns one blank editable artist when the store gives none', () => {
    expect(normalizeArtists(null)).toEqual([{ name: '', join: ',' }]);
    expect(normalizeArtists('')).toEqual([{ name: '', join: ',' }]);
  });

  it('splits every entry of a list and skips the empty ones', () => {
    expect(normalizeArtists(['artist one & artist two', '', 'artist three'])).toEqual([
      { name: 'Artist One', join: '&' },
      { name: 'Artist Two', join: ',' },
      { name: 'Artist Three', join: ',' },
    ]);
  });
});

describe('parseArtists', () => {
  it('treats "&"-joined names after "feat" as featured artists, not additional main artists', () => {
    const extraArtists: ArtistCredit[] = [];
    const result = parseArtists('Artist One Feat Artist Two & Artist Three', extraArtists);

    expect(result).toEqual([{ name: 'Artist One', join: ',' }]);
    expect(extraArtists).toEqual([
      { name: 'Artist Two', role: 'Featuring' },
      { name: 'Artist Three', role: 'Featuring' },
    ]);
  });

  it('keeps "&"-joined names before "feat" as separate main artists', () => {
    const extraArtists: ArtistCredit[] = [];
    const result = parseArtists('Artist One & Artist Two feat. Artist Three', extraArtists);

    expect(result).toEqual([
      { name: 'Artist One', join: '&' },
      { name: 'Artist Two', join: ',' },
    ]);
    expect(extraArtists).toEqual([{ name: 'Artist Three', role: 'Featuring' }]);
  });

  it('preserves a trailing single-letter abbreviation period in a featured artist name', () => {
    const extraArtists: ArtistCredit[] = [];
    const result = parseArtists('Artist One feat Artist B.', extraArtists);

    expect(result).toEqual([{ name: 'Artist One', join: ',' }]);
    expect(extraArtists).toEqual([{ name: 'Artist B.', role: 'Featuring' }]);
  });
});

describe('normalizeMainArtists', () => {
  it('converts 6 or more artists to "Various"', () => {
    const sixArtists = 'A1, A2, A3, A4, A5 & A6';
    const result = normalizeMainArtists(sixArtists);

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Various');
  });

  it('keeps 5 or fewer artists lists', () => {
    const fiveArtists = 'A1, A2, A3, A4 & A5';
    const result = normalizeMainArtists(fiveArtists);

    expect(result).toHaveLength(5);
    expect(result[0].name).toBe('A1');
    expect(result[4].name).toBe('A5');
  });

  it('normalizes common VA variations to "Various"', () => {
    expect(normalizeMainArtists('VA')[0].name).toBe('Various');
    expect(normalizeMainArtists('Various Artists')[0].name).toBe('Various');
    expect(normalizeMainArtists('V/A')[0].name).toBe('Various');
  });

  it('recognizes the same VA name again on a repeated parse', () => {
    const names = [1, 2, 3].map(() => normalizeMainArtists('Various Artists')[0].name);

    expect(names).toEqual(['Various', 'Various', 'Various']);
  });

  it('elevates "Compiled By" artists to primary', () => {
    const extra = [{ name: 'Compiler Name', role: 'Compiled By' }];
    const result = normalizeMainArtists('Various Artists', extra);

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Compiler Name');
  });
});

describe('groupExtraArtists', () => {
  it('merges different roles for the same artist', () => {
    const credits = [
      { name: 'Artist Name', role: 'Written-By' },
      { name: 'Artist Name', role: 'Producer' },
    ];
    const result = groupExtraArtists(credits);

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Artist Name');
    // Roles are sorted alphabetically: Producer < Written-By
    expect(result[0].role).toBe('Producer, Written-By');
  });

  it('groups names case-insensitively', () => {
    const credits = [
      { name: 'Artist Name', role: 'Producer' },
      { name: 'ARTIST NAME', role: 'Mixer' },
    ];
    const result = groupExtraArtists(credits);

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Artist Name'); // Preserves first encountered casing
    expect(result[0].role).toBe('Mixer, Producer');
  });

  it('deduplicates identical roles', () => {
    const credits = [
      { name: 'Artist Name', role: 'Producer' },
      { name: 'Artist Name', role: 'Producer' },
    ];
    const result = groupExtraArtists(credits);

    expect(result).toHaveLength(1);
    expect(result[0].role).toBe('Producer');
  });
});
