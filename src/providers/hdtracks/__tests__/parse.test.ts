// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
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
            <h2>Album Title</h2>
          </div>
        </div>
        <div class="list-content">
          <div class="tracks-table">
            <div class="list tracks-table-header"></div>
            <div class="list">
              <ul>
                <li>
                  <div class="item-cell artist">Artist Name</div>
                  <div class="item-cell title">Track One</div>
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
    expect(result.artists[0].name).toBe('Artist Name');
    expect(result.label).toBe('Label Name');
    expect(result.released).toBe('2026-01-01');
    expect(result.tracks).toHaveLength(1);
    expect(result.tracks[0].title).toBe('Track One');
    expect(result.tracks[0].pos).toBe('1');
    expect(result.cover).toBe('https://images.hdtracks.com/album_cover.jpg');
  });
});
