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
          title: 'Track One (Bonus Track)',
          version: 'Radio Edit',
          artist: { name: 'Artist Name' },
          duration: 300,
          release: {
            title: 'Album Title (Remastered)',
            artist: { name: 'Artist Name' },
            label: { name: 'Label Name' },
            image: 'cover.jpg',
          },
        },
      ],
    });

    const result = await sevendigital.parse();

    expect(result.title).toBe('Album Title');
    expect(result.rawTitle).toBe('Album Title (Remastered)');
    expect(result.artists[0].name).toBe('Artist Name');
    expect(result.label).toBe('Label Name');
    expect(result.released).toBe('2026-04-13');
    expect(result.tracks).toHaveLength(1);
    expect(result.tracks[0].title).toBe('Track One (Radio Edit)');
    expect(result.tracks[0].isBonus).toBe(true);
    expect(result.cover).toBe('cover.jpg');
  });

  it.each([
    ['uk.7digital.com', '08/11/2019'],
    ['us.7digital.com', '11/08/2019'],
  ])('reads the date in the order of the country: %s', async (hostname, date) => {
    vi.stubGlobal('location', { href: `https://${hostname}/artist/artist-name/release/album-title` });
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
        { ...track, title: 'Track Five (Someone Remix)', version: 'Someone Remix [Explicit]' },
        { ...track, title: 'Track Six', version: 'Explicit' },
      ],
    });

    const result = await sevendigital.parse();

    expect(result.tracks.map(({ title }) => title)).toEqual([
      'Track One (Someone Remix)',
      'Track Two [Someone Remix]',
      'Radio (Radio Edit)',
      'Track Four',
      'Track Five (Someone Remix)',
      'Track Six',
    ]);
  });

  it.each([
    ['since 2016', `
      <div class="release-info">
        <h1 class="release-info-title">Album Title</h1><h2 class="release-info-artist"><a>Artist Name</a></h2>
        <span class="release-packshot-image"><img src="//web.archive.org/web/2016im_/http://example.com/1_350.jpg"></span>
        <strong class="release-data-label">Release Date:</strong><p class="release-data-info">08/28/2015</p>
        <div class="release-label-info"><strong class="release-data-label">Record Label:</strong><p class="release-data-info">Label Name</p></div>
      </div>
      <table><tr class="release-track"><td class="release-track-name"><p>Track One (Club Mix)</p><p class="release-track-list-additional">by <a>Artist Name</a></p></td><td class="release-track-time">3:19</td></tr></table>`],
    ['of 2013', `
      <img itemprop="image" src="//web.archive.org/web/2016im_/http://example.com/1_350.jpg">
      <div class="release-info"><h1 id="release-title">Album Title</h1><h2>by <a id="release-artist">Artist Name</a></h2>
        <ul class="release-details"><li>mp3</li><li> Released 8/28/2015 on <span class="recordlabel">Label Name</span></li></ul>
      </div>
      <table class="tracklist"><tr itemprop="tracks">
        <td class="trackpreview"><a data-artist="Artist Name">Preview</a></td>
        <td class="trackname"><a>Track One</a> <span class="trackadditional">&nbsp;(Club Mix)</span></td><td class="tracktime"> 3:19 </td>
      </tr></table>`],
  ])('reads an archived page without the API, the layout %s', async (_case, html) => {
    const url = 'https://web.archive.org/web/2016/https://us.7digital.com/artist/artist-name/release/album-title';

    vi.stubGlobal('location', { href: url });
    vi.stubGlobal('unsafeWindow', { location: new URL(url) });
    vi.mocked(networkRequest).mockClear();
    document.body.innerHTML = '<div class="calendar-grid"></div>';
    expect(sevendigital.test(url)).toBe(true);
    expect(sevendigital.hasRelease?.()).toBe(false);

    document.body.innerHTML = html;
    expect(sevendigital.hasRelease?.()).toBe(true);

    const result = await sevendigital.parse();

    vi.unstubAllGlobals();
    expect(networkRequest).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      cover: 'https://web.archive.org/web/2016im_/http://example.com/1_350.jpg',
      artists: [{ name: 'Artist Name' }],
      title: 'Album Title',
      label: 'Label Name',
      released: '2015-08-28',
      tracks: [{ title: 'Track One (Club Mix)', duration: '3:19', artists: [{ name: 'Artist Name' }] }],
    });
  });

  it.each([
    ['24-bit FLAC', true],
    ['MP3 320 kbps', false],
  ])('takes the bit depth of an archived page from its formats: %s', async (format, expected) => {
    const url = 'https://web.archive.org/web/2020/https://us.7digital.com/artist/artist-name/release/album-title';

    vi.stubGlobal('location', { href: url });
    vi.stubGlobal('unsafeWindow', { location: new URL(url) });
    document.body.innerHTML = `
      <div class="release-info"><h1 class="release-info-title">Album Title</h1><span class="package-info-type">${format}</span></div>
      <table><tr class="release-track"><td class="release-track-name"><p>Track One</p></td></tr></table>`;

    const result = await sevendigital.parse();

    vi.unstubAllGlobals();
    expect(result.is24Bit).toBe(expected);
  });

  it('does not take the digital booklet for a track', async () => {
    document.body.innerHTML = '<div class="release-info" data-releaseid="12345"></div>';

    const release = { title: 'Album Title', artist: { name: 'Artist Name' }, label: { name: 'Label Name' }, image: 'cover.jpg' };
    const track = { artist: { name: 'Artist Name' }, duration: 300, release };

    vi.mocked(networkRequest).mockResolvedValue({
      tracks: [{ ...track, title: 'Track One', type: 'audio' }, { ...track, title: 'Digital Booklet', type: 'pdf' }],
    });

    expect((await sevendigital.parse()).tracks.map(({ title }) => title)).toEqual(['Track One']);
  });
});
