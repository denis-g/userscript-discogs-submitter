// @vitest-environment happy-dom
import type { ReleaseData, StoreAdapter } from '@/types';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Widget } from '@/ui/widget';

function createRelease(): ReleaseData {
  return {
    thumb: null,
    cover: null,
    title: 'Album Title',
    artists: [{ name: 'Artist One', join: ',' }],
    extraartists: [],
    label: 'Label Name',
    released: '2024-08-05',
    tracks: [
      { pos: '1', artists: [{ name: 'Artist One', join: ',' }], extraartists: [], title: 'Track One', duration: '3:00' },
      { pos: '2', artists: [{ name: 'Artist Two', join: ',' }], extraartists: [], title: 'Track Two', duration: '4:00' },
    ],
  };
}

const store: StoreAdapter = {
  id: 'test',
  test: () => true,
  supports: { formats: ['WAV', 'MP3'] },
  parse: async () => createRelease(),
};

/** Lets the pending steps of parsing and rendering run. */
function settle(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve));
}

function getFields(field: string): HTMLTextAreaElement[] {
  return Array.from(document.querySelectorAll<HTMLTextAreaElement>(`textarea[data-field="${field}"]`));
}

function getValues(field: string): string[] {
  return getFields(field).map(element => element.value);
}

async function edit(field: string, value: string, index = 0): Promise<void> {
  const element = getFields(field)[index];

  element.value = value;
  element.dispatchEvent(new Event('change', { bubbles: true }));

  await settle();
}

async function click(label: string, index = 0): Promise<void> {
  document.querySelectorAll(`[role="button"][aria-label="${label}"]`)[index].dispatchEvent(new MouseEvent('click', { bubbles: true }));

  await settle();
}

async function selectFormat(value: string): Promise<void> {
  const select = document.querySelector<HTMLSelectElement>('select.is-format')!;

  select.value = value;
  select.dispatchEvent(new Event('change', { bubbles: true }));

  await settle();
}

/** Submits the shown release; the request stays without an answer. */
function submit(): any {
  let payload;

  (globalThis as any).GM_xmlhttpRequest = (request: any) => {
    payload = JSON.parse(request.data.get('full_data'));
  };

  document.querySelector<HTMLElement>('.discogs-submitter__actions .is-primary')!.click();

  return payload;
}

/** Opens a release; each track is the list of its artists, `credits` go to the release and every track. */
async function openRelease(artists: string[], tracks: string[][], credits: string[] = []): Promise<void> {
  const toCredits = (names: string[]) => names.map(name => ({ name, join: ',' }));
  const [track] = createRelease().tracks;
  const extraartists = credits.map(name => ({ name, role: 'Remix' }));

  document.body.innerHTML = '';

  const widget = new Widget();

  widget.init();
  widget.open({
    ...store,
    parse: async () => ({
      ...createRelease(),
      artists: toCredits(artists),
      extraartists,
      tracks: tracks.map(names => ({ ...track, artists: toCredits(names), extraartists })),
    }),
  });

  await settle();
}

