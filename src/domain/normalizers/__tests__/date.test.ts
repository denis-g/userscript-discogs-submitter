import { describe, expect, it } from 'vitest';
import { normalizeReleaseDate } from '../date';

describe('normalizeReleaseDate', () => {
  it('normalizes Bandcamp date formats (DD Mmm YYYY)', () => {
    expect(normalizeReleaseDate('05 Aug 2024')).toBe('2024-08-05');
    expect(normalizeReleaseDate('5 Aug 2024')).toBe('2024-08-05');
  });

  it('normalizes partial Bandcamp patterns (Mmm YYYY)', () => {
    expect(normalizeReleaseDate('Aug 2024')).toBe('2024-08-00');
  });

  it('normalizes 7digital date formats (DD/MM/YYYY)', () => {
    expect(normalizeReleaseDate('05/08/2024')).toBe('2024-08-05');
    expect(normalizeReleaseDate('5/8/2024')).toBe('2024-08-05');
  });

  it('keeps the day and month of the German 7digital date (DD.MM.YYYY)', () => {
    expect(normalizeReleaseDate('08.11.2019')).toBe('2019-11-08');
  });

  it('normalizes the Dutch 7digital date (DD-MM-YYYY)', () => {
    expect(normalizeReleaseDate('08-11-2019')).toBe('2019-11-08');
  });

  it('keeps the day and month of the 7digital date of Singapore (YYYY/MM/DD)', () => {
    expect(normalizeReleaseDate('2021/02/26')).toBe('2021-02-26');
  });

  it('normalizes Juno Download date formats (DD Mmmm, YYYY)', () => {
    expect(normalizeReleaseDate('14 April, 2011')).toBe('2011-04-14');
    expect(normalizeReleaseDate('14 April 2011')).toBe('2011-04-14');
  });

  it('keeps the day written as an ordinal number', () => {
    expect(normalizeReleaseDate('28th July 2017')).toBe('2017-07-28');
    expect(normalizeReleaseDate('1st August, 2017')).toBe('2017-08-01');
    expect(normalizeReleaseDate('July 22nd, 2017')).toBe('2017-07-22');
  });

  it('normalizes Amazon Music date formats (Mmm DD YYYY)', () => {
    expect(normalizeReleaseDate('JUN 17 2021')).toBe('2021-06-17');
    expect(normalizeReleaseDate('June 7, 2021')).toBe('2021-06-07');
  });

  it('does not take an ordinary word before the year for a month', () => {
    expect(normalizeReleaseDate('Released 2021')).toBe('2021');
    expect(normalizeReleaseDate('Recorded 2020, released 14 April, 2021')).toBe('2021-04-14');
  });

  it('returns text without a date unchanged', () => {
    expect(normalizeReleaseDate('Coming soon')).toBe('Coming soon');
  });

  it('normalizes HDtracks date formats (Released YYYY-MM-DD)', () => {
    expect(normalizeReleaseDate('Released 2021-11-12')).toBe('2021-11-12');
  });

  it('extracts year from strings containing year-only info', () => {
    expect(normalizeReleaseDate('2009')).toBe('2009');
    expect(normalizeReleaseDate('Published in 1954')).toBe('1954');
  });

  it('returns null for empty or invalid input', () => {
    expect(normalizeReleaseDate('')).toBeNull();
    expect(normalizeReleaseDate(null)).toBeNull();
    expect(normalizeReleaseDate(undefined)).toBeNull();
  });
});
