// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { bleep } from '..';

describe('bleep provider', () => {
  it.each([
    ['https://bleep.com/release/123-artist-title', true],
    ['https://web.archive.org/web/20200101000000/https://bleep.com/release/123-artist-title', true],
    ['https://bleep.com/stream/new-arrivals', false],
    ['https://bleep.com/', false],
    ['https://google.com', false],
  ])('is offered only on release pages: %s', (url, expected) => {
    expect(bleep.test(url)).toBe(expected);
  });

  it.each([
    ['https://d1rgjmn2wmqeif.cloudfront.net/r/g/606319.jpg', 'https://d1rgjmn2wmqeif.cloudfront.net/r/s/606319.jpg', 'https://d1rgjmn2wmqeif.cloudfront.net/r/b/606319.jpg'],
    // The archive may not hold the other sizes
    ['https://web.archive.org/web/2020im_/https://d1rgjmn2wmqeif.cloudfront.net/r/g/1.jpg', 'https://web.archive.org/web/2020im_/https://d1rgjmn2wmqeif.cloudfront.net/r/g/1.jpg', 'https://web.archive.org/web/2020im_/https://d1rgjmn2wmqeif.cloudfront.net/r/g/1.jpg'],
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

  it('should parse release data correctly', async () => {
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
  it('should parse release data correctly (alternative single-artist markup)', async () => {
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
