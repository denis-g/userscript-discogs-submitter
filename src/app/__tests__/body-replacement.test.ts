// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '..';

/** Creates the body of a Bleep page with a release. */
function createReleaseBody(): HTMLElement {
  const body = document.createElement('body');

  body.innerHTML = '<div class="product-page"><div class="product-details"></div></div>';

  return body;
}

// One app per file: an app of another test would keep watching the same document
describe('app on a store that replaces <body> on navigation', () => {
  const page = Object.assign(new EventTarget(), {
    location: new URL('https://bleep.com/release/1-artist-album'),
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

  it.each([
    ['a new page', createReleaseBody],
    // The copy of our elements has no event listeners
    ['a page restored from the cache of the store', () => document.body.cloneNode(true)],
  ])('keeps the button, the widget and the icons working: %s', async (_name, createBody) => {
    if (!document.querySelector('.discogs-submitter')) {
      new App().init();
    }

    const widget = document.querySelector('.discogs-submitter')!;
    const nextBody = createBody();

    page.location = new URL(`https://bleep.com/release/${Math.random()}`);
    page.navigation.dispatchEvent(new Event('currententrychange'));

    // The page arrives after the delayed checks that follow a change of the URL
    await vi.advanceTimersByTimeAsync(1500);
    document.documentElement.replaceChild(nextBody, document.body);
    await vi.advanceTimersByTimeAsync(200);

    expect(document.querySelectorAll('.discogs-submitter__inject')).toHaveLength(1);
    expect(document.querySelectorAll('.discogs-submitter')).toHaveLength(1);
    expect(document.querySelectorAll('#discogs-submitter-svg-sprite')).toHaveLength(1);
    expect(document.querySelector('.discogs-submitter')).toBe(widget);

    document.querySelector<HTMLElement>('.discogs-submitter__inject')!.click();
    expect(widget.classList.contains('is-open')).toBe(true);
  });
});
