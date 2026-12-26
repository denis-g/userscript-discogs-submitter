import type { ArtistCredit } from '@/types';
import { describe, expect, it } from 'vitest';
import { isBonusTrack, normalizeAlbumTitle, normalizeTitle, splitArtistTitle } from '../titles';

describe('normalizeAlbumTitle', () => {
  it.each([
    ['Album Title (Artist One Remix)', 'Album Title (Artist One Remix)', []],
    ['Album Title (feat. Artist One) (Artist Two Remix)', 'Album Title (Artist Two Remix)', [{ name: 'Artist One', role: 'Featuring' }]],
    ['Album Title (Compiled by Artist One)', 'Album Title', [{ name: 'Artist One', role: 'Compiled By' }]],
    ['Album Title (Mixed by Artist One)', 'Album Title', [{ name: 'Artist One', role: 'DJ Mix' }]],
    ['Album Title [Mix by Artist One]', 'Album Title', [{ name: 'Artist One', role: 'DJ Mix' }]],
    ['Album Title (Compiled & Mixed by Artist One)', 'Album Title', [{ name: 'Artist One', role: 'DJ Mix' }, { name: 'Artist One', role: 'Compiled By' }]],
    ['Album Title (Mixed and Compiled by Artist One)', 'Album Title', [{ name: 'Artist One', role: 'DJ Mix' }, { name: 'Artist One', role: 'Compiled By' }]],
    // Next to "mastered" it is the work of an engineer
    ['Album Title (Mixed & Mastered by Artist One)', 'Album Title', [{ name: 'Artist One', role: 'Mastered By' }]],
  ])('leaves the remixer to the track and keeps the other credits: %s', (rawTitle, title, credits) => {
    const extra: ArtistCredit[] = [];

    expect(normalizeAlbumTitle(rawTitle, extra)).toBe(title);
    expect(extra).toEqual(credits);
  });

  it('keeps the credits found before and does not repeat them', () => {
    const extra = [{ name: 'Artist One', role: 'Featuring' }, { name: 'Artist Two', role: 'Remix' }];

    normalizeAlbumTitle('Album Title (feat. Artist One)', extra);

    expect(extra).toEqual([{ name: 'Artist One', role: 'Featuring' }, { name: 'Artist Two', role: 'Remix' }]);
  });

  it('does not credit the DJ of a mix as its engineer too', () => {
    const extra = [{ name: 'Artist One', role: 'Mixed By' }, { name: 'Artist Two', role: 'Mixed By' }];

    normalizeAlbumTitle('Album Title (Mixed by Artist One)', extra);

    expect(extra).toEqual([{ name: 'Artist Two', role: 'Mixed By' }, { name: 'Artist One', role: 'DJ Mix' }]);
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

  it.each([
    // In front of a version the BPM is its name
    ['Track Title(175 bpm mix)', 'Track Title (175 BPM Mix)', []],
    ['Track Title (175 BPM Remix)', 'Track Title (175 BPM Remix)', []],
    ['Track Title (Artist One 175 BPM Remix)', 'Track Title (Artist One 175 BPM Remix)', ['Artist One']],
    // Anywhere else only the BPM goes, the brackets and the spaces stay
    ['Track Title (Extended Mix 128 bpm)', 'Track Title (Extended Mix)', []],
    ['Track Title (Extended Mix - 128 bpm)', 'Track Title (Extended Mix)', []],
    ['Track Title (128 bpm, Extended Mix)', 'Track Title (Extended Mix)', []],
    ['Track Title 128 bpm (Club Mix)', 'Track Title (Club Mix)', []],
    ['128 bpm - Track Title', 'Track Title', []],
  ])('does not break the title around the BPM: %s', (rawTitle, title, remixers) => {
    const extra: ArtistCredit[] = [];

    expect(normalizeTitle(rawTitle, extra)).toBe(title);
    expect(extra).toEqual(remixers.map(name => ({ name, role: 'Remix' })));
  });

  it('capitalizes the first word of a bracket without a space in front of it', () => {
    expect(normalizeTitle('track title(extended mix)')).toBe('Track Title (Extended Mix)');
  });

  it('leaves an optional ending in brackets to its word', () => {
    expect(normalizeTitle('track(s) title(e) (Live)')).toBe('Track(s) Title(e) (Live)');
    expect(normalizeTitle('Track Title(VIP)')).toBe('Track Title (VIP)');
  });

  it('leaves no space where a term was cut out of a bracket', () => {
    expect(normalizeTitle('Track Title (Acoustic Version [Explicit])', [])).toBe('Track Title (Acoustic Version)');
    expect(normalizeTitle('Track Title (Artist One , Artist Two Remix)', [])).toBe('Track Title (Artist One, Artist Two Remix)');
  });

  it.each([
    ['Track Title (Single Remix)', []],
    ['Track Title (Artist One Single Remix)', [{ name: 'Artist One', role: 'Remix' }]],
  ])('knows the kind of a remix from its remixer: %s', (rawTitle, credits) => {
    const extra: ArtistCredit[] = [];

    expect(normalizeTitle(rawTitle, extra)).toBe(rawTitle);
    expect(extra).toEqual(credits);
  });

  it.each([
    ['Track Title (feat. Artist One of Long Band Name)', 'Track Title', ['Artist One Of Long Band Name']],
    ['Track Title (feat. the sound of the old town)', 'Track Title (Feat. The Sound Of The Old Town)', []],
  ])('credits a guest named with a band, but no prose: %s', (rawTitle, title, guests) => {
    const extra: ArtistCredit[] = [];

    expect(normalizeTitle(rawTitle, extra)).toBe(title);
    expect(extra).toEqual(guests.map(name => ({ name, role: 'Featuring' })));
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

describe('isBonusTrack', () => {
  it.each([
    'Track Title (Bonus Track)',
    'Track Title [Digital Bonus]',
    'Track Title - Bonus Track',
    // Another term after the mark is cut first
    'Track Title - Bonus Track [Explicit]',
    'Bonus: Track Title',
    'Bonus Track - Track Title',
  ])('knows the track whose mark leaves the title: %s', (rawTitle) => {
    expect(isBonusTrack(rawTitle)).toBe(true);
    expect(normalizeTitle(rawTitle)).toBe('Track Title');
  });

  it.each([
    ['Bonus', 'Bonus'],
    ['Bonus Beats', 'Bonus Beats'],
    ['Track Title (Bonus Beats)', 'Track Title (Bonus Beats)'],
    ['Bonus - Track Title', 'Bonus - Track Title'],
    ['Track Title (Explicit)', 'Track Title'],
  ])('does not take another title for a bonus track: %s', (rawTitle, title) => {
    expect(isBonusTrack(rawTitle)).toBe(false);
    expect(normalizeTitle(rawTitle)).toBe(title);
  });
});

describe('splitArtistTitle', () => {
  const defaultArtists = [{ name: 'Test Artist', join: ',' }];

  it('tells a bonus track, with an artist in the title and without', () => {
    expect(splitArtistTitle('Artist Name - Track Title (Bonus Track)', defaultArtists, [])).toMatchObject({ title: 'Track Title', isBonus: true });
    expect(splitArtistTitle('Track Title (Bonus Track)', defaultArtists, [])).toMatchObject({ title: 'Track Title', isBonus: true });
    expect(splitArtistTitle('Artist Name - Track Title', defaultArtists, []).isBonus).toBe(false);
  });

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

  it.each([
    'Vol. 1 - Track Title',
    'Vol.1 - Track Title',
    'Part II - Track Title',
    'Chapter 12 - Track Title',
  ])('does not take a numbered part for an artist: %s', (rawTitle) => {
    const result = splitArtistTitle(rawTitle, defaultArtists, []);

    expect(result.artists).toEqual(defaultArtists);
    expect(result.title).toBe(rawTitle);
  });

  it.each([
    ['Volume - Track Title', 'Volume', 'Track Title'],
    ['Partix - Track Title', 'Partix', 'Track Title'],
    ['Artist Name Vol. 1 - Track Title', 'Artist Name Vol. 1', 'Track Title'],
    ['Artist Name - Pt. 2', 'Artist Name', 'Pt. 2'],
  ])('still splits a title that only resembles a numbered part: %s', (rawTitle, artist, title) => {
    const result = splitArtistTitle(rawTitle, defaultArtists, []);

    expect(result.artists[0].name).toBe(artist);
    expect(result.title).toBe(title);
  });

  it('does not strip "Original" when it is the first word of the title, not a trailing version marker', () => {
    const result = splitArtistTitle('Artist Name - Original Track', defaultArtists, []);

    expect(result.artists[0].name).toBe('Artist Name');
    expect(result.title).toBe('Original Track');
  });

  it('keeps only the main artist when "&"-joined names follow "feat", routing the rest to extraArtists', () => {
    const extraArtists: ArtistCredit[] = [];
    const result = splitArtistTitle('Artist One Feat Artist Two & Artist Three - Track Title', defaultArtists, extraArtists);

    expect(result.artists).toEqual([{ name: 'Artist One', join: ',' }]);
    expect(result.title).toBe('Track Title');
    expect(extraArtists).toEqual([
      { name: 'Artist Two', role: 'Featuring' },
      { name: 'Artist Three', role: 'Featuring' },
    ]);
  });

  it('keeps the title when "feat" is set off from the main artist by its own hyphen', () => {
    const extraArtists: ArtistCredit[] = [];
    const result = splitArtistTitle('ARTIST ONE - Feat ARTIST TWO - Title', defaultArtists, extraArtists);

    expect(result.artists).toEqual([{ name: 'Artist One', join: ',' }]);
    expect(result.title).toBe('Title');
    expect(extraArtists).toEqual([{ name: 'Artist Two', role: 'Featuring' }]);
  });

  it.each([
    ['Track Title f. Artist Two', 'Track Title', ['Artist Two']],
    ['Track Title (f. Artist Two) [Interlude]', 'Track Title [Interlude]', ['Artist Two']],
    ['Artist One f. Artist Two - Track Title', 'Track Title', ['Artist Two']],
    ['Track Title F. Name', 'Track Title F. Name', []],
    ['track f. title', 'Track F. Title', []],
  ])('reads a lowercase "f." in front of a name as "feat.": %s', (rawTitle, title, guests) => {
    const extraArtists: ArtistCredit[] = [];

    expect(splitArtistTitle(rawTitle, [], extraArtists).title).toBe(title);
    expect(extraArtists).toEqual(guests.map(name => ({ name, role: 'Featuring' })));
  });

  it.each([
    ['Title - feat. Artist Two', 'Title', [{ name: 'Artist Two', role: 'Featuring' }]],
    ['Title (Artist One Remix - feat. Artist Two)', 'Title (Artist One Remix)', [{ name: 'Artist Two', role: 'Featuring' }, { name: 'Artist One', role: 'Remix' }]],
  ])('does not take the hyphen before "feat" for the one after the artist: %s', (rawTitle, title, credits) => {
    const extraArtists: ArtistCredit[] = [];
    const result = splitArtistTitle(rawTitle, defaultArtists, extraArtists);

    expect(result.artists).toEqual(defaultArtists);
    expect(result.title).toBe(title);
    expect(extraArtists).toEqual(credits);
  });

  it('keeps the title when "f/" is set off from the main artist by its own hyphen', () => {
    const extraArtists: ArtistCredit[] = [];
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
    const extraArtists: ArtistCredit[] = [];
    const result = splitArtistTitle(rawTitle, defaultArtists, extraArtists);

    expect(result.artists).toEqual([{ name: 'Artist One', join: ',' }]);
    expect(result.title).toBe(title);
    expect(extraArtists).toEqual(credits);
  });

  it('leaves the hyphen out of the name when a second "feat" follows it', () => {
    const extraArtists: ArtistCredit[] = [];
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
    const extraArtists: ArtistCredit[] = [];
    const result = splitArtistTitle('Artist Name - Track Title (ARTIST ONE Remix - Feat ARTIST TWO)', defaultArtists, extraArtists);

    expect(result.artists).toEqual([{ name: 'Artist Name', join: ',' }]);
    expect(result.title).toBe('Track Title (Artist One Remix)');
    expect(extraArtists).toEqual([
      { name: 'Artist Two', role: 'Featuring' },
      { name: 'Artist One', role: 'Remix' },
    ]);
  });
});

describe('normalizeTitle with Credits', () => {
  it('extracts remixers from real-world trailing role pattern (Artist Name Remix)', () => {
    const extra: ArtistCredit[] = [];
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
    const extra: ArtistCredit[] = [];

    expect(normalizeTitle(rawTitle, extra)).toBe(rawTitle);
    expect(extra).toEqual(names.map(name => ({ name, role: 'Remix' })));
  });

  it.each([
    ['Track Title (Written & Produced by Artist Name)', 'Track Title', ['Producer', 'Written-By']],
    ['Track Title [produced and mastered by: Artist Name]', 'Track Title', ['Producer', 'Mastered By']],
    ['Track Title (Written & Produced: Artist Name)', 'Track Title', ['Producer', 'Written-By']],
    ['Track Title (Written, Produced & Mastered by Artist Name)', 'Track Title', ['Producer', 'Written-By', 'Mastered By']],
    ['Track Title (Remixed & Produced by Artist Name)', 'Track Title (Remixed By Artist Name)', ['Remix', 'Producer']],
    // Next to another role a plain "mixed" is the work of an engineer, not a remix
    ['Track Title (Produced and Mixed by Artist Name)', 'Track Title', ['Producer']],
  ])('credits every role of a combined credit in brackets: %s', (rawTitle, title, roles) => {
    const extra: ArtistCredit[] = [];

    expect(normalizeTitle(rawTitle, extra)).toBe(title);
    expect(extra).toEqual(roles.map(role => ({ name: 'Artist Name', role })));
  });

  it.each([
    ['Track Title Written & Produced by Artist Name', 'Track Title', ['Producer', 'Written-By']],
    ['Track Title Written, Produced & Mastered by Artist Name', 'Track Title', ['Producer', 'Written-By', 'Mastered By']],
    ['Track Title Remixed & Produced by Artist Name', 'Track Title (Remixed By Artist Name)', ['Remix', 'Producer']],
    ['Track Title Written & Produced by Artist Name (Club Mix)', 'Track Title (Club Mix)', ['Producer', 'Written-By']],
    // Outside brackets a plain "mixed" is the work of an engineer, not a remix
    ['Track Title Mixed & Mastered by Artist Name', 'Track Title', ['Mastered By']],
  ])('credits every role of a combined credit without brackets: %s', (rawTitle, title, roles) => {
    const extra: ArtistCredit[] = [];

    expect(normalizeTitle(rawTitle, extra)).toBe(title);
    expect(extra).toEqual(roles.map(role => ({ name: 'Artist Name', role })));
  });

  it('keeps every name of a combined credit in brackets', () => {
    const extra: ArtistCredit[] = [];

    expect(normalizeTitle('Track Title (Written & Produced by Artist One & Artist Two)', extra)).toBe('Track Title');
    expect(extra).toEqual([
      { name: 'Artist One', role: 'Producer' },
      { name: 'Artist Two', role: 'Producer' },
      { name: 'Artist One', role: 'Written-By' },
      { name: 'Artist Two', role: 'Written-By' },
    ]);
  });

  it.each([
    ['Track Title Club Mix, Produced by Artist Two', 'Track Title Club Mix', [['Artist Two', 'Producer']]],
    ['Track Title Extended Mix / Produced by Artist Two', 'Track Title Extended Mix', [['Artist Two', 'Producer']]],
    ['Track Title Radio Edit and Produced by Artist Two', 'Track Title Radio Edit', [['Artist Two', 'Producer']]],
    ['Track Title Cover, Produced by Artist Two', 'Track Title Cover', [['Artist Two', 'Producer']]],
    ['Track Title (Radio Edit, Written by Artist Two)', 'Track Title (Radio Edit)', [['Artist Two', 'Written-By']]],
    ['Track Title (Artist One Remix, Produced by Artist Two)', 'Track Title (Artist One Remix)', [['Artist One', 'Remix'], ['Artist Two', 'Producer']]],
  ])('does not take the version in front of a credit for a role: %s', (rawTitle, title, credits) => {
    const extra: ArtistCredit[] = [];

    expect(normalizeTitle(rawTitle, extra)).toBe(title);
    expect(extra).toEqual(credits.map(([name, role]) => ({ name, role })));
  });

  it.each([
    'Track Title (Written & Produced by Artist One, Mastered by Artist Two)',
    'Track Title (Written & Produced by Artist One and Mastered by Artist Two)',
    'Track Title Written & Produced by Artist One and Mastered by Artist Two',
    'Track Title Written & Produced by Artist One Mastered by Artist Two',
  ])('ends the names of a credit where the next credit starts: %s', (rawTitle) => {
    const extra: ArtistCredit[] = [];

    expect(normalizeTitle(rawTitle, extra)).toBe('Track Title');
    expect(extra).toEqual([
      { name: 'Artist One', role: 'Producer' },
      { name: 'Artist One', role: 'Written-By' },
      { name: 'Artist Two', role: 'Mastered By' },
    ]);
  });

  it.each([
    'Reworked & Remixed: Part One',
    'Album Title (Reworked & Rebuilt: 2020)',
    'Remastered & Remixed: Album Title',
    'Track Title / Remix: Part Two',
    'Album Title (Remastered & Remixed: 2020)',
    'Track Title (Recorded & Mixed By Artist One)',
    'Track Title (Radio Edit, Mixed By Artist One)',
  ])('keeps a title that only looks like a credit: %s', (title) => {
    const extra: ArtistCredit[] = [];

    expect(normalizeTitle(title, extra)).toBe(title);
    expect(extra).toEqual([]);
  });

  it.each([
    ['Track Title Prod. & Mastered by Artist One', 'Track Title', ['Producer:Artist One']],
    ['Track Title (Produced by Artist One, Mixed by Artist Two)', 'Track Title', ['Producer:Artist One']],
    ['Track Title (Live, Produced by Artist One)', 'Track Title (Live)', ['Producer:Artist One']],
    ['Track Title (Live, Produced by Artist One (UK))', 'Track Title (Live)', ['Producer:Artist One (UK)']],
    ['Track Title Written & Produced by Artist One, Part Two', 'Track Title, Part Two', ['Producer:Artist One', 'Written-By:Artist One']],
  ])('removes a credit whole and nothing else: %s', (rawTitle, title, credits) => {
    const extra: ArtistCredit[] = [];

    expect(normalizeTitle(rawTitle, extra)).toBe(title);
    expect(extra.map(({ role, name }) => `${role}:${name}`)).toEqual(credits);
  });

  it('keeps a combined credit without a valid name in the title', () => {
    const title = 'Track Title (Mixed & Mastered By Somebody We Have Never Met Before Today)';
    const extra: ArtistCredit[] = [];

    expect(normalizeTitle(title, extra)).toBe(title);
    expect(extra).toEqual([]);
  });

  it('removes the comma in front of a "feat" together with it', () => {
    const extra: ArtistCredit[] = [];

    expect(normalizeTitle('Track Title, feat. Artist Two', extra)).toBe('Track Title');
    expect(extra).toEqual([{ name: 'Artist Two', role: 'Featuring' }]);
  });

  it('does not extract remixers from mix name (Summer Mix)', () => {
    const extra: ArtistCredit[] = [];
    const title = normalizeTitle('Track Title (Summer Mix)', extra);

    expect(title).toBe('Track Title (Summer Mix)');
    expect(extra).toHaveLength(0);
  });

  it.each(['Album Title (Mix Tape Vol. 2)', 'Album Title [Mix-Tape]', 'Album Title - Mix Tape', 'Album Title (DJ Mix Tape)', 'Album Title - DJ Mix-Tape'])('does not take a mixtape for a mix by "Tape": %s', (rawTitle) => {
    const extra: ArtistCredit[] = [];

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
    const extra: ArtistCredit[] = [];

    normalizeTitle(rawTitle, extra);

    expect(extra).toEqual([{ name: 'Tape Artist', role }]);
  });

  it.each([
    ['Track Title (Mix One)', []],
    ['Track Title (Mix No. 2)', []],
    ['Track Title (Version II)', []],
    ['Track Title (Mix 1 & 2)', []],
    ['Track Title - Mix Two', []],
    ['Track Title (Mix - One)', []],
    ['Track Title (Mix 2b)', []],
    ['Track Title (Mix 1 of 2)', []],
    ['Track Title (Mix 1 / Mix 2)', []],
    ['Track Title (Version 2 Instrumental)', []],
    ['Track Title (DJ Mix 2)', []],
    ['Track Title (Mix 1, Produced by Artist Name)', [{ name: 'Artist Name', role: 'Producer' }]],
    ['Track Title (Mix One by Artist Name)', [{ name: 'Artist Name', role: 'Remix' }]],
    ['Track Title (Mix 1 & 2 by Artist Name)', [{ name: 'Artist Name', role: 'Remix' }]],
    ['Track Title (Remix by One)', [{ name: 'One', role: 'Remix' }]],
    ['Track Title (Remix: One)', [{ name: 'One', role: 'Remix' }]],
    ['Track Title (Remix One Artist)', [{ name: 'One Artist', role: 'Remix' }]],
    // Only a mix has numbered versions: after another role the same word is a name
    ['Track Title (Producer One)', [{ name: 'One', role: 'Producer' }]],
    ['Track Title (Prod. X)', [{ name: 'X', role: 'Producer' }]],
    ['Track Title (Mastered Ten)', [{ name: 'Ten', role: 'Mastered By' }]],
    ['Track Title (Production)', []],
  ])('does not take the number of a version for a remixer: %s', (rawTitle, credits) => {
    const extra: ArtistCredit[] = [];

    normalizeTitle(rawTitle, extra);

    expect(extra).toEqual(credits);
  });

  it('handles multiple remixers in real-world format (Artist One & Artist Two Remix)', () => {
    const extra: ArtistCredit[] = [];
    const title = normalizeTitle('Track Title (Artist One & Artist Two Remix)', extra);

    expect(title).toBe('Track Title (Artist One & Artist Two Remix)');
    expect(extra).toContainEqual({ name: 'Artist One', role: 'Remix' });
    expect(extra).toContainEqual({ name: 'Artist Two', role: 'Remix' });
  });

  it('ignores technical versions as artists in real-world contexts (Original Mix, Edit)', () => {
    const extra: ArtistCredit[] = [];
    const title = normalizeTitle('Track Title (Original Mix)', extra);

    expect(title).toBe('Track Title');
    expect(extra).toHaveLength(0);

    const extra2: ArtistCredit[] = [];
    const title2 = normalizeTitle('Track Title (Edit)', extra2);

    expect(title2).toBe('Track Title (Edit)');
    expect(extra2).toHaveLength(0);
  });

  it('prevents bridging between consecutive parenthesized groups (Remix + Instrumental)', () => {
    const extra: ArtistCredit[] = [];
    const title = normalizeTitle('Track Title (Remix) (Instrumental)', extra);

    expect(title).toBe('Track Title (Remix) (Instrumental)');
    expect(extra).toHaveLength(0);
  });

  it('extracts artist from possessive remix patterns (Artist\'s Remix)', () => {
    const extra: ArtistCredit[] = [];
    const title = normalizeTitle('Track Title (Artist Name\'s Title Remix)', extra);

    expect(title).toBe('Track Title (Artist Name\'s Title Remix)');
    expect(extra).toContainEqual({ name: 'Artist Name', role: 'Remix' });

    const extra2: ArtistCredit[] = [];

    expect(normalizeTitle('Track Title (Artist Name\'s Re-Mix)', extra2)).toBe('Track Title (Artist Name\'s Re-Mix)');
    expect(extra2).toContainEqual({ name: 'Artist Name', role: 'Remix' });
  });
});
