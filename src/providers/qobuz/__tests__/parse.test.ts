// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { qobuz } from '..';

describe('qobuz provider', () => {
  it.each([
    ['https://www.qobuz.com/us-en/album/album-title-artist-name/0000000000001', true],
    ['https://www.qobuz.com/us-en/interpreter/artist-name/123', false],
    ['https://www.qobuz.com/us-en/shop', false],
  ])('is offered only on release pages: %s', (url, expected) => {
    expect(qobuz.test(url)).toBe(expected);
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
          <span class="album-title">Album Title</span>
        </div>
        <div class="album-meta__item">
          <a href="/label/Label Name">Label Name</a>
        </div>
      </div>
      <img class="album-cover__image" src="cover_600.jpg" />
      <div id="playerTracks">
        <div class="player__item">
          <div class="track__item--name">Track One</div>
          <div class="track__item--artist">Artist Name</div>
          <div class="track__item--duration">05:00</div>
        </div>
      </div>
    `;

    const result = await qobuz.parse();

    expect(result.title).toBe('Album Title');
    expect(result.artists[0].name).toBe('Artist Name');
    expect(result.label).toBe('Label Name');
    expect(result.released).toBe('2026-01-01');
    expect(result.tracks).toHaveLength(1);
    expect(result.tracks[0].title).toBe('Track One');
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
