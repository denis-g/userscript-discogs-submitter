// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DigitalStoreRegistry } from '@/providers';
import { App } from '..';

const RELEASE_URL = 'https://bleep.com/release/1-artist-album';
const OTHER_URL = 'https://store.example/';

function getStyleIds(): string[] {
  return Array.from(document.querySelectorAll('style'), style => style.id);
}

describe('app styles', () => {
  const page = Object.assign(new EventTarget(), {
    location: new URL(RELEASE_URL),
    navigation: new EventTarget(),
  });

  /** Changes the page the way an SPA does and lets the delayed checks run. */
  function navigate(url: string): void {
    page.location = new URL(url);
    page.navigation.dispatchEvent(new Event('currententrychange'));

    vi.advanceTimersByTime(1000);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    // Vitest replaces the imported CSS files with empty strings
    vi.spyOn(DigitalStoreRegistry, 'getStyles').mockReturnValue('img { opacity: 1; }');

    page.location = new URL(RELEASE_URL);
    (globalThis as any).unsafeWindow = page;
    document.head.innerHTML = '';
    document.body.innerHTML = '<div class="product-page"><div class="product-details"></div></div>';
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete (globalThis as any).unsafeWindow;
  });

  it('puts the store styles last, so they can override the widget', () => {
    new App().init();

    expect(getStyleIds()).toEqual([
      'discogs-submitter-inject-button-styles',
      'discogs-submitter-styles',
      'discogs-submitter-widget-styles',
      'discogs-submitter-styles-bleep',
    ]);
  });

  it('leaves the page alone when a second copy of the userscript starts', () => {
    new App().init();
    new App().init();

    expect(document.querySelectorAll('.discogs-submitter__inject')).toHaveLength(1);
    expect(document.querySelectorAll('.discogs-submitter')).toHaveLength(1);
  });

  it('removes only the store styles when the user leaves the store and adds them back once', () => {
    new App().init();

    navigate(OTHER_URL);
    expect(getStyleIds()).not.toContain('discogs-submitter-styles-bleep');
    expect(getStyleIds()).toHaveLength(3);

    navigate(RELEASE_URL);
    expect(getStyleIds().filter(id => id === 'discogs-submitter-styles-bleep')).toHaveLength(1);
  });
});
