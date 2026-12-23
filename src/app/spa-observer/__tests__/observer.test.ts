// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SpaObserver } from '..';

const START_URL = 'https://store.example/release/one/1';
const NEXT_URL = 'https://store.example/release/two/2';

/**
 * Stands in for the page's window. A script manager may run the script in a sandbox, so the page
 * changes its URL without calling anything on the script's own `history` object.
 */
function createPage({ hasNavigationApi, url = START_URL }: { hasNavigationApi: boolean; url?: string }) {
  const navigation = new EventTarget();
  const page = Object.assign(new EventTarget(), {
    location: { href: url },
    ...(hasNavigationApi && { navigation }),
  });

  (globalThis as any).unsafeWindow = page;

  return {
    navigate: (url: string) => {
      page.location.href = url;
      navigation.dispatchEvent(new Event('currententrychange'));
    },
    goBack: (url: string) => {
      page.location.href = url;
      navigation.dispatchEvent(new Event('currententrychange'));
      page.dispatchEvent(new Event('popstate'));
    },
  };
}

function startObserver() {
  const handlers = { onMutate: vi.fn(), onUrlChange: vi.fn() };

  new SpaObserver().start(handlers);

  return handlers;
}

describe('spaObserver', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (globalThis as any).unsafeWindow;
  });

  it('reports a URL change made by the page outside the script sandbox', () => {
    const page = createPage({ hasNavigationApi: true });
    const { onUrlChange } = startObserver();

    page.navigate(NEXT_URL);

    expect(onUrlChange).toHaveBeenCalledTimes(1);
  });

  it('reports one step back once, though the browser fires two events for it', () => {
    const page = createPage({ hasNavigationApi: true });
    const { onUrlChange } = startObserver();

    page.goBack(NEXT_URL);

    expect(onUrlChange).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a query added to the same release', START_URL, `${START_URL}?trackAsin=2`, 0],
    ['an anchor added to the same release', START_URL, `${START_URL}#tracks`, 0],
    ['a query added to the same hash route', 'https://store.example/#/album/1', 'https://store.example/#/album/1?play=1', 0],
    ['another release in the hash route', 'https://store.example/#/album/1', 'https://store.example/#/album/2', 1],
  ])('resets the form only when the release changes: %s', (_case, from, to, expected) => {
    const page = createPage({ hasNavigationApi: true, url: from });
    const { onUrlChange } = startObserver();

    page.navigate(to);

    expect(onUrlChange).toHaveBeenCalledTimes(expected);
  });

  it('without the Navigation API reports a URL change while the page keeps rendering', async () => {
    const page = createPage({ hasNavigationApi: false });
    const { onMutate, onUrlChange } = startObserver();

    page.navigate(NEXT_URL);

    // Each mutation comes before the 100 ms debounce of the previous one ends.
    for (let step = 0; step < 3; step++) {
      document.body.append(document.createElement('div'));

      await vi.advanceTimersByTimeAsync(50);
    }

    expect(onUrlChange).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1000);

    expect(onMutate).toHaveBeenCalled();
  });
});
