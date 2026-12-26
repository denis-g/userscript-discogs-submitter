// @vitest-environment happy-dom
import type { ReleaseData, StoreAdapter } from '@/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Widget } from '..';

function createRelease(title: string): ReleaseData {
  return {
    thumb: null,
    cover: null,
    title,
    artists: [{ name: 'Artist Name', join: ',' }],
    extraartists: [],
    label: 'Label Name',
    released: '2024-08-05',
    tracks: [{ pos: '1', artists: [], extraartists: [], title: 'Track One', duration: '3:00' }],
  };
}

/** Lets the pending steps of the parsing flow run. */
function settle(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve));
}

/** Builds a store whose `parse()` stays pending until the test resolves it. */
function createPendingStore(title: string): { store: StoreAdapter; finish: () => Promise<void>; fail: () => Promise<void> } {
  const { promise, resolve, reject } = Promise.withResolvers<ReleaseData>();

  return {
    store: { id: 'test', test: () => true, supports: { formats: ['WAV'] }, parse: () => promise },
    finish: async () => {
      resolve(createRelease(title));

      await settle();
    },
    fail: async () => {
      reject(new Error('Request timed out'));

      await settle();
    },
  };
}

function getShownField(field: string): string | undefined {
  return document.querySelector<HTMLTextAreaElement>(`textarea[data-field="${field}"]`)?.value;
}

function getShownTitle(): string | undefined {
  return getShownField('title');
}

function getStatus(): Element | null {
  return document.querySelector('.discogs-submitter__status');
}

/** Finds the button of a header menu by the name of the menu. */
function getMenuTrigger(name: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`.discogs-submitter__header [role="combobox"][aria-label^="${name}"]`);
}

/** Chooses an option in a menu of the header. */
function chooseInMenu(value: string): void {
  document.querySelector<HTMLElement>(`.discogs-submitter__header [role="option"][data-value="${value}"]`)?.click();
}

/** Clicks the submit button; the returned function lets the pending Discogs request time out. */
function submitAndHold(): () => Promise<void> {
  let request: any;

  (globalThis as any).GM_xmlhttpRequest = (config: any) => {
    request = config;
  };

  document.querySelector<HTMLElement>('.discogs-submitter__actions .is-primary')?.click();

  return async () => {
    request.ontimeout();

    await settle();
  };
}

