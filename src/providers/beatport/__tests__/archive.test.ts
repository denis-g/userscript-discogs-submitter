// @vitest-environment happy-dom
import type { ReleaseData } from '@/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { networkRequest } from '@/libs/network';
import { beatport } from '..';

vi.mock('@/libs/network');

/** The fields every layout gives, with the names of the artists alone. */
function summarize({ title, artists, label, number, released, thumb, cover, tracks }: ReleaseData): Record<string, unknown> {
  return {
    title,
    label,
    number,
    released,
    thumb,
    cover,
    artists: artists.map(({ name }) => name),
    tracks: tracks.map(track => [track.title, track.artists.map(({ name }) => name), track.extraartists.map(({ name, role }) => `${role}: ${name}`), track.duration, track.bpm]),
  };
}

const expected = {
  title: 'Album Title',
  label: 'Label Name',
  number: 'ABC001',
  released: '2013-09-02',
  // The archived page has one size, which the widget shows too
  thumb: 'https://geo-media.beatport.com/image/cover.jpg',
  cover: 'https://geo-media.beatport.com/image/cover.jpg',
  artists: ['Artist One', 'Artist Two'],
  tracks: [
    ['Track Title 1', ['Artist One', 'Artist Two'], [], '4:07', 128],
    ['Track Title 2 (Artist Three Remix)', ['Artist One'], ['Remix: Artist Three'], '1:05:02', 125],
  ],
};

