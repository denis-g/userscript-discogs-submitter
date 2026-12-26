// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { junodownload } from '..';

const ARCHIVE = 'https://web.archive.org/web/2023';

/** A track row of the layouts since 2020; compilations name the artist in `meta` and in the title. */
function createRow(title: string, artist = ''): string {
  return `
    <div class="row product-tracklist-track" itemprop="track">
      <div class="col track-title">${artist && `<meta itemprop="byArtist" content="${artist}">`}1.&nbsp;<a itemprop="url"><span id="title-1--01" itemprop="name">${title}</span></a></div>
      <div class="col-1">05:43<meta itemprop="duration" content="P0H5M43S"/></div>
      <div class="col-1">125</div>
    </div>`;
}

function renderRelease(artist: string, rows: string): void {
  document.body.innerHTML = `
    <div id="product-page-digi" itemscope itemtype="http://schema.org/MusicAlbum">
      <img class="product-image-for-modal" itemprop="image" src="${ARCHIVE}im_/https://imagescdn.junodownload.com/300/CS1-02A-MED.jpg" data-src-full="${ARCHIVE}/https://imagescdn.junodownload.com/full/CS1-02A-BIG.jpg"/>
      <h2 class="product-artist" itemprop="byArtist">${artist}</h2>
      <h2 class="product-title"><a>Album Title (Remastered)</a></h2>
      <h3 class="product-label"><a>Label Name</a></h3>
      <div class="mb-3"><strong>Cat:</strong>&nbsp;CAT 001<br><strong>Released:</strong>&nbsp;<span itemprop="datePublished">21 October, 2025</span><br></div>
      ${rows}
    </div>`;
}

