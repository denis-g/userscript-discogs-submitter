// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { bleep } from '..';

describe('bleep provider', () => {
  it.each([
    ['https://bleep.com/release/123-artist-title', true],
    ['https://web.archive.org/web/20200101000000/https://bleep.com/release/123-artist-title', true],
    ['https://web.archive.org/web/20200101000000/bleep.com/release/123-artist-title', true],
    ['https://web.archive.org/web/20200101000000/bleep.com/stream/new-arrivals', false],
    ['https://bleep.com/stream/new-arrivals', false],
    ['https://bleep.com/', false],
    ['https://google.com', false],
  ])('is offered only on release pages: %s', (url, expected) => {
    expect(bleep.test(url)).toBe(expected);
  });

  it('is not offered on the calendar of the archive, which has the address of a release', () => {
    document.body.innerHTML = '<div class="calendar-grid"></div>';
    expect(bleep.hasRelease?.()).toBe(false);

    document.body.innerHTML = '<div class="product-page"><div class="product-details"></div></div>';
    expect(bleep.hasRelease?.()).toBe(true);
  });

  it.each([
    ['https://images.example.com/r/g/1.jpg', 'https://images.example.com/r/s/1.jpg', 'https://images.example.com/r/b/1.jpg'],
    // The archive may not hold the other sizes
    ['https://web.archive.org/web/2020im_/https://images.example.com/r/g/1.jpg', 'https://web.archive.org/web/2020im_/https://images.example.com/r/g/1.jpg', 'https://web.archive.org/web/2020im_/https://images.example.com/r/g/1.jpg'],
  ])('takes the largest cover instead of the medium one of the page: %s', async (image, thumb, cover) => {
    document.body.innerHTML = `<div class="product-page"><div class="main-product-image"><img src="${image}"></div></div>`;

    const result = await bleep.parse();

    expect(result.thumb).toBe(thumb);
    expect(result.cover).toBe(cover);
  });

  it('credits the guest named in the release title, but not the remixer', async () => {
    document.body.innerHTML = '<div class="product-page"><div class="product-details"><h1 class="release-title">Album (feat. Artist Two) (Someone Remix)</h1></div></div>';

    const result = await bleep.parse();

    expect(result.extraartists).toEqual([{ name: 'Artist Two', role: 'Featuring' }]);
  });

  it.each([
    ['24-bit Lossless', true],
    ['320 kbps, LAME-encoded', false],
  ])('finds a 24-bit download among the formats: %s', async (description, expected) => {
    document.body.innerHTML = `
      <div class="product-page"><div class="product-details"></div></div>
      <p class="digital-description">16-bit Lossless</p>
      <p class="digital-description">${description}</p>
    `;

    expect((await bleep.parse()).is24Bit).toBe(expected);
  });

  it.each([
    ['5012345678901', null],
    ['12345DS', '12345DS'],
  ])('does not take a barcode for the catalog number: %s', async (number, expected) => {
    document.body.innerHTML = `<div class="product-page"><div class="product-details"><div class="catalogue-number">${number}</div></div></div>`;

    expect((await bleep.parse()).number).toBe(expected);
  });

  it('parses release data from the DOM', async () => {
    document.body.innerHTML = `
      <div class="product-page">
        <div class="main-product-image">
          <img src="https://bleep.com/cover.jpg" />
        </div>
        <div class="product-details">
          <dd class="artist">
            <ul class="main-artists">
              <li><a href="/artist/1">Main Artist 1</a></li>
              <li><a href="/artist/2">Main Artist 2</a></li>
            </ul>
            <ul class="featured-artists">
              <li><a href="/artist/3">Featured Artist 1</a></li>
            </ul>
          </dd>
          <h1 class="release-title">Album Title</h1>
          <div class="label">Label</div>
          <div class="catalogue-number">12345</div>
          <div class="product-release-date">April 16, 2026</div>
        </div>
        <ul class="track-list">
          <li>
            <span class="track-artist">
              <span class="track-main-artists"><a href="/artist/4">Track Main Artist</a></span>
              <span class="track-featured-artists"><a href="/artist/5">Track Featured Artist</a></span>
            </span>
            <span class="track-name"><span itemprop="name">Track Title</span></span>
            <span class="track-duration">4:26</span>
          </li>
        </ul>
      </div>
    `;

    const result = await bleep.parse();

    expect(result.cover).toBe('https://bleep.com/cover.jpg');
    expect(result.artists).toEqual([
      { name: 'Main Artist 1', join: ',' },
      { name: 'Main Artist 2', join: ',' },
    ]);
    expect(result.extraartists).toContainEqual({ name: 'Featured Artist 1', role: 'Featuring', join: ',' });
    expect(result.title).toBe('Album Title');
    expect(result.label).toBe('Label');
    expect(result.number).toBe('12345');
    expect(result.released).toBe('2026-04-16');
    expect(result.tracks).toHaveLength(1);
    expect(result.tracks[0].title).toBe('Track Title');
    expect(result.tracks[0].duration).toBe('4:26');
    expect(result.tracks[0].artists).toEqual([
      { name: 'Track Main Artist', join: ',' },
    ]);
    expect(result.tracks[0].extraartists).toContainEqual({
      name: 'Track Featured Artist',
      role: 'Featuring',
      join: ',',
    });
  });

  it('keeps the uncleaned title for the format and marks a bonus track', async () => {
    document.body.innerHTML = `
      <div class="product-page"><div class="product-details"><h1 class="release-title">Album Title (Remastered)</h1></div></div>
      <ul class="track-list"><li><span class="track-name"><span itemprop="name">Track One (Bonus Track)</span></span></li></ul>`;

    expect(await bleep.parse()).toMatchObject({ title: 'Album Title', rawTitle: 'Album Title (Remastered)', tracks: [{ title: 'Track One', isBonus: true }] });
  });

  it('reads the table layout of 2013 from the archive', async () => {
    document.body.innerHTML = `
      <div id="itemDetail">
        <div class="action"><img src="//images.example.com/r/g/1.jpg"></div>
        <div class="sectionRight"><ul>
          <li><h2 class="hcb"><a href="/artist/1">Artist Name</a></h2></li>
          <li>Album Title (Remastered)</li>
          <li><a href="/label/1">Label Name</a></li>
          <li class="catNum"> CAT001 / September 2003 </li>
        </ul></div>
      </div>
      <div id="trackList"><table><tbody>
        <tr><td class="trackNum">1</td><td class="trackTitle">Track One (Bonus Track)</td><td class="trackArtist"><a href="/artist/2">Artist Two </a></td><td class="trackTime">6:02</td></tr>
      </tbody></table></div>
    `;

    expect(bleep.hasRelease?.()).toBe(true);
    expect(await bleep.parse()).toMatchObject({
      cover: 'https://images.example.com/r/b/1.jpg',
      artists: [{ name: 'Artist Name' }],
      title: 'Album Title',
      rawTitle: 'Album Title (Remastered)',
      label: 'Label Name',
      number: 'CAT001',
      released: '2003-09-00',
      tracks: [{ title: 'Track One', isBonus: true, artists: [{ name: 'Artist Two' }], duration: '6:02' }],
    });
  });

  it('reads the title of a track without a download, which has no microdata', async () => {
    document.body.innerHTML = `
      <div class="product-page"><div class="product-details"></div></div>
      <ul class="track-list"><li>
        <span class="track-name"><span class="track-number">1</span><a href="#"><span itemprop="">Track Title</span></a></span>
      </li></ul>
    `;

    expect((await bleep.parse()).tracks[0].title).toBe('Track Title');
  });

  it('parses the markup of a release by a single artist', async () => {
    document.body.innerHTML = `
      <div class="product-page">
        <div class="main-product-image">
          <img src="https://bleep.com/cover2.jpg" />
        </div>
        <div class="product-details">
          <dd class="artist">
            <a href="/artist/4">
              <span itemprop="name">Artist 4</span>
            </a>
          </dd>
          <h1 class="release-title">Single Artist Album</h1>
          <div class="label">Label 2</div>
          <div class="catalogue-number">67890</div>
          <div class="product-release-date">January 1, 2025</div>
        </div>
        <ul class="track-list">
          <li>
            <span class="track-name"><span itemprop="name">Track One</span></span>
            <span class="track-duration">3:00</span>
          </li>
        </ul>
      </div>
    `;

    const result = await bleep.parse();

    expect(result.artists).toEqual([{ name: 'Artist 4', join: ',' }]);
    expect(result.extraartists).toHaveLength(0);
    expect(result.title).toBe('Single Artist Album');
    expect(result.tracks[0].artists).toEqual([{ name: 'Artist 4', join: ',' }]);
  });
});
