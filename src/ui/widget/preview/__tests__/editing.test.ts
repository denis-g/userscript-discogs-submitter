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

describe('preview editing', () => {
  beforeEach(async () => {
    (globalThis as any).unsafeWindow = window;
    document.body.innerHTML = '';

    const widget = new Widget();

    await widget.init();

    widget.open(store);

    await settle();
  });

  afterEach(() => {
    delete (globalThis as any).unsafeWindow;
  });

  it('keeps an edited title and restores the parsed one', async () => {
    await edit('title', 'New Title');
    expect(getValues('title')).toEqual(['New Title']);

    await click('Restore original title');
    expect(getValues('title')).toEqual(['Album Title']);
  });

  it('renames a release artist only on the tracks that had the same name, and restores both', async () => {
    await edit('artists.name', 'Artist New');
    expect(getValues('tracks.artists.name')).toEqual(['Artist New', 'Artist Two']);

    await click('Restore original artist');
    expect(getValues('artists.name')).toEqual(['Artist One']);
    expect(getValues('tracks.artists.name')).toEqual(['Artist One', 'Artist Two']);
  });

  it('adds a blank release artist without a restore button and removes it', async () => {
    await click('Add artist');
    expect(getValues('artists.name')).toEqual(['Artist One', '']);
    expect(document.querySelectorAll('[aria-label="Restore original artist"]')).toHaveLength(1);

    await click('Remove artist', 1);
    expect(getValues('artists.name')).toEqual(['Artist One']);
    expect(document.querySelector('[aria-label="Remove artist"]')).toBeNull();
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
