import { describe, expect, it } from 'vitest';
import { normalizeAlbumTitle, normalizeTitle, splitArtistTitle } from '../titles';

describe('normalizeAlbumTitle', () => {
  it.each([
    ['Album Title (Artist One Remix)', 'Album Title (Artist One Remix)', []],
    ['Album Title (feat. Artist One) (Artist Two Remix)', 'Album Title (Artist Two Remix)', [{ name: 'Artist One', role: 'Featuring' }]],
    ['Album Title (Compiled by Artist One)', 'Album Title', [{ name: 'Artist One', role: 'Compiled By' }]],
  ])('leaves the remixer to the track and keeps the other credits: %s', (rawTitle, title, credits) => {
    const extra: any[] = [];

    expect(normalizeAlbumTitle(rawTitle, extra)).toBe(title);
    expect(extra).toEqual(credits);
  });

  it('keeps the credits found before and does not repeat them', () => {
    const extra = [{ name: 'Artist One', role: 'Featuring' }, { name: 'Artist Two', role: 'Remix' }];

    normalizeAlbumTitle('Album Title (feat. Artist One)', extra);

    expect(extra).toEqual([{ name: 'Artist One', role: 'Featuring' }, { name: 'Artist Two', role: 'Remix' }]);
  });
});

describe('normalizeTitle', () => {
  it('strips BPM from titles', () => {
    expect(normalizeTitle('Track Title 123bpm')).toBe('Track Title');
    expect(normalizeTitle('Track Title 123 bpm')).toBe('Track Title');
    expect(normalizeTitle('Track Title - 123 bpm')).toBe('Track Title');
    expect(normalizeTitle('Track Title - 123bpm')).toBe('Track Title');
    expect(normalizeTitle('Track Title (123 bpm)')).toBe('Track Title');
    expect(normalizeTitle('Track Title (123bpm)')).toBe('Track Title');
    expect(normalizeTitle('Track Title [123 BPM]')).toBe('Track Title');
    expect(normalizeTitle('Track Title [123BPM]')).toBe('Track Title');
  });

  it('standardizes capitalization and extra spaces', () => {
    expect(normalizeTitle('  Track   Title  ')).toBe('Track Title');
  });

  it('strips a trailing "Explicit" badge appended with no separator', () => {
    expect(normalizeTitle('Track Title! Explicit')).toBe('Track Title!');
    expect(normalizeTitle('Track Title (Explicit)')).toBe('Track Title');
    expect(normalizeTitle('Track Title [Explicit]')).toBe('Track Title');
    expect(normalizeTitle('Track Title - Explicit')).toBe('Track Title');
  });
});