describe('juno download provider', () => {
  it.each([
    ['https://web.archive.org/web/20200101000000/http://www.junodownload.com:80/products/album-title/1234567-02/', true],
    ['https://web.archive.org/web/20200101000000/www.junodownload.com/products/album-title/1234567-02/', true],
    ['https://web.archive.org/web/20200101000000/junodownload.com/products/album-title/1234567-02/', true],
    ['https://web.archive.org/web/20200101000000/https://www.junodownload.com/artists/Artist+Name/', false],
    // The store is closed
    ['https://www.junodownload.com/products/artist-name-album-title/1234567-02/', false],
  ])('is offered only on archived release pages: %s', (url, expected) => {
    expect(junodownload.test(url)).toBe(expected);
  });

  it('is not offered on the calendar of the archive, which has the address of a release', () => {
    document.body.innerHTML = '<div class="calendar-grid"></div>';
    expect(junodownload.hasRelease?.()).toBe(false);

    renderRelease('Artist Name', createRow('Track Title'));
    expect(junodownload.hasRelease?.()).toBe(true);
  });

  it('reads the release from the page, as the archive has no API', async () => {
    renderRelease('<a>Artist One</a> feat <a>Artist Two</a>', createRow('Track - One (Someone remix) (Bonus Track)'));

    const result = await junodownload.parse();

    expect(result).toMatchObject({
      thumb: `${ARCHIVE}im_/https://imagescdn.junodownload.com/300/CS1-02A-MED.jpg`,
      cover: `${ARCHIVE}/https://imagescdn.junodownload.com/full/CS1-02A-BIG.jpg`,
      title: 'Album Title',
      rawTitle: 'Album Title (Remastered)',
      label: 'Label Name',
      number: 'CAT 001',
      released: '2025-10-21',
      artists: [{ name: 'Artist One' }],
      extraartists: [{ name: 'Artist Two', role: 'Featuring' }],
      tracks: [{
        pos: '1',
        title: 'Track - One (Someone Remix)',
        artists: [{ name: 'Artist One' }],
        extraartists: [{ name: 'Someone', role: 'Remix' }],
        duration: '5:43',
        bpm: 125,
        isBonus: true,
      }],
    });
  });

  it.each([
    ['with the artist in the markup', createRow('Artist-A - Track - One', 'Artist-A')],
    ['with the artist only in the title', createRow('Artist-A - Track - One')],
  ])('separates the artist of a compilation track %s', async (_case, row) => {
    renderRelease('VARIOUS', row);

    const result = await junodownload.parse();

    expect(result.artists).toMatchObject([{ name: 'Various' }]);
    expect(result.tracks).toMatchObject([{ title: 'Track - One', artists: [{ name: 'Artist-A' }] }]);
  });

  it('leaves the "EXCLUSIVE" badge out of the release title', async () => {
    renderRelease('Artist One', createRow('Track One'));
    document.querySelector('.product-title')!.insertAdjacentHTML('beforeend', '<span class="tag-primary ml-3">EXCLUSIVE</span>');

    expect((await junodownload.parse()).title).toBe('Album Title');
  });

  it.each([
    ['named in every title', 'Artist One - Track One', 'Artist One feat Artist Two - Track Two', [['Artist One', 'Track One'], ['Artist One', 'Track Two']]],
    ['not named', 'Track One', 'Track Two - Part', [['Artist One', 'Track One'], ['Artist One', 'Track Two - Part']]],
  ])('reads the layout used up to September 2013, the artist is %s', async (_case, first, second, tracks) => {
    const createOldRow = (title: string): string => `
      <div class="product_tracklist_records">
        <div class="product_tracklist_heading_records_title"> ${title} </div>
        <div class="product_tracklist_heading_records_length"> 02:51 </div>
        <div class="product_tracklist_heading_records_mp3_192">$1.28</div>
      </div>`;

    document.body.innerHTML = `
      <div id="product_image_front"><a href="full.jpg"><img src="${ARCHIVE}im_/http://cdn.images.juno.co.uk/150/CS1-02A.jpg"></a></div>
      <div id="product_heading_artist"><a>ARTIST ONE</a>/<a>ARTIST TWO</a></div>
      <div id="product_heading_title"><a>Album Title</a></div>
      <div id="product_heading_label"><a>Label Name</a></div>
      <div id="product_info_cat_no"> CAT 001 </div>
      <div id="product_info_released_on"> 14 June, 2010 </div>
      ${createOldRow(first)}${createOldRow(second)}`;

    expect(junodownload.hasRelease?.()).toBe(true);

    const result = await junodownload.parse();

    expect(result).toMatchObject({
      cover: `${ARCHIVE}im_/http://cdn.images.juno.co.uk/150/CS1-02A.jpg`,
      title: 'Album Title',
      label: 'Label Name',
      number: 'CAT 001',
      released: '2010-06-14',
      artists: [{ name: 'Artist One' }, { name: 'Artist Two' }],
    });
    expect(result.tracks.map(({ artists, title }) => [artists[0].name, title])).toEqual(tracks);
    expect(result.tracks[0].duration).toBe('2:51');
    expect(result.tracks[0].bpm).toBeUndefined();
  });

  it('reads the table layout used before 2020', async () => {
    document.body.innerHTML = `
      <table><tr><td itemscope itemtype="http://schema.org/MusicAlbum">
        <img itemprop="image" src="${ARCHIVE}im_/http://images.junostatic.com/150/CS1-02A.jpg">
        <div id="product_heading_artist" itemprop="byArtist"> Artist One </div>
        <div id="product_heading_title"> <a itemprop="name">Album Title</a> </div>
        <div id="product_heading_label"> <a itemprop="author">Label Name</a> </div>
        <div id="product_info_cat_no">CAT 001</div>
        <div itemprop="datePublished"> 10 March, 2014</div>
        <table><tbody itemprop="tracks"><tr>
          <td class="col-title"> 1.&nbsp; <a itemprop="url"> <span id="title-1--01" itemprop="name"> Track One </span> </a> </td>
          <td class="col-length"> 07:32 <meta itemprop="duration" content="P0H7M32S"/> </td>
          <td class="col-bpm"> 121 </td>
        </tr></tbody></table>
      </td></tr></table>`;

    const result = await junodownload.parse();
    const image = `${ARCHIVE}im_/http://images.junostatic.com/150/CS1-02A.jpg`;

    expect(result).toMatchObject({
      thumb: image,
      cover: image,
      title: 'Album Title',
      label: 'Label Name',
      number: 'CAT 001',
      released: '2014-03-10',
      artists: [{ name: 'Artist One' }],
      tracks: [{ title: 'Track One', artists: [{ name: 'Artist One' }], duration: '7:32', bpm: 121 }],
    });
  });
});