describe('widget parsing', () => {
  let widget: Widget;

  beforeEach(() => {
    (globalThis as any).unsafeWindow = window;
    document.body.innerHTML = '';
    widget = new Widget();

    widget.init();
  });

  afterEach(() => {
    delete (globalThis as any).unsafeWindow;
    delete (globalThis as any).GM_xmlhttpRequest;
  });

  it('shows the logo instead of a cover that fails to load, in the header and in the loader', async () => {
    const store: StoreAdapter = {
      id: 'test',
      test: () => true,
      supports: { formats: ['WAV'] },
      parse: async () => ({ ...createRelease('Release'), thumb: 'https://example.com/missing.jpg' }),
    };

    widget.open(store);
    await settle();

    const cover = document.querySelector('.discogs-submitter__header__cover__image');

    expect(cover).not.toBeNull();

    cover?.dispatchEvent(new Event('error'));

    expect(document.querySelector('.discogs-submitter__header__cover__image')).toBeNull();
    expect(document.querySelector('.discogs-submitter__header__cover__logo')).not.toBeNull();

    submitAndHold();

    expect(document.querySelector('.discogs-submitter__loader__cover')).toBeNull();
    expect(document.querySelector('.discogs-submitter__loader__icon')).not.toBeNull();
  });

  it('credits an artist featured on a track only once', async () => {
    const guest = { name: 'Artist Two', role: 'Featuring' };
    const release = createRelease('Album Title');

    release.extraartists = [guest];
    release.tracks[0].extraartists = [guest];

    widget.open({ id: 'test', test: () => true, supports: { formats: ['WAV'] }, parse: async () => release });
    await settle();

    const names = [...document.querySelectorAll('textarea')].filter(({ value }) => value === 'Artist Two');

    expect(names).toHaveLength(1);
  });

  it('shows the logo and not the previous cover while a reopened release is parsed', async () => {
    const store: StoreAdapter = {
      id: 'test',
      test: () => true,
      supports: { formats: ['WAV'] },
      parse: async () => ({ ...createRelease('Album Title'), thumb: 'https://example.com/cover.jpg' }),
    };

    widget.open(store);
    await settle();

    widget.open(createPendingStore('Album Title').store);

    expect(document.querySelector('.discogs-submitter__loader__cover')).toBeNull();
    expect(document.querySelector('.discogs-submitter__loader__icon')).not.toBeNull();
  });

  it('docks the widget to the side chosen in the menu and keeps the choice and the focus with a new cover', async () => {
    const getSides = () => document.querySelector('.discogs-submitter')?.className.match(/is-position-\w+/g);
    const trigger = getMenuTrigger('Dock side');

    expect(trigger?.getAttribute('aria-label')).toBe('Dock side: Right');

    trigger?.focus();
    chooseInMenu('bottom');

    expect(getSides()).toEqual(['is-position-bottom']);
    expect(document.activeElement).toBe(trigger);

    widget.open({ id: 'test', test: () => true, supports: { formats: ['WAV'] }, parse: async () => ({ ...createRelease('Album Title'), thumb: 'https://example.com/cover.jpg' }) });
    await settle();

    expect(getMenuTrigger('Dock side')?.getAttribute('aria-label')).toBe('Dock side: Bottom');
    expect(document.activeElement).toBe(trigger);

    chooseInMenu('left');

    expect(getSides()).toEqual(['is-position-left']);
  });

  describe('saved look', () => {
    let saved: Record<string, unknown>;
    let systemTheme: EventTarget & { matches: boolean };
    const isDark = () => document.querySelector('.discogs-submitter')?.classList.contains('is-dark');
    const getThemeTrigger = () => getMenuTrigger('Theme');

    /** Starts the widget as on a new page and returns the side its hook got. */
    function restart(): unknown {
      const onPositionChange = vi.fn();

      document.body.innerHTML = '';
      new Widget({ onPositionChange }).init();

      return onPositionChange.mock.lastCall?.[0];
    }

    function setSystemTheme(isSystemDark: boolean): void {
      systemTheme.matches = isSystemDark;
      systemTheme.dispatchEvent(new Event('change'));
    }

    beforeEach(() => {
      saved = {};
      systemTheme = Object.assign(new EventTarget(), { matches: false });

      vi.stubGlobal('GM_getValue', (name: string) => saved[name]);
      vi.stubGlobal('GM_setValue', (name: string, value: unknown) => {
        saved[name] = value;
      });
      vi.spyOn(window, 'matchMedia').mockImplementation(() => systemTheme as unknown as MediaQueryList);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it.each([['left', 'Left'], ['bottom', 'Bottom']])('docks the widget and its button to the saved side on the next start: %s', (side, name) => {
      expect(restart()).toBe('right');

      chooseInMenu(side);

      expect(restart()).toBe(side);
      expect(document.querySelector('.discogs-submitter')?.className.match(/is-position-\w+/g)).toEqual([`is-position-${side}`]);
      expect(getMenuTrigger('Dock side')?.getAttribute('aria-label')).toBe(`Dock side: ${name}`);
    });

    it('follows the system theme until the user chooses one, also on the next start', () => {
      restart();
      expect(isDark()).toBe(false);
      expect(getThemeTrigger()?.getAttribute('aria-label')).toBe('Theme: Auto');

      setSystemTheme(true);
      expect(isDark()).toBe(true);

      chooseInMenu('light');
      expect(isDark()).toBe(false);

      setSystemTheme(false);
      setSystemTheme(true);
      expect(isDark()).toBe(false);

      restart();
      expect(isDark()).toBe(false);
      expect(getThemeTrigger()?.getAttribute('aria-label')).toBe('Theme: Light');

      chooseInMenu('auto');
      expect(isDark()).toBe(true);
    });

    it('finds the theme of the page again when it opens, before the one of the system', () => {
      const widget = new Widget();

      widget.init();
      expect(isDark()).toBe(false);

      document.body.style.backgroundColor = 'rgb(20, 20, 20)';
      widget.open(createPendingStore('Album Title').store);
      expect(isDark()).toBe(true);

      chooseInMenu('light');
      expect(isDark()).toBe(false);

      document.body.removeAttribute('style');
    });

    it('keeps an open theme menu and its focus when the cover changes', async () => {
      const widget = new Widget();

      widget.init();

      const trigger = getThemeTrigger();

      trigger?.focus();
      trigger?.click();

      widget.open({ id: 'test', test: () => true, supports: { formats: ['WAV'] }, parse: async () => ({ ...createRelease('Album Title'), thumb: 'https://example.com/cover.jpg' }) });
      await settle();

      expect(document.querySelector('.discogs-submitter__header__cover__image')).not.toBeNull();
      expect(document.activeElement).toBe(trigger);
      expect(getThemeTrigger()?.getAttribute('aria-expanded')).toBe('true');
    });

    it('starts with the defaults when the saved values are broken', () => {
      saved = { 'dock-side': 'top', 'theme': 5 };
      systemTheme.matches = true;

      expect(restart()).toBe('right');
      expect(isDark()).toBe(true);
    });
  });

  it.each([
    ['a release without a cover', async () => createRelease('Album Title')],
    ['a page that cannot be parsed', async () => Promise.reject(new Error('Request timed out'))],
  ])('does not leave the previous cover behind %s', async (_case, parse) => {
    const store: StoreAdapter = { id: 'test', test: () => true, supports: { formats: ['WAV'] }, parse };
    const getBackground = () => document.documentElement.style.getPropertyValue('--ds-thumb-url');

    widget.open({ ...store, parse: async () => ({ ...createRelease('Album Title'), thumb: 'https://example.com/cover.jpg' }) });
    await settle();
    expect(getBackground()).toContain('https://example.com/cover.jpg');

    // No reset(): it clears the cover itself
    widget.open(store);
    await settle();
    expect(getBackground()).toBe('');
  });

  it('refuses a page without tracks instead of showing an empty release', async () => {
    widget.open({ id: 'test', test: () => true, supports: { formats: ['WAV'] }, parse: async () => ({ ...createRelease('Release'), tracks: [] }) });
    await settle();

    expect(getShownTitle()).toBeUndefined();
    expect(getStatus()?.textContent).toContain('No release found');
  });

  it('keeps the newer release when an older parse finishes later', async () => {
    const older = createPendingStore('Older Release');
    const newer = createPendingStore('Newer Release');

    widget.open(older.store);
    await settle();

    widget.reset();
    widget.open(newer.store);

    await newer.finish();
    await older.finish();

    expect(getShownTitle()).toBe('Newer Release');
  });

  it('keeps loading the newer release when an older parse fails meanwhile', async () => {
    const older = createPendingStore('Older Release');
    const newer = createPendingStore('Newer Release');

    widget.open(older.store);
    await settle();

    widget.reset();
    widget.open(newer.store);

    await older.fail();

    expect(document.querySelector('.discogs-submitter__loader')?.classList.contains('is-loading')).toBe(true);
    expect(document.querySelector('.discogs-submitter__status')?.classList.contains('is-error')).toBe(false);
  });

  it('shows nothing when a parse finishes after the page has changed', async () => {
    const { store, finish } = createPendingStore('Left Release');

    widget.open(store);
    await settle();

    widget.reset();

    await finish();

    expect(getShownTitle()).toBeUndefined();
  });

  it.each([
    ['DistroKid', 'Not On Label', 'none'],
    ['soundcloud direct', 'Not On Label', 'none'],
    ['Label Name', 'Label Name', 'CAT001'],
  ])('drops a distributor given as the label together with its catalog number: %s', async (label, shownLabel, shownNumber) => {
    const release = { ...createRelease('Album Title'), label, number: 'CAT001' };

    widget.open({ id: 'test', test: () => true, supports: { formats: ['WAV'] }, parse: async () => release });
    await settle();

    expect(getShownField('label')).toBe(shownLabel);
    expect(getShownField('number')).toBe(shownNumber);
  });

  it.each([
    ['the About card', '.discogs-submitter__button.is-about'],
    ['a header menu', '.discogs-submitter__header [role="combobox"]'],
  ])('leaves %s closed for the release of the next page', (_name, selector) => {
    const trigger = document.querySelector(selector)!;

    trigger.dispatchEvent(new Event('click', { bubbles: true }));

    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    widget.reset();

    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('keeps the failure of a submission until the user sees it when the page changes meanwhile', async () => {
    const submitted = createPendingStore('Submitted Release');
    const next = createPendingStore('Next Release');

    widget.open(submitted.store);
    await submitted.finish();

    const failSubmission = submitAndHold();

    widget.reset();
    await failSubmission();

    widget.open(next.store);
    await next.finish();

    expect(getShownTitle()).toBe('Next Release');
    expect(getStatus()?.classList.contains('is-error')).toBe(true);
    expect(getStatus()?.textContent).toContain('Submitted Release');
  });

  it('keeps the failure of a submission when the widget is closed again before the next parse ends', async () => {
    const submitted = createPendingStore('Submitted Release');
    const next = createPendingStore('Next Release');

    widget.open(submitted.store);
    await submitted.finish();

    const failSubmission = submitAndHold();

    widget.reset();
    await failSubmission();

    widget.open(next.store);
    document.querySelector('.discogs-submitter__button.is-close')!.dispatchEvent(new Event('click'));
    await next.finish();

    widget.open(next.store);
    await settle();

    expect(getStatus()?.textContent).toContain('Submitted Release');
  });

  it('does not repeat a failure the user saw on a release that could not be parsed', async () => {
    const submitted = createPendingStore('Submitted Release');
    const broken = createPendingStore('Next Release');
    const retried = createPendingStore('Next Release');

    widget.open(submitted.store);
    await submitted.finish();

    const failSubmission = submitAndHold();

    widget.reset();
    widget.open(broken.store);
    await broken.fail();
    await failSubmission();

    expect(getStatus()?.textContent).toContain('Submitted Release');

    widget.open(retried.store);
    await retried.finish();

    expect(getStatus()?.classList.contains('is-success')).toBe(true);
  });

  it('selects the descriptions of the uncleaned title after the parse and after "Restore all"', async () => {
    const getDescriptions = () => [...document.querySelector<HTMLSelectElement>('select.is-description')!.selectedOptions].map(({ value }) => value);
    const release = { ...createRelease('Album Title'), rawTitle: 'Album Title (Remastered)' };

    widget.open({ id: 'test', test: () => true, supports: { formats: ['WAV'] }, parse: async () => release });
    await settle();

    expect(getDescriptions()).toEqual(['Remastered']);

    document.querySelector<HTMLElement>('.discogs-submitter__actions .is-danger')?.dispatchEvent(new Event('click'));

    expect(getDescriptions()).toEqual(['Remastered']);
  });

  it('keeps the failure of a submission on screen when an edit empties a field, until "Restore all"', async () => {
    const { store, finish } = createPendingStore('Submitted Release');

    widget.open(store);
    await finish();
    await submitAndHold()();

    const label = document.querySelector<HTMLTextAreaElement>('textarea[data-field="label"]')!;

    label.value = '';
    label.dispatchEvent(new Event('change', { bubbles: true }));

    expect(getStatus()?.classList.contains('is-error')).toBe(true);
    expect(getStatus()?.textContent).not.toContain('Empty fields');

    document.querySelector<HTMLElement>('.discogs-submitter__actions .is-danger')?.dispatchEvent(new Event('click'));

    expect(getStatus()?.classList.contains('is-success')).toBe(true);
  });

  it('shows the cover while sending and keeps the warning of its failed upload after an edit', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('GM_openInTab', () => {});

    // The upload of a cover that is not on the web is refused without a request
    const release = { ...createRelease('Album Title'), thumb: 'https://example.com/cover.jpg', cover: 'data:image/png;base64,' };

    widget.open({ id: 'test', test: () => true, supports: { formats: ['WAV'] }, parse: async () => release });
    await settle();

    let request: any;

    vi.useFakeTimers();
    vi.stubGlobal('GM_xmlhttpRequest', (config: any) => {
      request = config;
    });
    document.querySelector<HTMLElement>('.discogs-submitter__actions .is-primary')?.click();

    expect(document.querySelector('.discogs-submitter__loader__cover')).not.toBeNull();

    request.onload({ status: 200, response: { id: 42 }, responseText: '' });
    // Every step of a submission stays on screen for a minimum time
    await vi.runAllTimersAsync();

    const label = document.querySelector<HTMLTextAreaElement>('textarea[data-field="label"]')!;

    label.value = '';
    label.dispatchEvent(new Event('change', { bubbles: true }));

    expect(getStatus()?.textContent).toContain('cover upload failed');

    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('keeps loading a reopened release when its submission fails meanwhile', async () => {
    const first = createPendingStore('Submitted Release');
    const reopened = createPendingStore('Submitted Release');

    widget.open(first.store);
    await first.finish();

    const failSubmission = submitAndHold();

    widget.open(reopened.store);
    await failSubmission();

    expect(document.querySelector('.discogs-submitter__loader')?.classList.contains('is-loading')).toBe(true);

    await reopened.finish();

    expect(getStatus()?.classList.contains('is-error')).toBe(true);
  });
});
