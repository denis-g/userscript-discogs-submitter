import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { networkRequest } from '@/libs/network';
import { beatport } from '..';

vi.mock('@/libs/network');

/** Puts the script on the given Beatport page. */
function openPage(path: string): void {
  (globalThis as any).unsafeWindow = { location: new URL(path, 'https://www.beatport.com') };
}

describe('beatport provider', () => {
  beforeEach(() => {
    vi.mocked(networkRequest).mockReset();
  });

  afterEach(() => {
    delete (globalThis as any).unsafeWindow;
  });

  it.each([
    '/track/track-one/999',
    '/artist/release/55',
    '/',
  ])('offers and requests nothing on a page whose ID is not a release ID: %s', async (path) => {
    openPage(path);

    expect(beatport.test(unsafeWindow.location.href)).toBe(false);
    await expect(beatport.parse()).rejects.toThrow('not a Beatport release page');
    expect(networkRequest).not.toHaveBeenCalled();
  });

  it.each([
    'https://www.beatport.com/release/album-title/1368940',
    'https://www.beatport.com/es/release/album-title/1368940/?utm_source=x#tracks',
  ])('is offered on a release page: %s', (url) => {
    expect(beatport.test(url)).toBe(true);
  });

  it('parses release data from the API responses', async () => {
    openPage('/release/album-title/1368940');
    vi.mocked(networkRequest).mockImplementation(async (options) => {
      const url = typeof options.url === 'string' ? options.url : '';

      if (url.includes('refresh-anon-token')) {
        return { access_token: 'fake_token' };
      }

      if (url.includes('/catalog/releases/1368940/tracks')) {
        return {
          results: [
            {
              name: 'Track One',
              mix_name: 'Bonus Track',
              artists: [{ name: 'Artist Name' }],
              length: '05:00',
              bpm: 124,
            },
          ],
        };
      }

      if (url.includes('/catalog/releases/1368940')) {
        return {
          name: 'Album Title (Remastered)',
          artists: [{ name: 'Artist Name' }],
          label: { name: 'Label Name' },
          catalog_number: 'CAT001',
          publish_date: '2026-04-13',
          image: { uri: 'cover.jpg' },
        };
      }

      return {};
    });

    const result = await beatport.parse();

    expect(result.title).toBe('Album Title');
    expect(result.rawTitle).toBe('Album Title (Remastered)');
    expect(result.artists[0].name).toBe('Artist Name');
    expect(result.label).toBe('Label Name');
    expect(result.released).toBe('2026-04-13');
    expect(result.number).toBe('CAT001');
    expect(result.tracks).toHaveLength(1);
    expect(result.tracks[0].title).toBe('Track One');
    expect(result.tracks[0].bpm).toBe(124);
    expect(result.tracks[0].isBonus).toBe(true);
  });

  it('leaves featured artists and remixers out of the main track artists', async () => {
    openPage('/es/release/release-title/987654/?utm_source=x#tracks');
    vi.mocked(networkRequest).mockImplementation(async (options) => {
      const url = typeof options.url === 'string' ? options.url : '';

      if (url.includes('refresh-anon-token')) {
        return { access_token: 'fake_token' };
      }

      if (url.includes('/catalog/releases/987654/tracks')) {
        return {
          results: [
            {
              name: 'Track One feat. Artist Three',
              mix_name: 'Original Mix',
              artists: [{ name: 'Artist One' }, { name: 'Artist Two' }, { name: 'Artist Three' }],
              length: '04:30',
              bpm: 172,
            },
            {
              name: 'Track Two',
              mix_name: 'Remixer One Remix',
              artists: [{ name: 'Artist Four' }, { name: 'Remixer One' }],
              length: '05:00',
              bpm: 174,
            },
          ],
        };
      }

      if (url.includes('/catalog/releases/987654')) {
        return {
          name: 'Release Title',
          artists: [{ name: 'Various Artists' }],
          label: { name: 'Label Name' },
          catalog_number: 'CAT002',
          publish_date: '2020-06-04',
          image: { uri: 'cover.jpg' },
        };
      }

      return {};
    });

    const result = await beatport.parse();
    // Verify track 1 (Featuring)
    const track1 = result.tracks[0];

    expect(track1.title).toBe('Track One');
    expect(track1.artists).toHaveLength(2);
    expect(track1.artists[0].name).toBe('Artist One');
    expect(track1.artists[1].name).toBe('Artist Two');
    expect(track1.extraartists).toContainEqual({ name: 'Artist Three', role: 'Featuring' });

    // Verify track 2 (Remixer)
    const track2 = result.tracks[1];

    expect(track2.title).toBe('Track Two (Remixer One Remix)');
    expect(track2.artists).toHaveLength(1);
    expect(track2.artists[0].name).toBe('Artist Four');
    expect(track2.extraartists).toContainEqual({ name: 'Remixer One', role: 'Remix' });
  });

  describe('with the answers of the API', () => {
    /** Answers with the given tracks, 100 a page as the API does. */
    function answerWith(tracks: object[], artists = [{ name: 'Artist One' }], name = 'Album Title'): void {
      openPage('/release/album-title/1');
      vi.mocked(networkRequest).mockImplementation(async (options) => {
        const url = new URL(String(options.url));

        if (url.pathname.endsWith('refresh-anon-token')) {
          return { access_token: 'fake_token' };
        }

        if (url.pathname.endsWith('/tracks')) {
          const end = Number(url.searchParams.get('page') ?? 1) * 100;

          return { results: tracks.slice(end - 100, end), next: end < tracks.length ? 'next page' : null };
        }

        return { name, artists, label: { name: 'Label Name' }, image: { uri: 'cover.jpg' } };
      });
    }

    const track = { name: 'Track', mix_name: 'Original Mix', artists: [{ name: 'Artist One' }], remixers: [], length: '5:00', bpm: 120 };

    it('reads every track of a release with more than 100', async () => {
      answerWith(Array.from({ length: 106 }, (_, index) => ({ ...track, name: `Track ${index + 1}` })));

      const { tracks } = await beatport.parse();

      expect(tracks).toHaveLength(106);
      expect(tracks[105].title).toBe('Track 106');
    });

    it.each([
      ['Club Remix', ['Artist Two'], ['Artist Two']],
      ['Artist Two TITLE Remix', ['Artist Two'], ['Artist Two']],
      ['One & Two Remix', ['One & Two'], ['One & Two']],
      ['Artist Two Remix', [], ['Artist Two']],
      ['Original Mix', ['Artist One'], []],
      ['Extended Mix', ['Artist One'], []],
      ['Remix', ['Artist One'], ['Artist One']],
      ['Artist One Edit', ['Artist One'], ['Artist One']],
      ['Mix Cut', ['Artist One'], []],
      ['Extended Mix', ['Artist One', 'Artist Two'], ['Artist One', 'Artist Two']],
    ])('credits the remixers the store names: %s, %j', async (mixName, remixers, expected) => {
      answerWith([{ ...track, mix_name: mixName, remixers: remixers.map(name => ({ name })) }]);

      const [{ artists, extraartists }] = (await beatport.parse()).tracks;

      expect(artists).toEqual([{ name: 'Artist One', join: ',' }]);
      expect(extraartists).toEqual(expected.map(name => ({ name, role: 'Remix' })));
    });

    it('leaves an artist who only remixes out of the artists of the release', async () => {
      const remix = { ...track, mix_name: 'Artist Two Remix', artists: [{ name: 'Artist One' }, { name: 'Artist Two' }], remixers: [{ name: 'Artist Two' }] };

      answerWith([track, remix], [{ name: 'Artist Two' }, { name: 'Artist One' }]);

      expect((await beatport.parse()).artists).toEqual([{ name: 'Artist One', join: ',' }]);
    });

    it('leaves an artist who is only featured out of the artists of the release', async () => {
      const artists = [{ name: 'Artist One' }, { name: 'Artist Two' }];

      answerWith([{ ...track, name: 'Track (feat. Artist Two)', artists }], artists);

      expect((await beatport.parse()).artists).toEqual([{ name: 'Artist One', join: ',' }]);
    });

    it('does not take a release of one artist with many remixers for "Various"', async () => {
      const remixers = ['Two', 'Three', 'Four', 'Five', 'Six', 'Seven'].map(number => ({ name: `Artist ${number}` }));

      answerWith(remixers.map(remixer => ({ ...track, mix_name: `${remixer.name} Remix`, remixers: [remixer] })), [{ name: 'Artist One' }, ...remixers]);

      expect((await beatport.parse()).artists).toEqual([{ name: 'Artist One', join: ',' }]);
    });

    it('takes a compilation for "Various" when its title names the compiler', async () => {
      const artists = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'].map(number => ({ name: `Artist ${number}` }));

      answerWith(artists.map(artist => ({ ...track, artists: [artist] })), artists, 'Album Title (Compiled by Artist Seven)');

      const release = await beatport.parse();

      expect(release.artists).toEqual([{ name: 'Various', join: ',' }]);
      expect(release.extraartists).toEqual([{ name: 'Artist Seven', role: 'Compiled By' }]);
    });

    it('keeps a remixer who has a track of their own in the artists of the release', async () => {
      const remix = { ...track, mix_name: 'Artist Two Remix', remixers: [{ name: 'Artist Two' }] };

      answerWith([remix, { ...track, artists: [{ name: 'Artist Two' }] }], [{ name: 'Artist One' }, { name: 'Artist Two' }]);

      expect((await beatport.parse()).artists.map(({ name }) => name)).toEqual(['Artist One', 'Artist Two']);
    });

    it('keeps an artist whose own name has a joiner in one piece', async () => {
      answerWith([{ ...track, artists: [{ name: 'One & Two' }, { name: 'Artist Three' }] }], [{ name: 'One & Two' }]);

      const { artists, tracks } = await beatport.parse();

      expect(artists).toEqual([{ name: 'One & Two', join: ',' }]);
      expect(tracks[0].artists).toEqual([{ name: 'One & Two', join: ',' }, { name: 'Artist Three', join: ',' }]);
    });
  });
});
