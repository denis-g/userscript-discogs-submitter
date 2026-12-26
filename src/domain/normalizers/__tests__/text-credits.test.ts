import type { ArtistCredit } from '@/types';
import { describe, expect, it } from 'vitest';
import { extractTextCredits } from '../text-credits';

/** Reads the credits of one line as `Role: Name`. */
function readCredits(line: string, isDescription = false): string[] {
  const credits: ArtistCredit[] = [];

  extractTextCredits(line, credits, isDescription);

  return credits.map(({ name, role }) => `${role}: ${name}`);
}

describe('extractTextCredits', () => {
  it.each([
    ['Mastered by Artist Name at Studio Name', ['Mastered By: Artist Name']],
    ['MASTERED BY ARTIST NAME AT STUDIO NAME', ['Mastered By: Artist Name']],
    ['Mastered by Artist Name @ Studio & Mastering', ['Mastered By: Artist Name']],
    ['Mastered by Artist Name at Some Very Long Studio Name, London', ['Mastered By: Artist Name']],
    ['Mastering by Artist Name of Label Name Audio', ['Mastered By: Artist Name']],
    ['Artwork by Artist One and Artist Two at Some Long Studio Name', ['Artwork: Artist One', 'Artwork: Artist Two']],
    ['Written and produced by Artist Name at Some Very Long Studio Name', ['Producer: Artist Name', 'Written-By: Artist Name']],
    // The store or the cut of the studio leaves a bracket open
    ['Compiled by Artist Name (December,25/2026', ['Compiled By: Artist Name']],
    ['Mastered by Artist Name (remastered at Studio Name)', ['Mastered By: Artist Name']],
    ['Executive Produced by Artist Name for Label Name', ['Producer: Artist Name']],
  ])('leaves out the studio and the client: %s', (line, expected) => {
    expect(readCredits(line)).toEqual(expected);
  });

  it.each([
    ['Performed by Artist At The Place', ['Performer: Artist At The Place']],
    ['Mastered by Artist of the Place', ['Mastered By: Artist Of The Place']],
    ['Tracks produced at the Studio Name by Artist Name', ['Producer: Artist Name']],
  ])('keeps "at" and "of" that belong to a name or stand before it: %s', (line, expected) => {
    expect(readCredits(line)).toEqual(expected);
  });

  it.each([
    ['Cover art by www.example.com/artist/', []],
    ['Mastering by Artist: www.example.com/artist_', ['Mastered By: Artist']],
    ['Cover art by Artist Name - artist.studio', ['Artwork: Artist Name']],
    ['Cover art by Artist Name (example.com).', ['Artwork: Artist Name']],
    ['Cover art by Artist Name @artist_name', ['Artwork: Artist Name']],
    ['Cover art by @artist', ['Artwork: @Artist']],
    ['Mastered by artist.name', ['Mastered By: Artist.name']],
  ])('takes no address for a name: %s', (line, expected) => {
    expect(readCredits(line)).toEqual(expected);
  });

  it.each([
    'The box comes with a poster and an inner booklet featuring band photos and extensive liner notes.',
    'This is a solo project from the north featuring German lyrics.',
    'The latest single of the band featuring the new lineup',
    'An epic solo project started in early spring featuring high fantasy lyrics, themes and medieval harmony.',
    'This song is taken from the tape featuring a new recording of an old song, Track Title.',
    'All music written, performed and produced by the respective artists and credited collaborators.',
    'Produced and mixed by artists where credited.',
    'Booklet art: public-domain works, mostly from the museums of the city.',
  ])('takes no prose for a name: %s', (line) => {
    expect(readCredits(line)).toEqual([]);
    expect(readCredits(line, true)).toEqual([]);
  });

  it.each([
    ['Mastered by artist name', ['Mastered By: Artist Name']],
    ['All songs written by Artist One except Track Title by Artist Two', ['Written-By: Artist One', 'Written-By: Artist Two']],
    ['Cover art by Artist One, except the art of the insert by artist57', ['Artwork: Artist One', 'Artwork: Artist57']],
    ['Written, produced and mixed by Artist Name somewhere in the north of the country', ['Producer: Artist Name', 'Written-By: Artist Name', 'Mixed By: Artist Name']],
    ['Produced, mixed and mastered by Artist with the help of Someone', ['Producer: Artist', 'Mastered By: Artist', 'Mixed By: Artist']],
    ['Music made between 2021 and 2026 in the city. Featuring: Artist One, DJ Two & dj three', ['Featuring: Artist One', 'Featuring: DJ Two', 'Featuring: DJ Three']],
  ])('keeps the names of a true credit: %s', (line, expected) => {
    expect(readCredits(line, true)).toEqual(expected);
  });

  it.each([
    ['Mixed by Artist Name', ['Mixed By: Artist Name']],
    ['MIX & MASTER BY: ARTIST NAME', ['Mastered By: Artist Name', 'Mixed By: Artist Name']],
    ['Mixed by Artist One, with additional mixing by Artist Two', ['Mixed By: Artist One', 'Mixed By: Artist Two']],
    ['mixed by Artist Name to Tape Machine 11', ['Mixed By: Artist Name']],
    ['Recorded live at Studio Name by Artist Name.', ['Recorded By: Artist Name']],
    ['Recorded in 2026 by Artist (dr) and Another (g, b, v)', ['Recorded By: Artist', 'Recorded By: Another']],
    ['Recording & Mix: Artist Name', ['Mixed By: Artist Name', 'Recorded By: Artist Name']],
    ['Mix Engineer: Artist Name', ['Engineer: Artist Name']],
    ['Recording engineers: Artist One and Artist Two', ['Engineer: Artist One', 'Engineer: Artist Two']],
    ['Photography - Artist Name', ['Photography By: Artist Name']],
    ['Music & Lyrics by Artist Name', ['Music By: Artist Name', 'Lyrics By: Artist Name']],
    ['Music: Artist Name (public domain)', ['Music By: Artist Name']],
    ['Words by Artist Name', ['Words By: Artist Name']],
    ['Arranged by Artist Name', ['Arranged By: Artist Name']],
  ])('credits the engineers and the authors: %s', (line, expected) => {
    expect(readCredits(line)).toEqual(expected);
  });

  it.each([
    ['Artwork by Artist One | Mastered by Artist Two', ['Artwork: Artist One', 'Mastered By: Artist Two']],
    ['Artwork by Artist One - Mastered by Artist Two', ['Artwork: Artist One', 'Mastered By: Artist Two']],
    ['Recorded by Artist One • Mixed by Artist Two', ['Recorded By: Artist One', 'Mixed By: Artist Two']],
    ['Track Title: music by Artist One | lyrics by Artist Two', []],
  ])('reads every credit of a line: %s', (line, expected) => {
    expect(readCredits(line)).toEqual(expected);
    expect(readCredits(line, true)).toEqual(expected);
  });

  it.each([
    'This is a live mix by Artist Name.',
    'Track Title: music by Artist Name',
    'Track Title: words and music by Artist Name',
    'Recorded: June 2026',
    'Recorded at: Studio Name',
    'Sheet music: Artist Name',
    'Music by respected artists:',
    'Music recorded, performed, and arranged by the artists listed',
  ])('finds no engineer or author of the release: %s', (line) => {
    expect(readCredits(line)).toEqual([]);
  });

  it.each([
    'Artist Name - vocals, acoustic guitar and bass',
    'Drums: Artist Name',
  ])('leaves the musicians to the user: %s', (line) => {
    expect(readCredits(line)).toEqual([]);
    expect(readCredits(line, true)).toEqual([]);
  });

  it('trusts a long line without capitals only in the credits', () => {
    const line = 'all the tracks on this record were written by artist name';

    expect(readCredits(line)).toEqual(['Written-By: Artist Name']);
    expect(readCredits(line, true)).toEqual([]);
  });
});
