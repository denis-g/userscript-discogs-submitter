// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '..';

const TRACKLIST = '<div class="tracklisting-container"><ul><li>Track Title</li></ul></div>';

// One app per file: an app of another test would keep watching the same document
describe('app on a store that checks the page for a release', () => {
  const page = Object.assign(new EventTarget(), {
    location: new URL('https://boomkat.com/artists/artist-name/releases/1/album-title'),
    navigation: new EventTarget(),
  });

  beforeEach(() => {
    vi.useFakeTimers();
    (globalThis as any).unsafeWindow = page;
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (globalThis as any).unsafeWindow;
  });

  it('offers the button only while the page has a tracklist', async () => {
    const countButtons = () => document.querySelectorAll('.discogs-submitter__inject').length;

    new App().init();
    expect(countButtons()).toBe(0);

    document.body.insertAdjacentHTML('beforeend', TRACKLIST);
    await vi.advanceTimersByTimeAsync(200);
    expect(countButtons()).toBe(1);

    // The page of the previous release is still shown right after the URL changes
    page.location = new URL('https://boomkat.com/artists/artist-name/releases/2/album-title');
    page.navigation.dispatchEvent(new Event('currententrychange'));
    await vi.advanceTimersByTimeAsync(1500);
    document.documentElement.replaceChild(document.createElement('body'), document.body);
    await vi.advanceTimersByTimeAsync(200);
    expect(countButtons()).toBe(0);
  });
});
