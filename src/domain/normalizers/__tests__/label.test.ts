import { describe, expect, it } from 'vitest';
import { isDistributor, normalizeLabel } from '../label';

describe('isDistributor', () => {
  it.each([
    ['distrokid', true],
    // The label DistroKid gives to an artist without one
    ['1234567 Records DK', true],
    ['Some Records DK', false],
    ['1234567 Records', false],
  ])('knows a distribution service from a label: %s', (label, expected) => {
    expect(isDistributor(label)).toBe(expected);
  });
});

describe('normalizeLabel', () => {
  it('returns "Not On Label" for empty input', () => {
    expect(normalizeLabel(null, 'Artist Name')).toBe('Not On Label');
    expect(normalizeLabel('', 'Artist Name')).toBe('Not On Label');
  });

  it('transforms matching label and artist to "Not On Label (... Self-released)"', () => {
    expect(normalizeLabel('Artist Name', 'Artist Name')).toBe('Not On Label (Artist Name Self-released)');
  });

  it('is case-insensitive when matching', () => {
    expect(normalizeLabel('ARTIST NAME', 'Artist Name')).toBe('Not On Label (Artist Name Self-released)');
    expect(normalizeLabel('artist name', 'Artist Name')).toBe('Not On Label (Artist Name Self-released)');
    expect(normalizeLabel('Artist Name', 'ARTIST NAME')).toBe('Not On Label (ARTIST NAME Self-released)');
  });

  it('trims whitespace when matching', () => {
    expect(normalizeLabel('  Artist Name  ', 'Artist Name')).toBe('Not On Label (Artist Name Self-released)');
    expect(normalizeLabel('Artist Name', '  Artist Name  ')).toBe('Not On Label (Artist Name Self-released)');
  });

  it('returns the original label if it does not match the artist', () => {
    expect(normalizeLabel('Label Name', 'Artist Name')).toBe('Label Name');
  });

  it('keeps the label when the artist is missing', () => {
    expect(normalizeLabel('ARTIST NAME', null)).toBe('ARTIST NAME');
    expect(normalizeLabel('ARTIST NAME', '')).toBe('ARTIST NAME');
  });
});
