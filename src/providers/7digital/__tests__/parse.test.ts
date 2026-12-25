// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { networkRequest } from '@/libs/network';
import { sevendigital } from '..';

vi.mock('@/libs/network');

describe('7digital provider', () => {
  it('fails with a clear message when the release has no tracks', async () => {
    document.body.innerHTML = '<div class="release-info" data-releaseid="12345"></div>';
    vi.mocked(networkRequest).mockResolvedValue({ tracks: [] });

    await expect(sevendigital.parse()).rejects.toThrow('No tracks found');
  });

  it('parses release data from the API response', async () => {
    document.body.innerHTML = `
      <div class="release-info" data-releaseid="12345"></div>
      <div class="release-data-label">Release Date</div>
      <div class="release-data-info">13 Apr 2026</div>
    `;

    vi.mocked(networkRequest).mockResolvedValue({
      tracks: [
        {
          title: 'Track One',
          version: 'Radio Edit',
          artist: { name: 'Artist Name' },
          duration: 300,
          release: {
            title: 'Album Title',
            artist: { name: 'Artist Name' },
            label: { name: 'Label Name' },
            image: 'cover.jpg',
          },
        },
      ],
    });

    const result = await sevendigital.parse();

    expect(result.title).toBe('Album Title');
    expect(result.artists[0].name).toBe('Artist Name');
    expect(result.label).toBe('Label Name');
    expect(result.released).toBe('2026-04-13');
    expect(result.tracks).toHaveLength(1);
    expect(result.tracks[0].title).toBe('Track One (Radio Edit)');
    expect(result.cover).toBe('cover.jpg');
  });

  it.each([
    ['uk.7digital.com', '08/11/2019'],
    ['us.7digital.com', '11/08/2019'],
  ])('reads the date in the order of the country: %s', async (hostname, date) => {
    vi.stubGlobal('location', { hostname });
    document.body.innerHTML = `
      <div class="release-info" data-releaseid="12345"></div>
      <div class="release-data-label">Release Date:</div>
      <div class="release-data-info">${date}</div>
    `;

    const release = { title: 'Album Title', artist: { name: 'Artist Name' }, label: { name: 'Label Name' }, image: 'cover.jpg' };

    vi.mocked(networkRequest).mockResolvedValue({
      tracks: [{ title: 'Track One', artist: { name: 'Artist Name' }, duration: 300, release }],
    });

    const result = await sevendigital.parse();

    vi.unstubAllGlobals();
    expect(result.released).toBe('2019-11-08');
  });

  it.each([
    ['24-bit/44.1kHz FLAC', true],
    ['16-bit/44.1kHz FLAC', false],
  ])('takes the bit depth from the formats of the release, not of the others: %s', async (format, expected) => {
    document.body.innerHTML = `
      <div class="release-info" data-releaseid="12345">
        <label><span class="release-format-label">320kbps MP3</span></label>
        <label><span class="release-format-label">${format}</span></label>
      </div>
      <ul class="coverart-package-info"><li class="is-24-bit">24-bit FLAC</li></ul>
    `;

    const release = { title: 'Album Title', artist: { name: 'Artist Name' }, label: { name: 'Label Name' }, image: 'cover.jpg' };

    vi.mocked(networkRequest).mockResolvedValue({
      tracks: [{ title: 'Track One', artist: { name: 'Artist Name' }, duration: 300, release }],
    });

    expect((await sevendigital.parse()).is24Bit).toBe(expected);
  });

  it('does not repeat a version that the title already has', async () => {
    document.body.innerHTML = '<div class="release-info" data-releaseid="12345"></div>';

    const release = { title: 'Album Title', artist: { name: 'Artist Name' }, label: { name: 'Label Name' }, image: 'cover.jpg' };
    const track = { artist: { name: 'Artist Name' }, duration: 300, release };

    vi.mocked(networkRequest).mockResolvedValue({
      tracks: [
        { ...track, title: 'Track One (Someone Remix)', version: 'Someone Remix' },
        { ...track, title: 'Track Two [Someone Remix]', version: 'someone remix' },
        { ...track, title: 'Radio', version: 'Radio Edit' },
        { ...track, title: 'Track Four' },
      ],
    });

    const result = await sevendigital.parse();

    expect(result.tracks.map(({ title }) => title)).toEqual([
      'Track One (Someone Remix)',
      'Track Two [Someone Remix]',
      'Radio (Radio Edit)',
      'Track Four',
    ]);
  });
});