describe('beatport pages in the Web Archive', () => {
  beforeEach(() => {
    vi.mocked(networkRequest).mockReset();
    vi.stubGlobal('unsafeWindow', { location: new URL('https://web.archive.org/web/2018/https://www.beatport.com/release/album-title/1368940') });
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ['https://web.archive.org/web/20180307000000/https://www.beatport.com/release/album-title/1368940', true],
    ['https://web.archive.org/web/20120221000000/http://www.beatport.com:80/release/!album-title/1368940', true],
    ['https://web.archive.org/web/20210217000000/beatport.com/release//1368940?utm_source=x', true],
    ['https://web.archive.org/web/20250803000000/https://www.beatport.com/es/release/album-title/1368940', true],
    ['https://web.archive.org/web/20180307000000/https://www.beatport.com/track/track-title/1368940', false],
    ['https://web.archive.org/web/20180307000000/https://www.beatport.com/artist/release/55', false],
  ])('is offered only on the address of a release: %s', (url, isOffered) => {
    expect(beatport.test(url)).toBe(isOffered);
  });

  it('has no release without tracks: the calendar of the archive has the address of a release too', () => {
    expect(beatport.hasRelease?.()).toBe(false);
  });

  it('reads the data of the page of 2025 without a request to the API', async () => {
    const release = {
      name: 'Album Title',
      artists: [{ name: 'Artist One' }, { name: 'Artist Two' }],
      label: { name: 'Label Name' },
      catalog_number: 'ABC001',
      publish_date: '2013-09-02',
      image: { uri: expected.cover },
    };
    const results = [
      { name: 'Track Title 1', mix_name: 'Original Mix', artists: release.artists, remixers: [], length: '4:07', bpm: 128 },
      { name: 'Track Title 2', mix_name: 'Artist Three Remix', artists: [{ name: 'Artist One' }], remixers: [{ name: 'Artist Three' }], length: '1:05:02', bpm: 125 },
    ];
    const queries = [
      { queryKey: ['release-1368940'], state: { data: release } },
      { queryKey: ['tracks', { release_id: 1368940 }], state: { data: { results, next: null } } },
      { queryKey: ['release-1368940-recommendations'], state: { data: { results: [release] } } },
    ];
    const script = document.createElement('script');

    script.id = '__NEXT_DATA__';
    script.type = 'application/json';
    script.textContent = JSON.stringify({ props: { pageProps: { release, dehydratedState: { queries } } } });
    document.body.append(script);

    expect(beatport.hasRelease?.()).toBe(true);
    expect(summarize(await beatport.parse())).toEqual(expected);
    expect(networkRequest).not.toHaveBeenCalled();
  });

  it('fails on a page of 2025 that holds only the first tracks of the release', async () => {
    const queries = [{ queryKey: ['tracks'], state: { data: { results: [{ name: 'Track Title', mix_name: '' }], next: 'page=2' } } }];

    document.body.innerHTML = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { release: {}, dehydratedState: { queries } } } })}</script>`;

    await expect(beatport.parse()).rejects.toThrow('only the first 1 tracks');
  });

  it('reads the layout of 2018 - 2021', async () => {
    document.body.innerHTML = `
      <div class="interior-release-chart-content">
        <img src="${expected.cover}" class="interior-release-chart-artwork">
        <h1>Album Title</h1>
        <ul class="interior-release-chart-content-list">
          <li class="interior-release-chart-content-item"><span class="value"><a href="/artist/artist-one/1" data-artist="1">Artist One</a>, <a href="/artist/artist-two/2" data-artist="2">Artist Two</a>, <a href="/artist/artist-one/1" data-artist="1">Artist One</a></span></li>
          <li class="interior-release-chart-content-item"><span class="category">Release Date</span><span class="value">2013-09-02</span></li>
          <li class="interior-release-chart-content-item"><span class="category">Label</span><span class="value"><a href="/label/label-name/3">Label Name</a></span></li>
          <li class="interior-release-chart-content-item"><span class="category">Catalog</span><span class="value">ABC001</span></li>
        </ul>
      </div>
      <div class="bucket tracks interior-release-tracks">
        <p class="buk-track-remixers bucket-track-header-col">Remixers</p>
        <ul>
          <li class="bucket-item ec-item track">
            <span class="buk-track-primary-title" title="Track Title 1">Track Title 1</span> <span class="buk-track-remixed">Original Mix</span>
            <p class="buk-track-artists"><a href="/artist/artist-one/1">Artist One</a>, <a href="/artist/artist-two/2">Artist Two</a></p>
            <p class="buk-track-remixers"></p>
            <p class="buk-track-bpm">128</p><p class="buk-track-length">4:07</p>
          </li>
          <li class="bucket-item ec-item track">
            <span class="buk-track-primary-title" title="Track Title 2">Track Title 2</span> <span class="buk-track-remixed">Artist Three Remix</span>
            <p class="buk-track-artists"><a href="/artist/artist-one/1">Artist One</a></p>
            <p class="buk-track-remixers"><a href="/artist/artist-three/4">Artist Three</a></p>
            <p class="buk-track-bpm">125</p><p class="buk-track-length">1:05:02</p>
          </li>
        </ul>
      </div>
    `;

    expect(beatport.hasRelease?.()).toBe(true);
    expect(summarize(await beatport.parse())).toEqual(expected);
  });

  it('takes the artists of the tracks when the page names none, and no barcode as the catalog number', async () => {
    const rows = ['Artist One', 'Artist Two', 'Artist One'].map(artist => `
      <li class="bucket-item track">
        <span class="buk-track-primary-title">Track Title</span> <span class="buk-track-remixed">Original Mix</span>
        <p class="buk-track-artists"><a href="/artist/1">${artist}</a></p>
      </li>
    `);

    document.body.innerHTML = `
      <div class="interior-release-chart-content">
        <h1>Album Title</h1>
        <ul class="interior-release-chart-content-list">
          <li class="interior-release-chart-content-item"><span class="category">Catalog</span><span class="value">000000000000</span></li>
        </ul>
      </div>
      <ul class="interior-release-tracks">${rows.join('')}</ul>
    `;

    const { artists, number } = await beatport.parse();

    expect(artists.map(({ name }) => name)).toEqual(['Artist One', 'Artist Two']);
    expect(number).toBeNull();
  });

  it.each(['Label', 'Labels'])('reads the layout of 2012 - 2014, the line of the label is "%s"', async (labelLine) => {
    document.body.innerHTML = `
      <div class="line release-detail">
        <img class="tile-image" src="${expected.cover}">
        <table class="meta-data"><tbody>
          <tr><td class="meta-data-label">Release Date</td><td class="meta-data-value">2013-09-02</td></tr>
          <tr><td class="meta-data-label">${labelLine}</td><td class="meta-data-value"><a href="/label/label-name/3">Label Name</a></td></tr>
          <tr><td class="meta-data-label">Catalog #</td><td class="meta-data-value">ABC001</td></tr>
        </tbody></table>
        <div class="unit lastUnit"><h2>Album Title</h2><div class="txt-dark-blue"><a href="/artist/artist-one/1" title="Artist One">Artist One</a>, <a href="/artist/artist-two/2" title="Artist Two">Artist Two</a></div></div>
      </div>
      <table class="track-grid track-grid-release"><tbody>
        <tr class="track-grid-content playRow" data-json='{"name":"Track Title 1","mixName":"Original Mix","length":"4:07","bpm":128,"artists":[{"name":"Artist One","type":"Artist"},{"name":"Artist Two","type":"Artist"}]}'>
          <td class="titleColumn"><span class="artistList">Artist One, Artist Two</span></td>
        </tr>
        <!-- From 2013 on the data stands on the button, and the visible list puts the remixer among the artists -->
        <tr class="track-grid-content playRow">
          <td><span class="play-queue" data-json='{"name":"Track Title 2","mixName":"Artist Three Remix","length":"1:05:02","bpm":125,"artists":[{"name":"Artist Three","type":"remixer"},{"name":"Artist One","type":"artist"}]}'></span></td>
          <td class="titleColumn"><span class="artistList">Artist Three, Artist One</span></td>
        </tr>
      </tbody></table>
    `;

    expect(beatport.hasRelease?.()).toBe(true);
    expect(summarize(await beatport.parse())).toEqual(expected);
  });
});
