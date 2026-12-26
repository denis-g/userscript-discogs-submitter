import { describe, expect, it } from 'vitest';
import { capitalizeString, cleanString, escapeHtml, extractBpm } from '../string';

describe('cleanString', () => {
  it('trims whitespace and collapses multiple spaces', () => {
    expect(cleanString('  hello   world  ')).toBe('hello world');
    expect(cleanString('\n\t  hello \n world \t')).toBe('hello world');
  });

  it('handles &nbsp; entities', () => {
    expect(cleanString('hello&nbsp;world')).toBe('hello world');
    expect(cleanString('hello&NBSP;world')).toBe('hello world');
  });

  it('can preserve internal whitespace if requested', () => {
    expect(cleanString('  hello   world  ', false)).toBe('hello   world');
  });

  it('strips zero-width and invisible formatting characters', () => {
    // Zero-width space / non-joiner / joiner, word joiner, BOM, soft hyphen, directional marks
    expect(cleanString('Arti\u200Bst')).toBe('Artist');
    expect(cleanString('Track\u200C\u200DName')).toBe('TrackName');
    expect(cleanString('Label\u2060\uFEFF')).toBe('Label');
    expect(cleanString('Rec\u00ADord')).toBe('Record');
    expect(cleanString('\u200EArtist\u200F')).toBe('Artist');
  });

  it('strips bidirectional formatting controls', () => {
    // Arabic letter mark, embedding/override (U+202A-U+202E), isolates (U+2066-U+2069)
    expect(cleanString('\u061CArtist')).toBe('Artist');
    expect(cleanString('\u202AArt\u202Bist\u202C')).toBe('Artist');
    expect(cleanString('\u202DArt\u202Eist')).toBe('Artist');
    expect(cleanString('\u2066Art\u2067ist\u2068\u2069')).toBe('Artist');
  });

  it('normalizes non-breaking spaces to regular spaces', () => {
    expect(cleanString('hello\u00A0world')).toBe('hello world');
    // Preserved-whitespace mode still normalizes the nbsp itself
    expect(cleanString('a\u00A0b', false)).toBe('a b');
  });

  it('normalizes typographic ellipses to three dots', () => {
    expect(cleanString('Track Title…')).toBe('Track Title...');
    expect(cleanString('Wait⋯ what')).toBe('Wait... what');
  });

  it('normalizes dash variants to a plain hyphen', () => {
    expect(cleanString('Artist – Title')).toBe('Artist - Title');
    expect(cleanString('Artist — Title')).toBe('Artist - Title');
    expect(cleanString('A ― B')).toBe('A - B');
    expect(cleanString('5−3')).toBe('5-3');
    expect(cleanString('Ｆｕｌｌ－width')).toBe('Ｆｕｌｌ-width');
  });

  it('returns null for empty or non-string input', () => {
    expect(cleanString('')).toBe(null);
    expect(cleanString('   ')).toBe(null);
    expect(cleanString(null)).toBe(null);
    expect(cleanString(undefined)).toBe(null);
    expect(cleanString(123 as any)).toBe(null);
  });
});

