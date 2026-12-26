// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { amazonmusic } from '..';

/** A track row of the current layout; the artist link is there only when the artist differs from the album's. */
function createTrackRow(position: number, title: string, duration: string, artist = ''): string {
  return `
    <button aria-label="${title}" role="button" data-testid="ListItem,album-descriptive-row-item">
      <div aria-label="Track ${position}">${position}</div>
      <div><div aria-label="${title}">${title}</div></div>
      ${artist && `<a href="/artists/B000000000/artist-name" aria-label="${artist}" role="link"><span>${artist}</span></a>`}
      <div aria-label="${duration}">${duration}</div>
    </button>
  `;
}

describe('amazonmusic provider', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ['https://web.archive.org/web/20190101000000/https://music.amazon.com/albums/B000000001', true],
    ['https://web.archive.org/web/20190101000000/music.amazon.co.uk/albums/B000000001', true],
    ['https://web.archive.org/web/20190101000000/https://music.amazon.com/artists/B000000003', false],
    ['https://music.amazon.com/albums/B000000001', true],
    ['https://music.amazon.co.uk/albums/B000000001?trackAsin=B000000002', true],
    ['https://www.amazon.com/music/player/albums/B000000001', true],
    ['https://www.amazon.com/music/player/artists/B000000003/artist-name', false],
    ['https://www.amazon.com/dp/B000000001', false],
    ['https://music.amazon.com/artists/B000000003/artist-name', false],
    ['https://music.amazon.com/', false],
  ])('is offered only on album pages: %s', (url, expected) => {
    expect(amazonmusic.test(url)).toBe(expected);
  });

  it('parses an album in the current layout', async () => {
    document.body.innerHTML = `
      <div data-testid="Tile,VerticalItem_Tile">
        <div data-testid="Tile_ImageBackground"><img src="https://m.media-amazon.com/images/I/81AbC+dEfL._UR256,256_.jpg"></div>
      </div>
      <div data-testid="PageHeaderMetadata">
        <h3 data-testid="PageHeaderMetadata_Headline">Album Title (Remastered)</h3>
        <div data-testid="PageHeaderMetadata_Primary"><a href="/artists/B000000003/various-artists"><span>VARIOUS ARTISTS</span></a></div>
        <span data-testid="PageHeaderMetadata_TertiaryBox_TrackCount">2 SONGS</span>
        <span data-testid="PageHeaderMetadata_TertiaryBox_ReleaseDate">27 OCT 2023</span>
      </div>
      ${createTrackRow(1, 'Track Title 1 (Bonus Track)', '03:26', 'Artist Name &amp; Artist Name 2')}
      ${createTrackRow(2, '12:34', '01:02:03')}
      <div><div>℗ 2023 © 2023 Label Name</div><div id="details"></div></div>
    `;

    const result = await amazonmusic.parse();

    expect(result).toMatchObject({
      title: 'Album Title',
      rawTitle: 'Album Title (Remastered)',
      label: 'Label Name',
      released: '2023-10-27',
      cover: 'https://m.media-amazon.com/images/I/81AbC+dEfL.jpg',
      thumb: 'https://m.media-amazon.com/images/I/81AbC+dEfL._UR256,256_.jpg',
    });
    expect(result.artists.map(artist => artist.name)).toEqual(['Various']);
    expect(result.tracks.map(track => track.isBonus)).toEqual([true, false]);
    expect(result.tracks.map(track => [track.pos, track.title, track.duration, track.artists.map(artist => artist.name)])).toEqual([
      ['1', 'Track Title 1', '3:26', ['Artist Name', 'Artist Name 2']],
      ['2', '12:34', '1:02:03', ['Various']],
    ]);
  });

  it('credits the remixers the store lists among the artists', async () => {
    document.body.innerHTML = `
      <h3 data-testid="PageHeaderMetadata_Headline">Album Title (Artist Two's Rework)</h3>
      <div data-testid="PageHeaderMetadata_Primary">Artist One &amp; Artist Two</div>
      ${createTrackRow(1, 'Track (Artist Two Rework Instrumental)', '3:26')}
      ${createTrackRow(2, 'Track (A&amp;B Club Night Remix)', '3:26', 'Artist One, Artist Three &amp; A&amp;B')}
    `;

    const { artists, tracks } = await amazonmusic.parse();

    expect(artists).toEqual([{ name: 'Artist One', join: ',' }]);
    expect(tracks.map(track => [track.artists.map(({ name }) => name), track.extraartists])).toEqual([
      [['Artist One'], [{ name: 'Artist Two', role: 'Remix' }]],
      [['Artist One', 'Artist Three'], [{ name: 'A&b', role: 'Remix' }]],
    ]);
  });

  it.each([
    ['nothing is rendered yet', ''],
    ['the previous layout is a placeholder', '<div id="main_content"><music-detail-header></music-detail-header></div>'],
    ['the tracks are missing', '<h3 data-testid="PageHeaderMetadata_Headline">Album Title</h3>'],
  ])('fails instead of returning an empty release when %s', async (_case, html) => {
    document.body.innerHTML = html;

    await expect(amazonmusic.parse()).rejects.toThrow();
  });

  it.each([
    ['℗ 2023 © 2023 4Label Ltd', '4Label Ltd'],
    ['℗© 2024: 3 Label Productions', '3 Label Productions'],
    ['℗ 2023 © 2023 1234', '1234'],
    ['(C) 2004 Label Name, Inc.', 'Label Name, Inc.'],
    ['(P) 2004 Label Name (C) 2005 Other Records', 'Label Name'],
    ['℗© 100% Label under exclusive license from Other Records', '100% Label'],
    ['℗ 2026 Label LLC. © 2026 Label LLC., under exclusive license to Other Records, a division of Group, Inc.', 'Label LLC.'],
  ])('takes the label name alone out of the copyright line: %s', async (copyright, label) => {
    document.body.innerHTML = `
      <h3 data-testid="PageHeaderMetadata_Headline">Album Title</h3>
      ${createTrackRow(1, 'Track Title', '3:26')}
      <div>${copyright}</div>
    `;

    expect((await amazonmusic.parse()).label).toBe(label);
  });

  it('parses an album in the previous layout', async () => {
    document.body.innerHTML = `
      <div id="main_content">
        <music-detail-header
          image-src="cover.jpg"
          headline="Album Title (Remastered)"
          primary-text="Artist Name"
          tertiary-text="2 SONGS  •  8 MINUTES  •  APR 19 2024">
        </music-detail-header>

        <div class="music-tertiary-text">℗© 2024: Label Name</div>

        <music-container>
          <music-text-row>
            <div class="col1">
              <music-link>Track Title 1 (Bonus Track)</music-link>
            </div>
            <div class="col3">
              <music-link title="Artist Name feat. Artist Name 2">Artist Name feat. Artist Name 2</music-link>
            </div>
            <div class="col4">
              <music-link title="3:48">3:48</music-link>
            </div>
          </music-text-row>
          <music-text-row>
            <div class="col1">
              <!-- The mark of an explicit track stands next to the title -->
              <music-link><a href="/tracks/B000000002">Track Title 2</a><div class="tags"><music-tag>E</music-tag></div></music-link>
            </div>
            <!-- Test missing artist column fallback -->
            <div class="col4">
              <music-link title="4:53">4:53</music-link>
            </div>
          </music-text-row>
        </music-container>
      </div>
    `;

    const result = await amazonmusic.parse();

    expect(result.title).toBe('Album Title');
    expect(result.rawTitle).toBe('Album Title (Remastered)');
    expect(result.tracks.map(track => track.isBonus)).toEqual([true, false]);
    expect(result.artists[0].name).toBe('Artist Name');
    expect(result.label).toBe('Label Name');
    expect(result.released).toBe('2024-04-19');
    expect(result.cover).toBe('cover.jpg');

    expect(result.tracks).toHaveLength(2);

    expect(result.tracks[0].pos).toBe('1');
    expect(result.tracks[0].title).toBe('Track Title 1');
    expect(result.tracks[0].artists[0].name).toBe('Artist Name');
    expect(result.tracks[0].artists[0].join).toBe(',');
    expect(result.tracks[0].extraartists).toHaveLength(1);
    expect(result.tracks[0].extraartists[0].name).toBe('Artist Name 2');
    expect(result.tracks[0].extraartists[0].role).toBe('Featuring');
    expect(result.tracks[0].duration).toBe('3:48');

    expect(result.tracks[1].pos).toBe('2');
    expect(result.tracks[1].title).toBe('Track Title 2');
    expect(result.tracks[1].artists[0].name).toBe('Artist Name');
    expect(result.tracks[1].duration).toBe('4:53');
  });

  it('parses an archived page of 2022 - 2024, whose previous layout has no `#main_content`', async () => {
    document.body.innerHTML = `
      <music-detail-header class="is-placeholder"></music-detail-header>
      <music-container>
        <music-detail-header image-src="cover.jpg" headline="Album Title" primary-text="Artist Name" tertiary-text="2 SONGS • 8 MINUTES • JAN 01 2002"></music-detail-header>
        <music-container>
          <music-text-row index="1" primary-text="Track Title 1" duration="05:16">
            <div class="col1"><music-link><a href="/tracks/B000000001">Track Title 1</a></music-link></div>
            <div class="col4"><music-link title="05:16">05:16</music-link></div>
          </music-text-row>
        </music-container>
        <span class="music-tertiary-text">2 SONGS</span>
        <span class="music-tertiary-text">(C) 2002 Label Name</span>
      </music-container>
    `;

    const result = await amazonmusic.parse();

    expect(result).toMatchObject({ title: 'Album Title', label: 'Label Name', released: '2002-01-01', cover: 'cover.jpg' });
    expect(result.artists.map(artist => artist.name)).toEqual(['Artist Name']);
    expect(result.tracks.map(track => [track.pos, track.title, track.duration])).toEqual([['1', 'Track Title 1', '5:16']]);
  });

  it('parses an archived page of 2019 - 2024 with the tracks in a table', async () => {
    document.body.innerHTML = `
      <div class="albumArtWrapper"><img class="renderImage" src="cover._AA256_.jpg"></div>
      <h1 class="viewTitle" title="Album Title">Album Title (Remastered)</h1>
      <h2 class="artistLink" title="Artist Name"><a href="/artists/B000000003" title="Artist Name"><span>Artist Name</span></a></h2>
      <span class="trackCount">2</span> songs <span class="releaseDate">Released on January 1, 1991</span>
      <table class="albumDetailsListTable">
        <tr class="albumDetailsListItem">
          <td class="title" title="Track Title 1 (Bonus Track)">Track Title 1 <br></td>
          <td class="duration"><div class="listViewDuration">5:26</div></td>
        </tr>
        <tr class="albumDetailsListItem">
          <td class="title" title="Track Title 2">Track Title 2 <br> <span class="artist"><a href="/artists/B000000004" title="Artist Two &amp; Artist Three"><span>Artist Two &amp; Artist Three</span></a></span></td>
          <td class="duration"><div class="listViewDuration">1:04:42</div></td>
        </tr>
      </table>
      <div class="copyrightContent">℗© 1999 Label Name</div>
    `;

    const result = await amazonmusic.parse();

    expect(result.tracks.map(track => track.isBonus)).toEqual([true, false]);
    expect(result).toMatchObject({ title: 'Album Title', rawTitle: 'Album Title (Remastered)', label: 'Label Name', released: '1991-01-01', thumb: 'cover._AA256_.jpg', cover: 'cover._AA256_.jpg' });
    expect(result.artists.map(artist => artist.name)).toEqual(['Artist Name']);
    expect(result.tracks.map(track => [track.pos, track.title, track.duration, track.artists.map(artist => artist.name)])).toEqual([
      ['1', 'Track Title 1', '5:26', ['Artist Name']],
      ['2', 'Track Title 2', '1:04:42', ['Artist Two', 'Artist Three']],
    ]);
  });

  it('is offered in the archive only on a page with tracks', () => {
    vi.stubGlobal('unsafeWindow', { location: new URL('https://web.archive.org/web/2019/https://music.amazon.com/albums/B000000001') });
    document.body.innerHTML = '<div id="react-wayback-search"></div>';

    expect(amazonmusic.hasRelease?.()).toBe(false);

    document.body.innerHTML = '<table><tr class="albumDetailsListItem"></tr></table>';

    expect(amazonmusic.hasRelease?.()).toBe(true);
  });
});