describe('splitArtistTitle', () => {
  const defaultArtists = [{ name: 'Test Artist', join: ',' }];

  it('splits artist and title by hyphen', () => {
    const result = splitArtistTitle('Artist Name - Track Title', defaultArtists, []);

    expect(result.artists[0].name).toBe('Artist Name');
    expect(result.title).toBe('Track Title');
  });

  it('ignores "Intro" as an artist (prefix case)', () => {
    const result = splitArtistTitle('Intro - Title', defaultArtists, []);

    expect(result.artists).toEqual(defaultArtists);
    expect(result.title).toBe('Intro - Title');
  });

  it('ignores "Outro" as an artist (prefix case)', () => {
    const result = splitArtistTitle('Outro - Title', defaultArtists, []);

    expect(result.artists).toEqual(defaultArtists);
    expect(result.title).toBe('Outro - Title');
  });

  it('ignores "Intro" as a title (suffix case)', () => {
    const result = splitArtistTitle('Title - Intro', defaultArtists, []);

    expect(result.artists).toEqual(defaultArtists);
    expect(result.title).toBe('Title - Intro');
  });

  it('ignores "Outro" as a title (suffix case)', () => {
    const result = splitArtistTitle('Title - Outro', defaultArtists, []);

    expect(result.artists).toEqual(defaultArtists);
    expect(result.title).toBe('Title - Outro');
  });

  it('is case-insensitive for technical parts', () => {
    const result = splitArtistTitle('INTRO - TITLE', defaultArtists, []);

    expect(result.artists).toEqual(defaultArtists);
    expect(result.title).toBe('Intro - Title');
  });

  it('does not strip "Original" when it is the first word of the title, not a trailing version marker', () => {
    const result = splitArtistTitle('Artist Name - Original Track', defaultArtists, []);

    expect(result.artists[0].name).toBe('Artist Name');
    expect(result.title).toBe('Original Track');
  });

  it('keeps only the main artist when "&"-joined names follow "feat", routing the rest to extraArtists', () => {
    const extraArtists: any[] = [];
    const result = splitArtistTitle('Artist One Feat Artist Two & Artist Three - Track Title', defaultArtists, extraArtists);

    expect(result.artists).toEqual([{ name: 'Artist One', join: ',' }]);
    expect(result.title).toBe('Track Title');
    expect(extraArtists).toEqual([
      { name: 'Artist Two', role: 'Featuring' },
      { name: 'Artist Three', role: 'Featuring' },
    ]);
  });

  it('keeps the title when "feat" is set off from the main artist by its own hyphen', () => {
    const extraArtists: any[] = [];
    const result = splitArtistTitle('ARTIST ONE - Feat ARTIST TWO - Title', defaultArtists, extraArtists);

    expect(result.artists).toEqual([{ name: 'Artist One', join: ',' }]);
    expect(result.title).toBe('Title');
    expect(extraArtists).toEqual([{ name: 'Artist Two', role: 'Featuring' }]);
  });

  it.each([
    ['Title - feat. Artist Two', 'Title', [{ name: 'Artist Two', role: 'Featuring' }]],
    ['Title (Artist One Remix - feat. Artist Two)', 'Title (Artist One Remix)', [{ name: 'Artist Two', role: 'Featuring' }, { name: 'Artist One', role: 'Remix' }]],
  ])('does not take the hyphen before "feat" for the one after the artist: %s', (rawTitle, title, credits) => {
    const extraArtists: any[] = [];
    const result = splitArtistTitle(rawTitle, defaultArtists, extraArtists);

    expect(result.artists).toEqual(defaultArtists);
    expect(result.title).toBe(title);
    expect(extraArtists).toEqual(credits);
  });

  it('keeps the title when "f/" is set off from the main artist by its own hyphen', () => {
    const extraArtists: any[] = [];
    const result = splitArtistTitle('Artist One - f/ Artist Two - Title', defaultArtists, extraArtists);

    expect(result.artists).toEqual([{ name: 'Artist One', join: ',' }]);
    expect(result.title).toBe('Title');
    expect(extraArtists).toEqual([{ name: 'Artist Two', role: 'Featuring' }]);
  });

  it.each([
    ['Artist One - Title (feat Artist Two - original mix)', 'Title', [{ name: 'Artist Two', role: 'Featuring' }]],
    ['Artist One - Title (feat Artist Two - extended mix)', 'Title (Extended Mix)', [{ name: 'Artist Two', role: 'Featuring' }]],
    ['Artist One - Title (feat Artist Two - Artist Three remix)', 'Title (Artist Three Remix)', [{ name: 'Artist Two', role: 'Featuring' }, { name: 'Artist Three', role: 'Remix' }]],
  ])('does not take the version after "feat" for a part of the name: %s', (rawTitle, title, credits) => {
    const extraArtists: any[] = [];
    const result = splitArtistTitle(rawTitle, defaultArtists, extraArtists);

    expect(result.artists).toEqual([{ name: 'Artist One', join: ',' }]);
    expect(result.title).toBe(title);
    expect(extraArtists).toEqual(credits);
  });

  it('leaves the hyphen out of the name when a second "feat" follows it', () => {
    const extraArtists: any[] = [];
    const result = splitArtistTitle('Title feat. Artist One - Feat Artist Two', defaultArtists, extraArtists);

    expect(result.title).toBe('Title');
    expect(extraArtists).toEqual([
      { name: 'Artist One', role: 'Featuring' },
      { name: 'Artist Two', role: 'Featuring' },
    ]);
  });

  it('takes a "feat" with no name after it for the title', () => {
    const result = splitArtistTitle('Artist Name - Feat', defaultArtists, []);

    expect(result.artists).toEqual([{ name: 'Artist Name', join: ',' }]);
    expect(result.title).toBe('Feat');
  });

  it('separates the remixer from a "feat" inside the same brackets', () => {
    const extraArtists: any[] = [];
    const result = splitArtistTitle('2020 - V R 1 (ARTIST ONE Remix - Feat ARTIST TWO)', defaultArtists, extraArtists);

    expect(result.artists).toEqual([{ name: '2020', join: ',' }]);
    expect(result.title).toBe('V R 1 (Artist One Remix)');
    expect(extraArtists).toEqual([
      { name: 'Artist Two', role: 'Featuring' },
      { name: 'Artist One', role: 'Remix' },
    ]);
  });
});