describe('capitalizeString', () => {
  it('keeps the casing of words spelled with a dollar sign', () => {
    expect(capitalizeString('Artist $tar')).toBe('Artist $tar');
  });

  it('standardizes basic track titles to Title Case', () => {
    expect(capitalizeString('yet another track')).toBe('Yet Another Track');
    expect(capitalizeString('LIVE AT LONDON')).toBe('Live At London');
    expect(capitalizeString('I AM Emotional')).toBe('I Am Emotional');
    expect(capitalizeString('AM I Emotional?')).toBe('Am I Emotional?');
    expect(capitalizeString('A.M. Radio')).toBe('A.M. Radio');
    expect(capitalizeString('9 AM')).toBe('9 AM');
    expect(capitalizeString('10:30 PM')).toBe('10:30 PM');
    expect(capitalizeString('9AM')).toBe('9AM');
    expect(capitalizeString('10PM')).toBe('10PM');
  });

  it('handles abbreviations and preserved words from ignore map', () => {
    expect(capitalizeString('dj artist name')).toBe('DJ Artist Name');
    expect(capitalizeString('vip mix')).toBe('VIP Mix');
    expect(capitalizeString('A.I. revolution')).toBe('A.I. Revolution');
    expect(capitalizeString('usa anthem')).toBe('USA Anthem');
    expect(capitalizeString('Album Title NYC')).toBe('Album Title NYC');
    expect(capitalizeString('Track Title (Live @ the BBC)')).toBe('Track Title (Live @ The BBC)');
  });

  it.each([
    ['omg', 'OMG'],
    ['fka artist', 'FKA Artist'],
    ['ltj artist', 'LTJ Artist'],
    ['rmc artist & ysr artist', 'RMC Artist & YSR Artist'],
    ['artist xcx', 'Artist XCX'],
    ['track title ftg (45 rpm)', 'Track Title FTG (45 RPM)'],
    ['Track Title (FDD + HDD)', 'Track Title (FDD + HDD)'],
    ['EST Artist', 'EST Artist'],
    ['La Vie Est Belle', 'La Vie Est Belle'],
    ['Track Title in G, RV418 - 1. Allegro', 'Track Title In G, RV418 - 1. Allegro'],
    ['TRACK TITLE BWV1007', 'Track Title BWV1007'],
    ['Track Title, VB 29', 'Track Title, VB 29'],
    // Words of other languages: capitals only where the store writes them
    ['OG Artist', 'OG Artist'],
    ['OG', 'OG'],
    ['Track Title VA VOLUME', 'Track Title VA Volume'],
    ['Que Se Va', 'Que Se Va'],
    ['TRACK TITLE VA', 'Track Title Va'],
    // The country of an artist
    ['Artist Name (FR)', 'Artist Name (FR)'],
    ['Track Title (It)', 'Track Title (It)'],
    ['TRACK TITLE (IT)', 'Track Title (It)'],
    ['Do IT Again', 'Do It Again'],
  ])('knows an abbreviation from a word: %s', (text, expected) => {
    expect(capitalizeString(text)).toBe(expected);
  });

  it('keeps every dot of an acronym in brackets', () => {
    expect(capitalizeString('Track Title [v.i.p.]')).toBe('Track Title [V.I.P.]');
    expect(capitalizeString('Track Title (Live In The U.S.A.)')).toBe('Track Title (Live In The U.S.A.)');
  });

  it.each([
    ['part xxi', 'Part XXI'],
    ['Volume XL', 'Volume XL'],
    ['Album Title (LXIV)', 'Album Title (LXIV)'],
    ['ALBUM TITLE MMXXVI', 'Album Title MMXXVI'],
    ['Part XX-XXI', 'Part XX-XXI'],
  ])('writes Roman numerals in capitals: %s', (text, expected) => {
    expect(capitalizeString(text)).toBe(expected);
  });

  it.each([
    ['CLUB MIX', 'Club Mix'],
    ['LIV', 'Liv'],
    ['DIX', 'Dix'],
    ['MMM', 'Mmm'],
    // Letters of the numerals in an order no numeral has
    ['CIVIL', 'Civil'],
    ['XXXX', 'Xxxx'],
  ])('does not take a word for a Roman numeral: %s', (text, expected) => {
    expect(capitalizeString(text)).toBe(expected);
  });

  it('preserves stylistic mixed case', () => {
    expect(capitalizeString('iPhone')).toBe('iPhone');
    expect(capitalizeString('McDonalds')).toBe('McDonalds');
  });

  it('cleans punctuation and whitespace', () => {
    expect(capitalizeString('Track title (  Mix  )')).toBe('Track Title (Mix)');
    expect(capitalizeString('It`s a track title')).toBe('It\'s A Track Title');
    expect(capitalizeString('It´s another track title')).toBe('It\'s Another Track Title');
    expect(capitalizeString('It‘s a track title')).toBe('It\'s A Track Title');
    expect(capitalizeString('Itʼs a track title')).toBe('It\'s A Track Title');
  });

  it('handles empty input gracefully', () => {
    expect(capitalizeString('')).toBe('');
    expect(capitalizeString(null)).toBe('');
    expect(capitalizeString(undefined)).toBe('');
  });
});

describe('extractBpm', () => {
  it('extracts bpm values reliably', () => {
    expect(extractBpm('track title 123 bpm')).toBe(123);
    expect(extractBpm('track title 123bpm')).toBe(123);
    expect(extractBpm('track title - 123 bpm')).toBe(123);
    expect(extractBpm('track title - 123bpm')).toBe(123);
    expect(extractBpm('track title (123 bpm)')).toBe(123);
    expect(extractBpm('track title (123bpm)')).toBe(123);
    expect(extractBpm('track title [123 BPM]')).toBe(123);
    expect(extractBpm('track title [123BPM]')).toBe(123);
    expect(extractBpm('no bpm here')).toBeUndefined();
  });
});

describe('escapeHtml', () => {
  it('escapes the five HTML-significant characters', () => {
    expect(escapeHtml('<img src=x onerror=alert(1)>')).toBe('&lt;img src=x onerror=alert(1)&gt;');
    expect(escapeHtml('Rock & Roll')).toBe('Rock &amp; Roll');
    expect(escapeHtml('say "hi"')).toBe('say &quot;hi&quot;');
    expect(escapeHtml('it\'s')).toBe('it&#39;s');
  });

  it('returns an empty string for empty or nullish input', () => {
    expect(escapeHtml('')).toBe('');
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });

  it('leaves safe text untouched', () => {
    expect(escapeHtml('Artist Name - Track Title')).toBe('Artist Name - Track Title');
  });
});
