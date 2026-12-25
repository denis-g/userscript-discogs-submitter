// @vitest-environment happy-dom
import type { ReleaseData, StoreAdapter } from '@/types';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
