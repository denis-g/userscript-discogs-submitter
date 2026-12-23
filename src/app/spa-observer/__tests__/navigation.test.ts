// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { networkRequest } from '@/libs/network';
import { App } from '../..';

vi.mock('@/libs/network');

const API_URL = 'https://api.beatport.com/v4/catalog/releases';

/** Answers the Beatport API; the release title carries the requested ID. */
async function respond({ url }: { url: string }): Promise<unknown> {
  if (url.includes('refresh-anon-token')) {
    return { access_token: 'token' };
  }

  if (url.includes('/tracks')) {
    return { results: [{ name: 'Track', mix_name: '', artists: [{ name: 'Artist Name' }], length: '3:00' }] };
  }

  return {
    name: `Album Title ${url.split('/').at(-1)}`,
    artists: [{ name: 'Artist Name' }],
    label: { name: 'Label Name' },
    catalog_number: 'CAT001',
    publish_date: '2026-04-13',
    image: { uri: 'https://geo-media.beatport.com/cover.jpg' },
  };
}

function getShownTitle(): string | undefined {
  return document.querySelector<HTMLTextAreaElement>('textarea[data-field="title"]')?.value;
}

describe('app on a page change without a reload', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(networkRequest).mockReset().mockImplementation(respond as any);
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (globalThis as any).unsafeWindow;
  });

  it('drops the form of the previous release and parses the new one', async () => {
    const page = Object.assign(new EventTarget(), {
      location: new URL('https://www.beatport.com/release/one/111'),
      navigation: new EventTarget(),
    });

    (globalThis as any).unsafeWindow = page;

    const app = new App();
    const openWidget = async () => {
      document.querySelector<HTMLElement>('.discogs-submitter__inject')!.click();

      await vi.advanceTimersByTimeAsync(0);
    };

    await app.init();
    await openWidget();

    expect(getShownTitle()).toBe('Album Title 111');

    // `history.replaceState` called by the page
    page.location.href = 'https://www.beatport.com/release/two/222';
    page.navigation.dispatchEvent(new Event('currententrychange'));

    expect(getShownTitle()).toBeUndefined();
    expect(document.querySelector('.is-open')).toBeNull();

    await vi.advanceTimersByTimeAsync(1000);
    await openWidget();

    expect(getShownTitle()).toBe('Album Title 222');
    expect(vi.mocked(networkRequest).mock.calls.map(([options]) => options.url)).toContain(`${API_URL}/222`);
  });
});