describe('normalizeTitle with Credits', () => {
  it('extracts remixers from real-world trailing role pattern (Artist Name Remix)', () => {
    const extra: any[] = [];
    const title = normalizeTitle('Track Title (Artist Name Remix)', extra);

    expect(title).toBe('Track Title (Artist Name Remix)');
    expect(extra).toContainEqual({ name: 'Artist Name', role: 'Remix' });
  });

  it.each([
    ['Track Title (Artist One VIP Remix)', ['Artist One']],
    ['Track Title (Artist One Extended Remix)', ['Artist One']],
    ['Track Title (Artist One\'s Trophy Remix)', ['Artist One']],
    ['Track Title (Artist One Dub Remix)', ['Artist One']],
    ['Track Title (Artist One & Artist Two Extended Club Remix)', ['Artist One', 'Artist Two']],
    ['Track Title (Artist On The Radio Remix)', ['Artist On The Radio']],
    ['Track Title (Club Remix)', []],
    ['Track Title (DnB Remix)', []],
    ['Track Title [VIP Remix]', []],
    ['Track Title (Extended Club Remix)', []],
  ])('does not take the kind of a remix for the name of the remixer: %s', (rawTitle, names) => {
    const extra: any[] = [];

    expect(normalizeTitle(rawTitle, extra)).toBe(rawTitle);
    expect(extra).toEqual(names.map(name => ({ name, role: 'Remix' })));
  });

  it('removes the comma in front of a "feat" together with it', () => {
    const extra: any[] = [];

    expect(normalizeTitle('Track Title, feat. Artist Two', extra)).toBe('Track Title');
    expect(extra).toEqual([{ name: 'Artist Two', role: 'Featuring' }]);
  });

  it('does not extract remixers from mix name (Summer Mix)', () => {
    const extra: any[] = [];
    const title = normalizeTitle('Track Title (Summer Mix)', extra);

    expect(title).toBe('Track Title (Summer Mix)');
    expect(extra).toHaveLength(0);
  });

  it.each(['Album Title (Mix Tape Vol. 2)', 'Album Title [Mix-Tape]', 'Album Title - Mix Tape', 'Album Title (DJ Mix Tape)', 'Album Title - DJ Mix-Tape'])('does not take a mixtape for a mix by "Tape": %s', (rawTitle) => {
    const extra: any[] = [];

    normalizeTitle(rawTitle, extra);

    expect(extra).toHaveLength(0);
  });

  it.each([
    ['Track Title (Remix - Tape Artist)', 'Remix'],
    ['Track Title (Remix Tape Artist)', 'Remix'],
    ['Track Title (Re-Mix Tape Artist)', 'Remix'],
    ['Track Title (Mix - Tape Artist)', 'Remix'],
    ['Track Title (Mastered - Tape Artist)', 'Mastered By'],
  ])('keeps the credit of a name that starts with "Tape": %s', (rawTitle, role) => {
    const extra: any[] = [];

    normalizeTitle(rawTitle, extra);

    expect(extra).toEqual([{ name: 'Tape Artist', role }]);
  });

  it('handles multiple remixers in real-world format (Artist One & Artist Two Remix)', () => {
    const extra: any[] = [];
    const title = normalizeTitle('Track Title (Artist One & Artist Two Remix)', extra);

    expect(title).toBe('Track Title (Artist One & Artist Two Remix)');
    expect(extra).toContainEqual({ name: 'Artist One', role: 'Remix' });
    expect(extra).toContainEqual({ name: 'Artist Two', role: 'Remix' });
  });

  it('ignores technical versions as artists in real-world contexts (Original Mix, Edit)', () => {
    const extra: any[] = [];
    const title = normalizeTitle('Track Title (Original Mix)', extra);

    expect(title).toBe('Track Title');
    expect(extra).toHaveLength(0);

    const extra2: any[] = [];
    const title2 = normalizeTitle('Track Title (Edit)', extra2);

    expect(title2).toBe('Track Title (Edit)');
    expect(extra2).toHaveLength(0);
  });

  it('prevents bridging between consecutive parenthesized groups (Remix + Instrumental)', () => {
    const extra: any[] = [];
    const title = normalizeTitle('Track Title (Remix) (Instrumental)', extra);

    expect(title).toBe('Track Title (Remix) (Instrumental)');
    expect(extra).toHaveLength(0);
  });

  it('extracts artist from possessive remix patterns (Artist\'s Remix)', () => {
    const extra: any[] = [];
    const title = normalizeTitle('Track Title (Artist Name\'s Title Remix)', extra);

    expect(title).toBe('Track Title (Artist Name\'s Title Remix)');
    expect(extra).toContainEqual({ name: 'Artist Name', role: 'Remix' });

    const extra2: any[] = [];

    expect(normalizeTitle('Track Title (Artist Name\'s Re-Mix)', extra2)).toBe('Track Title (Artist Name\'s Re-Mix)');
    expect(extra2).toContainEqual({ name: 'Artist Name', role: 'Remix' });
  });
});
