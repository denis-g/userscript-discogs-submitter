// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { boomkat } from '..';

const RELEASE_PATH = '/artists/artist-name/releases/abcd1234/album-title';

/** Builds the JSON-LD the store puts into `<head>` for one release; without an image there is no download. */
function createStructuredData(path: string, downloadImage?: string): string {
  return `<script type="application/ld+json">${JSON.stringify({
    '@graph': [{
      '@type': 'ProductGroup',
      'url': `https://boomkat.com${path}`,
      'hasVariant': [
        { category: 'Physical music', image: 'https://images.boomkat.com/vinyl' },
        ...(downloadImage ? [{ category: 'Digital music download', image: downloadImage }] : []),
      ],
    }],
  })}</script>`;
}

/** Builds one row of a tracklist. */
function createTrack(position: number, title: string, artist = '', duration = ''): string {
  return `
    <li>
      <div class="truncate">
        <div class="truncate w-full">
          <span class="tabular-nums">${position}.</span>
          <a href="/tracks/${position}">${title}</a>
          ${artist && `- ${artist}`}
        </div>
        ${duration && `<div class="tabular-nums">${duration}</div>`}
      </div>
    </li>`;
}

/** Builds one block of the "Buying Options" list. */
function createVariant(name: string, details: string): string {
  return `<div data-role="product-variant"><h4><span>${name}</span><small>Available Now</small></h4><p>${details}</p><p>£5.99</p></div>`;
}

/** Builds the release page around its tracklists and buying options. */
function createPage(content: string, { artist = 'Artist Name', title = 'Album Title', label = '<span><span>Label:</span><a>Label Name</a></span>' } = {}): string {
  return `
    <h1>Queued Tracks</h1>
    <div data-role="release-header-grid">
      <h1><a data-role="artist">${artist}</a></h1>
      <h2 data-role="title">${title}</h2>
      <nav data-role="release-details">
        ${label}
        <span><span>Genres:</span><a>Electronic</a></span>
        <span>CAT001</span>
        <span>Release Date: 27th July 2017</span>
      </nav>
    </div>
    <div id="release_gallery_image_0"><img src="https://images.boomkat.com/gallery"></div>
    ${content}`;
}

const DOWNLOAD_VARIANTS = [
  createVariant('MP3/AAC', 'CAT001D |\n\n Release date: 28th July 2017'),
  createVariant('Lossless', 'CAT001D |\n\n Release date: 28th July 2017'),
].join('');

describe('boomkat provider', () => {
  beforeEach(() => {
    (globalThis as any).unsafeWindow = { location: new URL(RELEASE_PATH, 'https://boomkat.com') };
  });

  afterEach(() => {
    delete (globalThis as any).unsafeWindow;
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  it.each([
    [`https://boomkat.com${RELEASE_PATH}`, true],
    [`https://web.archive.org/web/20260101000000/https://boomkat.com${RELEASE_PATH}`, true],
    [`https://web.archive.org/web/20260101000000/boomkat.com${RELEASE_PATH}`, true],
    // The archive has no tracks of these pages
    ['https://web.archive.org/web/20200101000000/https://boomkat.com/products/album-title', false],
    ['https://boomkat.com/artists/artist-name/releases/abcd1234', false],
    ['https://boomkat.com/artists/artist-name', false],
    ['https://boomkat.com/new-releases', false],
    ['https://boomkat.com/', false],
    ['https://google.com', false],
  ])('is offered only on release pages: %s', (url, expected) => {
    expect(boomkat.test(url)).toBe(expected);
  });

  it('takes the download, not the vinyl sold on the same page', async () => {
    document.head.innerHTML = createStructuredData(RELEASE_PATH, 'https://images.boomkat.com/download');
    document.body.innerHTML = createPage(`
      ${createVariant('12"', 'CAT001 |\n\n Release date: 27th July 2017')}
      ${DOWNLOAD_VARIANTS}
      <select data-select-switcher-target="select">
        <option value="2"> 12" </option>
        <option value="1"> Download </option>
      </select>
      <div class="tracklisting-container" data-switcher-id="2"><ul>${createTrack(1, 'Vinyl Title')}</ul></div>
      <div class="tracklisting-container hidden" data-switcher-id="1"><ul>
        ${createTrack(1, 'Track One', '', '04:35')}
        ${createTrack(2, 'Track Two (Bonus Track)', '', '01:04:30')}
      </ul></div>`);

    const artists = [{ name: 'Artist Name', join: ',' }];

    expect(await boomkat.parse()).toEqual({
      thumb: 'https://images.boomkat.com/download',
      cover: 'https://images.boomkat.com/download',
      extraartists: [],
      artists,
      title: 'Album Title',
      rawTitle: 'Album Title',
      label: 'Label Name',
      number: 'CAT001D',
      released: '2017-07-28',
      is24Bit: false,
      tracks: [
        { pos: '1', extraartists: [], artists, title: 'Track One', duration: '4:35', isBonus: false },
        { pos: '2', extraartists: [], artists, title: 'Track Two', duration: '1:04:30', isBonus: true },
      ],
    });
  });

  it.each([
    ['24-bit 96.0kHz FLAC / AIFF / ALAC / WAV', true],
    ['16-bit 44.1kHz FLAC / AIFF / ALAC / WAV', false],
  ])('takes the bit depth of the lossless download, not of another format: %s', async (quality, expected) => {
    document.body.innerHTML = createPage(`
      ${createVariant('LP', 'CAT001 | Release date: 27th July 2017</p><p>Cut from the 24-bit master')}
      ${createVariant('MP3/AAC', 'CAT001D | Release date: 28th July 2017')}
      ${createVariant('Lossless', `CAT001D | Release date: 28th July 2017</p>\n<p>${quality}`)}
      <div class="tracklisting-container"><ul>${createTrack(1, 'Track Title')}</ul></div>`);

    expect((await boomkat.parse()).is24Bit).toBe(expected);
  });

  it('takes the track artist shown after the title and credits the remixer', async () => {
    document.body.innerHTML = createPage(`
      ${DOWNLOAD_VARIANTS}
      <div class="tracklisting-container" data-switcher-id="1"><ul>
        ${createTrack(1, 'Track - Title', 'Artist One &amp; Artist Two', '03:37')}
        ${createTrack(2, 'Track Title (Someone Remix)', 'Artist-Three', '02:43')}
      </ul></div>`, { artist: 'Various Artists' });

    const result = await boomkat.parse();

    expect(result.artists).toMatchObject([{ name: 'Various' }]);
    expect(result.tracks[0].title).toBe('Track - Title');
    expect(result.tracks[0].artists).toMatchObject([{ name: 'Artist One' }, { name: 'Artist Two' }]);
    expect(result.tracks[1].artists).toMatchObject([{ name: 'Artist-Three' }]);
    expect(result.tracks[1].extraartists).toMatchObject([{ name: 'Someone', role: 'Remix' }]);
  });

  it('ignores the JSON-LD left in the page by the release opened before', async () => {
    document.head.innerHTML = createStructuredData('/artists/other/releases/1/other', 'https://images.boomkat.com/other')
      + createStructuredData(RELEASE_PATH, 'https://images.boomkat.com/download');
    document.body.innerHTML = createPage(`${DOWNLOAD_VARIANTS}<div class="tracklisting-container"><ul>${createTrack(1, 'Track Title')}</ul></div>`);

    expect((await boomkat.parse()).cover).toBe('https://images.boomkat.com/download');
  });

  it('finds the cover of an archived release, whose address has the one of the store at its end', async () => {
    (globalThis as any).unsafeWindow = { location: new URL(`https://web.archive.org/web/20260101000000/https://boomkat.com${RELEASE_PATH}`) };
    document.head.innerHTML = createStructuredData(RELEASE_PATH, 'https://images.boomkat.com/download');
    document.body.innerHTML = createPage(`${DOWNLOAD_VARIANTS}<div class="tracklisting-container"><ul>${createTrack(1, 'Track Title')}</ul></div>`);

    expect((await boomkat.parse()).cover).toBe('https://images.boomkat.com/download');
  });

  it('falls back to the gallery when the JSON-LD is broken', async () => {
    document.head.innerHTML = '<script type="application/ld+json">{broken</script>';
    document.body.innerHTML = createPage(`${DOWNLOAD_VARIANTS}<div class="tracklisting-container"><ul>${createTrack(1, 'Track Title')}</ul></div>`);

    expect((await boomkat.parse()).cover).toBe('https://images.boomkat.com/gallery');
  });

  it('does not take a genre for the label and a date for the catalog number', async () => {
    document.body.innerHTML = createPage(`
      ${createVariant('Lossless', 'Release date: 28th July 2017')}
      <div class="tracklisting-container"><ul>${createTrack(1, 'Track Title')}</ul></div>`, { label: '' });

    const result = await boomkat.parse();

    expect(result.label).toBeNull();
    expect(result.number).toBeNull();
    expect(result.released).toBe('2017-07-28');
  });

  it('takes the date of the header when the download has none', async () => {
    document.body.innerHTML = createPage(`
      ${createVariant('Lossless', 'CAT001D |')}
      <div class="tracklisting-container"><ul>${createTrack(1, 'Track Title')}</ul></div>`);

    expect(await boomkat.parse()).toMatchObject({ number: 'CAT001D', released: '2017-07-27' });
  });

  it('takes the first format with its own tracklist when there is no download', async () => {
    document.head.innerHTML = createStructuredData(RELEASE_PATH);
    document.body.innerHTML = createPage(`
      ${createVariant('LP (Black Vinyl)', 'CAT001 | Release date: 27th July 2017')}
      ${createVariant('CD', 'CAT001CD | Release date: 28th July 2017')}
      <select data-select-switcher-target="select">
        <option value="2">CD</option>
        <option value="1">LP (Black Vinyl)</option>
      </select>
      <div class="tracklisting-container" data-switcher-id="2"><ul>${createTrack(1, 'CD Title')}</ul></div>
      <div class="tracklisting-container hidden" data-switcher-id="1"><ul>${createTrack(1, 'Artist Two - Track Title')}</ul></div>`);

    const result = await boomkat.parse();

    expect(result).toMatchObject({ cover: 'https://images.boomkat.com/vinyl', number: 'CAT001', released: '2017-07-27' });
    expect(result.tracks).toEqual([
      { pos: '1', extraartists: [], artists: [{ name: 'Artist Name', join: ',' }], title: 'Artist Two - Track Title', duration: '', isBonus: false },
    ]);
  });

  it('takes the tracks of a release that is no longer on sale, not other texts of the page', async () => {
    document.body.innerHTML = `<p>CAT999 | Release date: 1st July 2017</p><a>Menu</a>${createPage(`
      <div class="tracklisting-container"><ul><li><a>Track Title</a></li></ul></div>`)}`;

    const result = await boomkat.parse();

    expect(result.number).toBeNull();
    expect(result.released).toBeNull();
    expect(result.tracks).toMatchObject([{ title: 'Track Title', artists: [{ name: 'Artist Name' }] }]);
  });

  it('credits the remixer named in the release title only on the track', async () => {
    document.body.innerHTML = createPage(`
      ${DOWNLOAD_VARIANTS}
      <div class="tracklisting-container"><ul>${createTrack(1, 'Track Title (Someone Remix)')}</ul></div>`, { title: 'Track Title (Someone Remix)' });

    const result = await boomkat.parse();

    expect(result.extraartists).toEqual([]);
    expect(result.tracks[0].extraartists).toEqual([{ name: 'Someone', role: 'Remix' }]);
  });

  it('takes the whole text of a pre-order row, which has no link, for the title', async () => {
    document.body.innerHTML = createPage(`
      ${DOWNLOAD_VARIANTS}
      <div class="tracklisting-container"><ul>
        <li><div><div><span class="tabular-nums">1.</span> Track Title - Artist Two </div></div></li>
      </ul></div>`);

    const [track] = (await boomkat.parse()).tracks;

    expect(track.title).toBe('Track Title - Artist Two');
    expect(track.artists).toEqual([{ name: 'Artist Name', join: ',' }]);
  });
});
