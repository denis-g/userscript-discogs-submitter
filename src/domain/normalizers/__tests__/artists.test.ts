import type { ArtistCredit, TrackData } from '@/types';
import { describe, expect, it } from 'vitest';
import { creditListedRemixers, groupExtraArtists, normalizeArtists, normalizeMainArtists, parseArtists, removeRepeatedGuests, replaceCompilationArtist } from '../artists';

describe('the country of an artist', () => {
  it.each([
    ['ARTIST (FR)', 'Artist (FR)'],
    ['ARTIST NAME (IT)', 'Artist Name (IT)'],
    ['Artist Name (It)', 'Artist Name (It)'],
    ['ARTIST (LIVE)', 'Artist (Live)'],
  ])('keeps its capitals also after a name in capitals: %s', (name, expected) => {
    expect(normalizeArtists([name]).map(artist => artist.name)).toEqual([expected]);
  });
});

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

  it.each([
    ['Artist One Presents Artist Two', 'Presents'],
    ['Artist One present Artist Two', 'Present'],
    ['Artist One pres. Artist Two', 'Pres.'],
    ['Artist One Pres Artist Two', 'Pres'],
  ])('credits the presenting artist as "Presenter": %s', (text, join) => {
    const extraArtists: ArtistCredit[] = [];

    expect(parseArtists(text, extraArtists)).toEqual([{ name: 'Artist One', join }, { name: 'Artist Two', join: ',' }]);
    expect(extraArtists).toEqual([{ name: 'Artist One', role: 'Presenter' }]);
  });

  it.each([
    ['Artist One aka Artist Two', ['Artist One']],
    ['Artist One a.k.a. Artist Two', ['Artist One']],
    ['Artist One (aka Artist Two)', ['Artist One']],
    ['Artist One aka Artist Two & Artist Three', ['Artist One', 'Artist Three']],
    ['Akane Name & Artist Two', ['Akane Name', 'Artist Two']],
  ])('leaves out the other name of an artist: %s', (text, names) => {
    expect(parseArtists(text).map(({ name }) => name)).toEqual(names);
  });

  it('joins the artist to the next one, not to the left out name', () => {
    expect(parseArtists('Artist One aka Artist Two & Artist Three')[0].join).toBe('&');
  });

  it('splits artists joined by "+" only when it stands between spaces', () => {
    expect(parseArtists('Artist One + Artist Two')).toEqual([{ name: 'Artist One', join: '+' }, { name: 'Artist Two', join: ',' }]);
    expect(parseArtists('Artist+One')).toHaveLength(1);
  });

  it('reads a lowercase "f." as "feat.", but not the initial of a name', () => {
    const extraArtists: ArtistCredit[] = [];

    expect(parseArtists('Artist One f. Artist Two', extraArtists)).toEqual([{ name: 'Artist One', join: ',' }]);
    expect(extraArtists).toEqual([{ name: 'Artist Two', role: 'Featuring' }]);
    expect(parseArtists('Artist F. Name', [])).toEqual([{ name: 'Artist F. Name', join: ',' }]);
  });
});

/** Builds a track by its artists and the artists featured on it. */
function createTrack(artists: string[], guests: string[] = [], title = 'Track Title'): TrackData {
  return {
    pos: '1',
    title,
    duration: '',
    artists: artists.map(name => ({ name, join: ',' })),
    extraartists: guests.map(name => ({ name, role: 'Featuring' })),
  };
}

describe('removeRepeatedGuests', () => {
  it('keeps a featured artist only in the credits of the track', () => {
    const { tracks } = removeRepeatedGuests({ tracks: [createTrack(['Artist One', 'Artist Two', 'Artist Three'], ['artist two'])], extraartists: [] });

    expect(tracks[0].artists.map(({ name }) => name)).toEqual(['Artist One', 'Artist Three']);
    expect(tracks[0].extraartists).toEqual([{ name: 'artist two', role: 'Featuring' }]);
  });

  it('keeps the artists of a track that has no others and drops their "Featuring"', () => {
    const { tracks } = removeRepeatedGuests({ tracks: [createTrack(['Artist One'], ['Artist One', 'Artist Two'])], extraartists: [] });

    expect(tracks[0].artists.map(({ name }) => name)).toEqual(['Artist One']);
    expect(tracks[0].extraartists.map(({ name }) => name)).toEqual(['Artist Two']);
  });

  it('drops the "Featuring" of the release that a track repeats, but no other role', () => {
    const { extraartists } = removeRepeatedGuests({
      tracks: [createTrack(['Artist One'], ['Artist Two']), createTrack(['Artist Three'])],
      extraartists: [
        { name: 'Artist Two', role: 'Featuring' },
        { name: 'Artist Two', role: 'Producer' },
        { name: 'Artist Three', role: 'Featuring' },
        { name: 'Artist Four', role: 'Featuring' },
      ],
    });

    expect(extraartists).toEqual([{ name: 'Artist Two', role: 'Producer' }, { name: 'Artist Four', role: 'Featuring' }]);
  });
});

describe('replaceCompilationArtist', () => {
  const release = [{ name: 'Label Name', join: ',' }];
  const others = ['Artist One', 'Artist Two', 'Artist Three', 'Artist Four'];

  it('names a release "Various" when many artists perform it and its own artist none', () => {
    expect(replaceCompilationArtist(release, others.map(name => createTrack([name])))).toEqual([{ name: 'Various', join: ',' }]);
  });

  it.each([
    ['fewer than four artists perform the tracks', others.slice(0, 3).map(name => createTrack([name]))],
    ['the artist performs one of the tracks', [...others.map(name => createTrack([name])), createTrack(['LABEL NAME'])]],
    ['the artist remixes the tracks', others.map(name => createTrack([name], [], 'Track Title (Label Name Jungle Refix)'))],
  ])('keeps the artist when %s', (_case, tracks) => {
    expect(replaceCompilationArtist(release, tracks)).toEqual(release);
  });

  it('keeps the artist when a track names them by their initials', () => {
    const artists = [{ name: 'The Long Artist Name', join: ',' }];

    expect(replaceCompilationArtist(artists, [...others, 'Lan'].map(name => createTrack([name])))).toEqual(artists);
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

  it('names a role once when another credit of the artist has it next to other roles', () => {
    const credits = [
      { name: 'Artist Name', role: 'Written-By, Producer' },
      { name: 'Artist Name', role: 'Producer' },
    ];

    expect(groupExtraArtists(credits)).toEqual([{ name: 'Artist Name', role: 'Producer, Written-By' }]);
  });
});
