// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { bandcamp } from '..';

/** Stubs `unsafeWindow` so `isWebarchive()` sees a Wayback Machine URL. */
function stubWebarchiveUrl(): void {
  (globalThis as any).unsafeWindow = {
    location: { href: 'https://web.archive.org/web/timestamp/http://example.bandcamp.com/album/title' },
  };
}

describe('bandcamp provider', () => {
  afterEach(() => {
    delete (globalThis as any).unsafeWindow;
  });

  it('matches web.archive.org URLs that preserve the original port (e.g. :80)', () => {
    const archivedWithPort = 'https://web.archive.org/web/timestamp/http://example.bandcamp.com:80/album/title';

    expect(bandcamp.test(archivedWithPort)).toBe(true);
  });

  it('matches live and archived track URLs', () => {
    expect(bandcamp.test('https://example.bandcamp.com/track/track-title')).toBe(true);
    expect(bandcamp.test('https://web.archive.org/web/timestamp/https://example.bandcamp.com/track/track-title')).toBe(true);
    expect(bandcamp.test('https://web.archive.org/web/timestamp/http://example.bandcamp.com:80/track/track-title')).toBe(true);
  });

  it.each([
    ['https://web.archive.org/web/20200101000000/example.bandcamp.com:80/album/title', true],
    ['https://web.archive.org/web/20200101000000/example.bandcamp.com:80/track/track-title', true],
    ['https://web.archive.org/web/20200101000000/example.bandcamp.com/', true],
    ['https://web.archive.org/web/20200101000000/example.bandcamp.com', true],
    ['https://web.archive.org/web/20200101000000/http://example.bandcamp.com:80/', true],
    ['https://web.archive.org/web/20200101000000/https://example.bandcamp.com/?from=embed#top', true],
    ['https://web.archive.org/web/20200101000000/https://example.bandcamp.com/music', false],
    ['https://web.archive.org/web/20200101000000/https://bandcamp.com/', false],
    ['https://web.archive.org/web/20200101000000/https://example.com/example.bandcamp.com/', false],
    ['https://example.bandcamp.com/', false],
  ])('matches archived release and band home pages, with or without the scheme: %s', (url, expected) => {
    expect(bandcamp.test(url)).toBe(expected);
  });

  it('is offered on a band home page only when it shows a release', () => {
    document.body.innerHTML = '<ol id="music-grid"><li><p class="title">Album Title</p></li></ol>';
    expect(bandcamp.hasRelease?.()).toBe(false);

    document.body.innerHTML = '<div id="name-section"><h2 class="trackTitle">Album Title</h2></div>';
    expect(bandcamp.hasRelease?.()).toBe(true);
  });

  it('parses basic album data from the DOM', async () => {
    document.body.innerHTML = `
      <div id="name-section">
        <h2 class="trackTitle" itemprop="name">Album Title</h2>
        <h3 class="album-artist">by <span itemprop="byArtist">Artist Name</span></h3>
      </div>
      <div id="band-name-location">
        <span class="title">Label Name</span>
        <span class="location">London, UK</span>
      </div>
      <table id="track_table">
        <tr class="track_row_view">
          <td class="title"><span>Track One</span></td>
          <td class="time">5:00</td>
        </tr>
        <tr class="track_row_view">
          <td class="title"><a href="#">Track Two</a></td>
          <td class="time">4:00</td>
        </tr>
      </table>
      <div class="tralbum-credits">
        released April 13, 2026
      </div>
    `;

    const result = await bandcamp.parse();

    expect(result.title).toBe('Album Title');
    expect(result.artists[0].name).toBe('Artist Name');
    expect(result.label).toBe('Label Name');
    expect(result.released).toBe('2026-04-13');
    expect(result.tracks).toHaveLength(2);
    expect(result.tracks[0].title).toBe('Track One');
    expect(result.tracks[0].duration).toBe('5:00');
    expect(result.tracks[1].title).toBe('Track Two');
    expect(result.tracks[1].duration).toBe('4:00');
  });

  it.each([
    ['<div class="audio-quality">Download available in 24-bit/44.1kHz.</div>', true],
    ['<div class="audio-quality">24 bits/44.1kHz</div>', true],
    ['<div class="audio-quality">Download available in 16-bit/44.1kHz.</div>', false],
    ['', false],
  ])('takes the bit depth of the download, not of the description: %s', async (quality, expected) => {
    document.body.innerHTML = `
      <div id="name-section"><h2 class="trackTitle">Album Title</h2></div>
      ${quality}
      <div class="tralbum-about">Mastered from 24-bit files</div>
    `;

    expect((await bandcamp.parse()).is24Bit).toBe(expected);
  });

  it('falls back to the publisher when the label is missing', async () => {
    document.body.innerHTML = `
      <span itemprop="publisher">Publisher Name</span>
    `;

    const result = await bandcamp.parse();

    expect(result.label).toBe('Publisher Name');
  });

  it('leaves the label empty when the page names none, whatever the credits start with', async () => {
    document.body.innerHTML = `
      <div id="name-section"><h2 class="trackTitle">Album Title</h2></div>
      <div class="tralbum-credits">released April 13, 2026<br>
        ----------<br>
        Mastered by Someone
      </div>
    `;

    expect((await bandcamp.parse()).label).toBeNull();
  });

  it.each([
    ['the "released" line, not a later date', 'released August 5, 2024<br>Recorded in May 2023', '2024-08-05'],
    ['the whole credits without a "released" line', 'Recorded in May 2023', '2023-05-00'],
  ])('reads the release date from %s', async (_case, credits, expected) => {
    document.body.innerHTML = `<div class="tralbum-credits">${credits}</div>`;

    const result = await bandcamp.parse();

    expect(result.released).toBe(expected);
  });

  it('reads the release date from .tralbumData on a web.archive.org snapshot', async () => {
    stubWebarchiveUrl();
    document.body.innerHTML = `
      <div id="name-section">
        <h2 class="trackTitle" itemprop="name">Legacy Album</h2>
      </div>
      <div class="tralbumData">
        released April 13, 2026
      </div>
    `;

    const result = await bandcamp.parse();

    expect(result.released).toBe('2026-04-13');
  });

  it('reads the release date from .tralbum-credits on a newer web.archive.org snapshot', async () => {
    stubWebarchiveUrl();
    document.body.innerHTML = `
      <div id="name-section">
        <h2 class="trackTitle" itemprop="name">Album Title</h2>
      </div>
      <div class="tralbumData tralbum-about">Some description without a date.</div>
      <div class="tralbumData tralbum-credits">released April 14, 2023</div>
    `;

    const result = await bandcamp.parse();

    expect(result.released).toBe('2023-04-14');
  });

  it('reads the artist from #name-section on a newer web.archive.org snapshot', async () => {
    stubWebarchiveUrl();
    document.body.innerHTML = `
      <div id="name-section">
        <h2 class="trackTitle" itemprop="name">Album Title</h2>
        <h3>by <span><a href="#">Artist Name</a></span></h3>
      </div>
    `;

    const result = await bandcamp.parse();

    expect(result.artists[0].name).toBe('Artist Name');
  });

  it('reads the cover from #tralbumArt on a web.archive.org snapshot', async () => {
    stubWebarchiveUrl();
    document.body.innerHTML = `
      <div id="name-section">
        <h2 class="trackTitle" itemprop="name">Legacy Album</h2>
      </div>
      <div id="tralbumArt">
        <img src="https://example.com/cover.jpg" itemprop="image">
      </div>
    `;

    const result = await bandcamp.parse();

    expect(result.thumb).toBe('https://example.com/cover.jpg');
    expect(result.cover).toBe('https://example.com/cover.jpg');
  });

  it('reads the artist from schema.org MusicGroup meta on a web.archive.org snapshot', async () => {
    stubWebarchiveUrl();
    document.body.innerHTML = `
      <div id="name-section">
        <h2 class="trackTitle" itemprop="name">Legacy Album</h2>
      </div>
      <div itemscope itemtype="http://schema.org/MusicGroup">
        <meta itemprop="name" content="Legacy Artist">
      </div>
    `;

    const result = await bandcamp.parse();

    expect(result.artists[0].name).toBe('Legacy Artist');
  });

  describe('pre-2008 date filter', () => {
    function buildDateFixture(dateText: string): void {
      document.body.innerHTML = `
        <div id="name-section">
          <h2 class="trackTitle" itemprop="name">Album</h2>
        </div>
        <div class="tralbum-credits">released ${dateText}</div>
      `;
    }

    it('nulls release date earlier than 2008-09 (Bandcamp launch month)', async () => {
      buildDateFixture('December 31, 2007');

      const result = await bandcamp.parse();

      expect(result.released).toBeNull();
    });

    it('nulls release date in 2008 before September', async () => {
      buildDateFixture('August 31, 2008');

      const result = await bandcamp.parse();

      expect(result.released).toBeNull();
    });

    it('keeps release date from 2008-09 onward', async () => {
      buildDateFixture('September 01, 2008');

      const result = await bandcamp.parse();

      expect(result.released).toBe('2008-09-01');
    });
  });

  describe('catalog number extraction', () => {
    it('extracts only the catalog number token from a prose "about" blurb, not the rest of the sentence', async () => {
      document.body.innerHTML = `
        <div id="name-section">
          <h2 class="trackTitle" itemprop="name">Track Title</h2>
        </div>
        <div class="tralbum-about">Artist Name presents the "Track Title" EP (with the catalog number CAT001). It has four tracks.</div>
      `;

      const result = await bandcamp.parse();

      expect(result.number).toBe('CAT001');
    });

    it('extracts the catalog number from its own dedicated credits line', async () => {
      document.body.innerHTML = `
        <div id="name-section">
          <h2 class="trackTitle" itemprop="name">Album</h2>
        </div>
        <div class="tralbum-credits">Catalog Number: ABC-123</div>
      `;

      const result = await bandcamp.parse();

      expect(result.number).toBe('ABC-123');
    });

    it('extracts the catalog number from a "Cat. No." prefix, not the "No." token', async () => {
      document.body.innerHTML = `
        <div id="name-section">
          <h2 class="trackTitle" itemprop="name">Album</h2>
        </div>
        <div class="tralbum-credits">Cat. No. CAT001 – All right reserved</div>
      `;

      const result = await bandcamp.parse();

      expect(result.number).toBe('CAT001');
    });

    it.each([
      'Catalog No: CAT001',
      'Catalog No. CAT001',
      'Catalogue No. CAT001',
      'Cat. No: CAT001',
      'Cat No: CAT001',
      'Catalog No : CAT001',
      'Catalogue No - CAT001',
    ])('reads the catalog number after every spelling of its prefix: %s', async (line) => {
      document.body.innerHTML = `<div class="tralbum-credits">${line}</div>`;

      const result = await bandcamp.parse();

      expect(result.number).toBe('CAT001');
    });

    it('reads a catalog number without digits after a bare "No"', async () => {
      document.body.innerHTML = '<div class="tralbum-credits">Catalogue No ABC-DEF</div>';

      const result = await bandcamp.parse();

      expect(result.number).toBe('ABC-DEF');
    });

    it('takes no catalog number from prose where "no" is a word', async () => {
      document.body.innerHTML = '<div class="tralbum-credits">This part of the catalog no longer has a store.</div>';

      const result = await bandcamp.parse();

      expect(result.number).toBeNull();
    });
  });

  it('reads cover from `a.popupImage` on the live (non-archive) layout', async () => {
    document.body.innerHTML = `
      <div id="name-section">
        <h2 class="trackTitle" itemprop="name">Album</h2>
      </div>
      <a class="popupImage" href="https://example.com/cover-full.jpg">
        <img src="https://example.com/cover-thumb.jpg" />
      </a>
    `;

    const result = await bandcamp.parse();

    expect(result.thumb).toBe('https://example.com/cover-thumb.jpg');
    expect(result.cover).toBe('https://example.com/cover-full.jpg');
  });

  describe('single track parsing', () => {
    it('parses single track data using data-tralbum duration', async () => {
      document.body.innerHTML = `
        <div id="name-section">
          <h2 class="trackTitle">Track Title</h2>
          <h3 class="albumTitle">by <span><a href="#">Artist Name</a></span></h3>
        </div>
        <div id="band-name-location">
          <span class="title">Label Name</span>
        </div>
        <div class="tralbum-credits">
          released April 13, 2026
        </div>
        <script type="text/javascript" data-tralbum='{"trackinfo":[{"id":123,"duration":190.909}]}'></script>
      `;

      const result = await bandcamp.parse();

      expect(result.title).toBe('Track Title');
      expect(result.artists[0].name).toBe('Artist Name');
      expect(result.label).toBe('Label Name');
      expect(result.released).toBe('2026-04-13');
      expect(result.tracks).toHaveLength(1);
      expect(result.tracks[0].pos).toBe('1');
      expect(result.tracks[0].title).toBe('Track Title');
      expect(result.tracks[0].duration).toBe('3:11');
    });

    it('parses single track duration from schema.org JSON-LD', async () => {
      document.body.innerHTML = `
        <div id="name-section">
          <h2 class="trackTitle">Track Title</h2>
          <h3 class="albumTitle">by <span><a href="#">Artist Name</a></span></h3>
        </div>
        <script type="application/ld+json">
          {"@type":"MusicRecording","name":"Track Title","duration":"P00H03M10S"}
        </script>
      `;

      const result = await bandcamp.parse();

      expect(result.tracks).toHaveLength(1);
      expect(result.tracks[0].title).toBe('Track Title');
      expect(result.tracks[0].duration).toBe('3:10');
    });

    it('parses single track duration from audio player DOM element', async () => {
      document.body.innerHTML = `
        <div id="name-section">
          <h2 class="trackTitle">Track Title</h2>
          <h3 class="albumTitle">by <span><a href="#">Artist Name</a></span></h3>
        </div>
        <span class="time_total">4:15</span>
      `;

      const result = await bandcamp.parse();

      expect(result.tracks).toHaveLength(1);
      expect(result.tracks[0].duration).toBe('4:15');
    });

    it('parses artist correctly when track has fromAlbum link', async () => {
      document.body.innerHTML = `
        <div id="name-section">
          <h2 class="trackTitle">Track Title</h2>
          <h3 class="albumTitle">
            from <span><a href="/album/release"><span class="fromAlbum">Album Title</span></a></span> by
            <span><a href="#">Artist Name</a></span>
          </h3>
        </div>
      `;

      const result = await bandcamp.parse();

      expect(result.artists[0].name).toBe('Artist Name');
      expect(result.tracks[0].title).toBe('Track Title');
      expect(result.tracks[0].artists[0].name).toBe('Artist Name');
    });
  });
});
