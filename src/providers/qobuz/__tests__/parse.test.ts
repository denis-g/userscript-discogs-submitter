// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { qobuz } from '..';

describe('qobuz provider', () => {
  it.each([
    ['https://www.qobuz.com/us-en/album/album-title-artist-name/0000000000001', true],
    ['https://web.archive.org/web/20190101000000/https://www.qobuz.com/us-en/album/album-title/0000000000001', true],
    ['https://www.qobuz.com/us-en/interpreter/artist-name/123', false],
    ['https://www.qobuz.com/us-en/shop', false],
  ])('is offered only on release pages: %s', (url, expected) => {
    expect(qobuz.test(url)).toBe(expected);
  });

  it.each([
    ['us-en', 'Released on 9/27/19 by', '2019-09-27'],
    ['fr-fr', 'Paru le 01/02/1981 chez', '1981-02-01'],
  ])('reads the layout of 2019 from the archive, the date in the order of the country: %s', async (country, line, released) => {
    vi.stubGlobal('unsafeWindow', { location: new URL(`https://web.archive.org/web/2019/https://www.qobuz.com/${country}/album/album-title/1`) });
    document.body.innerHTML = '<div class="calendar-grid"></div>';
    expect(qobuz.hasRelease?.()).toBe(false);

    document.body.innerHTML = `
      <img class="album-cover__image" src="https://web.archive.org/web/2019im_/https://static.qobuz.com/images/covers/1_600.jpg">
      <div class="album-meta">
        <h1 class="album-meta__title" title="Album Title">Album Title <span class="album-meta__artist">Artist Name</span></h1>
        <ul><li class="album-meta__item"> ${line} <a href="/${country}/label/label-name/1">Label Name</a></li><li class="album-meta__item">Genre</li></ul>
      </div>
      <div class="track"><div class="track__items">
        <div class="track__item track__item--number">1</div>
        <span class="track__item track__item--name">Track One</span><span class="track__item track__item--duration">00:03:38</span>
      </div></div>`;
    expect(qobuz.hasRelease?.()).toBe(true);

    const result = await qobuz.parse();

    vi.unstubAllGlobals();
    expect(result).toMatchObject({
      cover: 'https://web.archive.org/web/2019im_/https://static.qobuz.com/images/covers/1_600.jpg',
      artists: [{ name: 'Artist Name' }],
      title: 'Album Title',
      label: 'Label Name',
      released,
      tracks: [{ title: 'Track One', duration: '3:38', artists: [{ name: 'Artist Name' }] }],
    });
  });

  it('reads the layout of 2016 from the archive, the month in the language of the page', async () => {
    vi.stubGlobal('unsafeWindow', { location: new URL('https://web.archive.org/web/2016/http://www.qobuz.com/fr-fr/album/album-title/1') });
    document.body.innerHTML = `
      <div id="info">
        <a id="product-cover-link"><img src="blank.png" data-src="https://example.com/1_300.jpg"></a>
        <div class="meta"><h1 title="Album Title">Album Title</h1><h2>Artist Name</h2>
          <p>Paru le <span>1 août 2009</span> chez <a href="/fr-fr/label/label-name/1">Label Name</a></p>
        </div>
      </div>
      <ol class="tracks"><div class="media"><div class="media-title">DISQUE 1</div><li class="track">
        <span class="title"><span class="track-number">1</span><span class="track-title">Track One <i>(Club Mix)</i></span></span>
        <span class="duration">00:03:38 <button>44,1 kHz</button></span>
      </li></div></ol>`;

    const result = await qobuz.parse();

    vi.unstubAllGlobals();
    expect(result).toMatchObject({
      cover: 'https://example.com/1_300.jpg',
      artists: [{ name: 'Artist Name' }],
      title: 'Album Title',
      label: 'Label Name',
      released: '2009-08-01',
      tracks: [{ title: 'Track One (Club Mix)', duration: '3:38' }],
    });
  });

  it('parses release data from the JSON-LD and the DOM', async () => {
    document.body.innerHTML = `
      <script type="application/ld+json">
        {
          "@type": "Product",
          "name": "Album Title",
          "releaseDate": "2026-01-01"
        }
      </script>
      <div class="album-meta">
        <div class="album-meta__title">
          <span class="artist-name">Artist Name</span>
          <span class="album-title">Album Title (Remastered)</span>
        </div>
        <div class="album-meta__item">
          <a href="/label/Label Name">Label Name</a>
        </div>
      </div>
      <img class="album-cover__image" src="cover_600.jpg" />
      <div id="playerTracks">
        <div class="player__item">
          <div class="track__item--name">Track One (Bonus Track)</div>
          <div class="track__item--artist">Artist Name</div>
          <div class="track__item--duration">05:00</div>
        </div>
      </div>
    `;

    const result = await qobuz.parse();

    expect(result.title).toBe('Album Title');
    expect(result.rawTitle).toBe('Album Title (Remastered)');
    expect(result.artists[0].name).toBe('Artist Name');
    expect(result.label).toBe('Label Name');
    expect(result.released).toBe('2026-01-01');
    expect(result.tracks).toHaveLength(1);
    expect(result.tracks[0].title).toBe('Track One');
    expect(result.tracks[0].isBonus).toBe(true);
    expect(result.cover).toBe('cover_max.jpg');
    expect(result.thumb).toBe('cover_600.jpg');
  });

  it.each([
    ['24-Bit/96 kHz', true],
    ['16-Bit/44.1 kHz', false],
  ])('takes the bit depth of the album, not of the menu of the store: %s', async (quality, expected) => {
    document.body.innerHTML = `
      <a>Qobuz 24-bit Hi-Res Collection</a>
      <div class="album-meta">
        <div class="album-quality">
          <span class="album-quality__info">${quality}</span>
          <span class="album-quality__info">Stereo</span>
        </div>
      </div>
      <div id="playerTracks"></div>
    `;

    expect((await qobuz.parse()).is24Bit).toBe(expected);
  });

  describe('an album longer than one page of tracks', () => {
    const TRACK = '<div class="player__item"><div class="track__item--name">Track</div></div>';

    afterEach(() => {
      vi.useRealTimers();
      delete (globalThis as any).unsafeWindow;
    });

    /** Shows the first 50 tracks of 120; the loader of the page adds up to 50 more per call, later. */
    function openLongAlbum(available: number): void {
      vi.useFakeTimers();
      document.body.innerHTML = `<div id="playerTracks" data-nbtracks="120">${TRACK.repeat(50)}</div>`;

      const list = document.querySelector('#playerTracks')!;

      (globalThis as any).unsafeWindow = {
        infiniteScroll: () => setTimeout(() => {
          list.insertAdjacentHTML('beforeend', TRACK.repeat(Math.min(50, available - list.children.length)));
        }, 300),
      };
    }

    it('is parsed with all its tracks', async () => {
      openLongAlbum(120);

      const loading = qobuz.beforeParse!();

      await vi.runAllTimersAsync();
      await loading;

      expect((await qobuz.parse()).tracks).toHaveLength(120);
    });

    it('is loaded with the button "See more" when the page has no loader function', async () => {
      openLongAlbum(120);

      const { infiniteScroll } = (globalThis as any).unsafeWindow;

      (globalThis as any).unsafeWindow = {};
      document.body.insertAdjacentHTML('beforeend', '<button class="player-more__button"></button>');
      document.querySelector('.player-more__button')!.addEventListener('click', infiniteScroll);

      const loading = qobuz.beforeParse!();

      await vi.runAllTimersAsync();
      await loading;

      expect((await qobuz.parse()).tracks).toHaveLength(120);
    });

    it('is refused instead of parsed in part when the tracks do not load', async () => {
      openLongAlbum(100);

      const loading = qobuz.beforeParse!();

      await vi.runAllTimersAsync();
      await loading;

      await expect(qobuz.parse()).rejects.toThrow('100 of 120');
    });
  });

  it('gives a remix the artist of the album when the page names only the remixer', async () => {
    document.body.innerHTML = `
      <div class="album-meta__title"><span class="artist-name">Artist One</span></div>
      <div id="playerTracks">
        <div class="player__item">
          <div class="track__item--name">Track One (Artist Two Remix)</div>
          <div class="track__item--artist">Artist Two</div>
        </div>
      </div>
    `;

    const [track] = (await qobuz.parse()).tracks;

    expect(track.artists).toEqual([{ name: 'Artist One', join: ',' }]);
    expect(track.extraartists).toEqual([{ name: 'Artist Two', role: 'Remix' }]);
  });

  it('gives a remix the artist of the album when another version gives no credit', async () => {
    document.body.innerHTML = `
      <div class="album-meta__title"><span class="artist-name">The Artist One</span></div>
      <div id="playerTracks">
        <div class="player__item">
          <div class="track__item--name">Track One (Artist Two Remix)</div>
          <div class="track__item--artist">Artist Two</div>
        </div>
        <div class="player__item">
          <div class="track__item--name">Track One (Artist Three Edit)</div>
          <div class="track__item--artist">Artist Three</div>
        </div>
        <div class="player__item">
          <div class="track__item--name">Track One</div>
          <div class="track__item--artist">Artist One</div>
        </div>
      </div>
    `;

    const [track] = (await qobuz.parse()).tracks;

    expect(track.artists).toEqual([{ name: 'The Artist One', join: ',' }]);
  });

  it('keeps the artist of a remix on a mix of tracks by other artists', async () => {
    document.body.innerHTML = `
      <div class="album-meta__title"><span class="artist-name">Artist One</span></div>
      <div id="playerTracks">
        <div class="player__item">
          <div class="track__item--name">Track One (Artist Two Remix)</div>
          <div class="track__item--artist">Artist Two</div>
        </div>
        <div class="player__item">
          <div class="track__item--name">Track Two</div>
          <div class="track__item--artist">Artist Three</div>
        </div>
      </div>
    `;

    const [track] = (await qobuz.parse()).tracks;

    expect(track.artists).toEqual([{ name: 'Artist Two', join: ',' }]);
  });

  it.each([
    ['https://example.com/images/covers/cover_600.jpg', 'https://example.com/images/covers/cover_max.jpg'],
    ['https://example.com/images/covers/cover_230.jpg', 'https://example.com/images/covers/cover_max.jpg'],
    ['https://example.com/images/covers/cover_150.jpg', 'https://example.com/images/covers/cover_max.jpg'],
    ['https://example.com/images/covers/cover_300.jpg', 'https://example.com/images/covers/cover_max.jpg'],
    ['https://example.com/images/covers/cover_800.jpg', 'https://example.com/images/covers/cover_max.jpg'],
  ])('takes the largest cover for %s: %s', async (sourceUrl, expectedMaxUrl) => {
    document.body.innerHTML = `
      <img class="album-cover__image" src="${sourceUrl}" />
      <div id="playerTracks"></div>
    `;

    const result = await qobuz.parse();

    expect(result.cover).toBe(expectedMaxUrl);
    expect(result.thumb).toBe(sourceUrl);
  });
});
