// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '..';

// One app per file: an app of another test would keep watching the same document
describe('app with a saved dock side', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('GM_getValue', (name: string) => ({ 'dock-side': 'bottom' })[name]);
    vi.stubGlobal('unsafeWindow', Object.assign(new EventTarget(), {
      location: new URL('https://bleep.com/release/1-artist-album'),
      navigation: new EventTarget(),
    }));
    document.body.innerHTML = '<div class="product-page"><div class="product-details"></div></div>';
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('docks the inject button to the side of the widget, at the start and after a choice', () => {
    const getSides = () => document.querySelector('.discogs-submitter__inject')?.className.match(/is-position-\w+/g);

    new App().init();

    expect(getSides()).toEqual(['is-position-bottom']);

    document.querySelector<HTMLElement>('.discogs-submitter__header [role="option"][data-value="left"]')!.click();

    expect(getSides()).toEqual(['is-position-left']);
  });
});