describe('preview editing', () => {
  beforeEach(async () => {
    (globalThis as any).unsafeWindow = window;
    document.body.innerHTML = '';

    const widget = new Widget();

    widget.init();
    widget.open(store);

    await settle();
  });

  afterEach(() => {
    delete (globalThis as any).unsafeWindow;
    delete (globalThis as any).GM_xmlhttpRequest;
  });

  it('keeps an edited title and restores the parsed one', async () => {
    await edit('title', 'New Title');
    expect(getValues('title')).toEqual(['New Title']);

    await click('Restore original title');
    expect(getValues('title')).toEqual(['Album Title']);
  });

  it('adds a blank release artist without a restore button and removes it', async () => {
    await click('Add artist');
    expect(getValues('artists.name')).toEqual(['Artist One', '']);
    expect(document.querySelectorAll('[aria-label="Restore original artist"]')).toHaveLength(1);

    await click('Remove artist', 1);
    expect(getValues('artists.name')).toEqual(['Artist One']);
    expect(document.querySelector('[aria-label="Remove artist"]')).toBeNull();
  });

  it('runs a button once while its key is held', () => {
    const button = document.querySelector('[aria-label="Add artist"]')!;

    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, repeat: true }));

    expect(getValues('artists.name')).toEqual(['Artist One', '']);
  });

  it('names every custom select for screen readers', () => {
    const elements = Array.from(document.querySelectorAll('[role="combobox"], [role="listbox"]'));

    expect(elements).toHaveLength(6);
    expect(elements.filter(element => !element.getAttribute('aria-label'))).toEqual([]);
  });

  it('adds a credit to the chosen track only', async () => {
    await click('Add track credit', 1);
    await edit('tracks.extraartists.name', 'Artist Three');

    const field = getFields('tracks.extraartists.name');

    expect(field.map(element => element.value)).toEqual(['Artist Three']);
    expect(field[0].dataset.index).toBe('1');
  });

  it('fills the bitrate for MP3 and clears it for another format', async () => {
    await selectFormat('MP3');
    expect(getValues('formatText')).toEqual(['320 kbps']);

    await selectFormat('WAV');
    expect(getValues('formatText')).toEqual(['']);
  });

  it('keeps a custom format text when the format changes', async () => {
    await edit('formatText', 'Remastered');
    await selectFormat('MP3');
    await selectFormat('WAV');

    expect(getValues('formatText')).toEqual(['Remastered']);
  });

  it.each([
    ['a release artist', 'artists.name', 1, 'Restore original artist'],
    ['the artist of the last track', 'tracks.artists.name', 1, 'Restore original track artist'],
    ['a credit of a track', 'tracks.extraartists.name', 2, 'Restore original track credit'],
    ['a credit of the release', 'extraartists.name', 0, 'Restore original credit'],
  ])('fixes a name in the whole release from %s and restores it from there', async (_place, field, index, restore) => {
    const getAll = () => ['artists.name', 'tracks.artists.name', 'tracks.extraartists.name', 'extraartists.name'].map(getValues);

    await openRelease(['A', 'B'], [['B'], ['B', 'C']], ['B', 'C']);
    await edit(field, 'New', index);

    expect(getAll()).toEqual([['A', 'New'], ['New', 'New', 'C'], ['New', 'C', 'New', 'C'], ['New', 'C']]);

    await click(restore, index);

    expect(getAll()).toEqual([['A', 'B'], ['B', 'B', 'C'], ['B', 'C', 'B', 'C'], ['B', 'C']]);
  });

  it('does not restore an artist that had the name of the renamed one from the start', async () => {
    await openRelease(['A'], [['A'], ['B'], ['C']], ['B']);
    await edit('artists.name', 'B');
    await click('Restore original artist');

    expect(getValues('tracks.artists.name')).toEqual(['A', 'B', 'C']);
    expect(getValues('extraartists.name')).toEqual(['B']);
  });

  it('clears a name only in its field and renames the artist everywhere with the next one', async () => {
    await openRelease(['A'], [['A'], ['A'], ['B']]);
    await edit('tracks.artists.name', '', 1);
    expect(getValues('artists.name')).toEqual(['A']);
    expect(getValues('tracks.artists.name')).toEqual(['A', '', 'B']);

    await edit('tracks.artists.name', 'New', 1);
    expect(getValues('artists.name')).toEqual(['New']);
    expect(getValues('tracks.artists.name')).toEqual(['New', 'New', 'B']);
  });

  it('gives a track another artist through "remove" and "add" without touching the others', async () => {
    await openRelease(['A'], [['A'], ['A'], ['B']]);
    await click('Remove track artist', 1);
    await click('Add track artist', 1);
    await edit('tracks.artists.name', 'D', 1);

    expect(getValues('artists.name')).toEqual(['A']);
    expect(getValues('tracks.artists.name')).toEqual(['A', 'D', 'B']);
  });

  it('shows the artists of every track as soon as one track differs', async () => {
    await openRelease(['A'], [['A'], [], ['B']]);
    expect(getValues('tracks.artists.name')).toEqual(['A', 'A', 'B']);

    await openRelease(['A'], [['A'], []]);
    expect(getValues('tracks.artists.name')).toEqual([]);
  });

  it('shows no track artists for a release artist without a name yet', async () => {
    await openRelease(['A'], [['A'], ['A']]);
    await click('Add artist');

    expect(getValues('tracks.artists.name')).toEqual([]);
  });

  it('does not write the name of a new release artist into a blank track artist', async () => {
    await openRelease(['A'], [['A'], ['B']]);
    await click('Add track artist');
    await click('Add artist');
    await edit('artists.name', 'C', 1);

    expect(getValues('tracks.artists.name')).toEqual(['A', '', 'B']);
  });

  it('restores the own name of an artist after another one was removed', async () => {
    await openRelease(['A', 'B'], [['A'], ['B']]);
    await click('Remove artist', 0);
    await edit('artists.name', 'New');
    await click('Restore original artist');

    expect(getValues('artists.name')).toEqual(['B']);
    expect(getValues('tracks.artists.name')).toEqual(['A', 'B']);
  });

  it('keeps the pressed button and the focused field when leaving an edited field re-renders', async () => {
    const button = document.querySelector('[aria-label="Add artist"]')!;
    const [title] = getFields('title');

    title.focus();

    await edit('artists.name', 'Artist New');

    expect(button.isConnected).toBe(true);
    expect(document.activeElement).toBe(title);
  });

  it('moves nothing under a pressed pointer and renders the edit after its release', async () => {
    const [title] = getFields('title');

    // Restoring the name of the second track hides the artists of all tracks
    title.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await edit('tracks.artists.name', 'Artist One', 1);
    expect(getFields('tracks.artists.name')).toHaveLength(2);

    window.dispatchEvent(new Event('pointerup'));
    await settle();
    expect(getFields('tracks.artists.name')).toHaveLength(0);
  });

  it('renders an edit after a right click, whose release the context menu may take', async () => {
    const [title] = getFields('title');

    title.dispatchEvent(new MouseEvent('pointerdown', { button: 2, bubbles: true }));
    await edit('tracks.artists.name', 'Artist One', 1);

    expect(getFields('tracks.artists.name')).toHaveLength(0);
  });

  it('submits the last edit even when the release of the pointer was never reported', async () => {
    const [title] = getFields('title');

    title.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await edit('title', 'New Title');

    expect(submit().title).toBe('New Title');
  });

  it('keeps the header buttons in place, so a click on them right after an edit works', async () => {
    const closeButton = document.querySelector('.discogs-submitter__header .is-close');

    await edit('title', 'New Title');

    expect(document.querySelector('.discogs-submitter__header .is-close')).toBe(closeButton);
  });

  it('moves the focus to the next control when the edit removes the focused field', async () => {
    getFields('tracks.artists.name')[1].focus();

    // The same artist as in the release: the artists of all tracks disappear
    await edit('tracks.artists.name', 'Artist One', 1);

    expect(document.activeElement).toBe(document.querySelectorAll('[aria-label="Add track artist"]')[1]);
  });

  it('keeps the focus in the widget when Tab moves it to a button the edit removes', async () => {
    const field = getFields('tracks.artists.name')[1];

    field.value = 'Artist One';
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelectorAll<HTMLElement>('[aria-label="Restore original track artist"]')[1].focus();
    await settle();

    expect(getFields('tracks.artists.name')).toHaveLength(0);
    expect(document.activeElement).toBe(document.querySelectorAll('[aria-label="Add track artist"]')[1]);
  });

  it('puts the cursor into the artist that was just added', async () => {
    await click('Add artist');

    expect(document.activeElement).toBe(getFields('artists.name')[1]);
  });

  it('keeps the descriptions open while several are chosen', async () => {
    const container = document.querySelector('select.is-description')!.parentElement!;
    const items = container.querySelectorAll<HTMLElement>('.discogs-submitter__select__list__item');

    container.querySelector<HTMLElement>('.discogs-submitter__select__label')!.click();
    items[0].click();
    items[1].click();

    expect(container.isConnected).toBe(true);
    expect(container.classList.contains('is-open')).toBe(true);
  });

  it('writes the day chosen in the native picker into the date field', async () => {
    const picker = document.querySelector<HTMLInputElement>('input.is-date-picker')!;

    picker.value = '2025-01-31';
    picker.dispatchEvent(new Event('change', { bubbles: true }));

    expect(getValues('released')).toEqual(['2025-01-31']);
    expect(submit().released).toBe('2025-01-31');
  });

  it('keeps a date typed without a day and a month', async () => {
    await edit('released', '2024');

    expect(getValues('released')).toEqual(['2024']);
    expect(submit().released).toBe('2024');
  });

  it('fits the artist name again while the role next to it is typed', async () => {
    await click('Add credit');

    const [role] = getFields('extraartists.role');
    const [name] = getFields('extraartists.name');

    Object.defineProperty(name, 'scrollHeight', { value: 45 });
    role.dispatchEvent(new Event('input', { bubbles: true }));

    expect(name.style.height).toBe('45px');
  });

  it('discards every edit on "restore all"', async () => {
    await edit('title', 'New Title');
    await edit('tracks.title', 'New Track', 1);
    await selectFormat('MP3');
    await click('Restore all original data');

    expect(getValues('title')).toEqual(['Album Title']);
    expect(getValues('tracks.title')).toEqual(['Track One', 'Track Two']);
    expect(document.querySelector<HTMLSelectElement>('select.is-format')!.value).toBe('WAV');
  });
});
