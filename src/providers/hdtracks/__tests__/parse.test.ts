// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { hdtracks } from '..';

describe('hdtracks provider', () => {
  it.each([
    ['https://www.hdtracks.com/#/album/0123456789abcdef01234567', true],
    ['https://www.hdtracks.com/#/artist/0123456789abcdef01234567', false],
    ['https://www.hdtracks.com/', false],
  ])('is offered only on release pages: %s', (url, expected) => {
    expect(hdtracks.test(url)).toBe(expected);
  });

  it('credits the guest named in the release title, but not the remixer', async () => {
    document.body.innerHTML = `
      <div class="list-page page-current">
        <div class="list-info"><div class="list-title"><h2>Album (feat. Artist Two) (Someone Remix)</h2></div></div>
        <div class="tracks-table"><div class="list"><ul><li><div class="item-cell title">Track</div></li></ul></div></div>
      </div>
    `;

    const result = await hdtracks.parse();

    expect(result.extraartists).toEqual([{ name: 'Artist Two', role: 'Featuring' }]);
  });

  it.each([
    ['88.2kHz · 24bit', true],
    ['44.1kHz · 16bit', false],
  ])('takes the bit depth of the album, not of the recommended ones: %s', async (quality, expected) => {
    document.body.innerHTML = `
      <div class="list-page page-current">
        <div class="list-info"><div class="list-title"><h2>Album Title</h2><p class="quality">${quality}</p></div></div>
        <div class="tracks-table"><div class="list"><ul><li><div class="item-cell title">Track</div></li></ul></div></div>
        <div class="quality-tag">96kHz · 24bit</div>
      </div>
    `;

    expect((await hdtracks.parse()).is24Bit).toBe(expected);
  });

  it.each([
    ['P2023', null],
    ['1965 Records', '1965 Records'],
  ])('does not take the year of the recording for the label: %s', async (label, expected) => {
    document.body.innerHTML = `
      <div class="list-page page-current">
        <div class="list-info"><div class="list-artist">Artist Name</div><p>${label}</p><div class="list-title"><h2>Album Title</h2></div></div>
        <div class="tracks-table"><div class="list"><ul><li><div class="item-cell title">Track</div></li></ul></div></div>
      </div>
    `;

    expect((await hdtracks.parse()).label).toBe(expected);
  });

  it('reads the layout of 2013 - 2019 from the archive', async () => {
    const url = 'https://web.archive.org/web/2016/http://www.hdtracks.com/album-title';

    vi.stubGlobal('unsafeWindow', { location: new URL(url) });
    document.body.innerHTML = '<div class="calendar-grid"></div>';
    expect(hdtracks.test(url)).toBe(true);
    expect(hdtracks.hasRelease?.()).toBe(false);

    document.body.innerHTML = `
      <div class="product-name"><h1>Album Title (Remastered)</h1></div>
      <div class="product-available-format">Available in 96kHz/24bit &amp; 44.1kHz/16bit</div>
      <p class="product-image"><img src="cover.jpg"></p>
      <div class="album-main-details"><ul>
        <li><span class="label">Title:</span> Album Title</li>
        <li><span class="label">Artist:</span> <a>Artist One</a>, <a>Artist Two</a></li>
        <li><span class="label">Label:</span> <a> Label Name </a></li>
        <li><span class="label">Release Date:</span> 1985 </li>
      </ul></div>
      <table id="track-table"><tbody>
        <tr id="track_1"><td>1</td><td class="track-name">Track One (Bonus Track)</td><td>06:36</td><td></td><td>192/24</td></tr>
      </tbody></table>`;
    expect(hdtracks.hasRelease?.()).toBe(true);

    const result = await hdtracks.parse();

    vi.unstubAllGlobals();
    expect(result).toMatchObject({
      cover: 'cover.jpg',
      artists: [{ name: 'Artist One' }, { name: 'Artist Two' }],
      title: 'Album Title',
      rawTitle: 'Album Title (Remastered)',
      label: 'Label Name',
      released: '1985',
      is24Bit: true,
      tracks: [{ title: 'Track One', duration: '6:36', isBonus: true }],
    });
  });

  it('takes no link of the page for the artist or the label an archived release does not name', async () => {
    document.body.innerHTML = `
      <a>Menu Link</a>
      <div class="product-name"><h1>Album Title</h1></div>
      <div class="album-main-details"><ul><li><span class="label">Title:</span> Album Title</li></ul></div>
      <table id="track-table"><tbody><tr id="track_1"><td class="track-name">Track One</td><td>06:36</td></tr></tbody></table>`;

    const result = await hdtracks.parse();

    expect(result.artists).toEqual([]);
    expect(result.label).toBeNull();
  });

  it('fails while the page has no album yet instead of giving an empty release', async () => {
    document.body.innerHTML = '<div class="list-page page-current"><div class="list-info"><div class="list-title"><h2></h2></div></div></div>';

    await expect(hdtracks.parse()).rejects.toThrow('No album found');
  });

  it('parses release data from the DOM', async () => {
    document.body.innerHTML = `
      <div class="list-page">
        <div class="list-info">
          <div class="list-cover" style="background-image: url(&quot;https://images.hdtracks.com/album_cover.jpg&quot;)"></div>
          <div class="list-artist">Artist Name</div>
          <p>Label Name</p>
          <div class="list-title">
            <h2>Album Title (Remastered)</h2>
          </div>
        </div>
        <div class="list-content">
          <div class="tracks-table">
            <div class="list tracks-table-header"></div>
            <div class="list">
              <ul>
                <li>
                  <div class="item-cell artist">Artist Name</div>
                  <div class="item-cell title">Track One (Bonus Track)</div>
                  <div class="item-cell duration">
                    <div class="duration-container">05:00</div>
                  </div>
                </li>
              </ul>
            </div>
          </div>
          <div class="list-footer">
            <p>2026-01-01</p>
          </div>
        </div>
        </div>
      </div>
    `;

    const result = await hdtracks.parse();

    expect(result.title).toBe('Album Title');
    expect(result.rawTitle).toBe('Album Title (Remastered)');
    expect(result.tracks[0].isBonus).toBe(true);
    expect(result.artists[0].name).toBe('Artist Name');
    expect(result.label).toBe('Label Name');
    expect(result.released).toBe('2026-01-01');
    expect(result.tracks).toHaveLength(1);
    expect(result.tracks[0].title).toBe('Track One');
    expect(result.tracks[0].pos).toBe('1');
    expect(result.cover).toBe('https://images.hdtracks.com/album_cover.jpg');
  });
});
