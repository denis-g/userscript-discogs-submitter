// @vitest-environment happy-dom
import type { ReleaseData, StoreAdapter } from '@/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

/** The restore button next to a field, if there is one. */
function getRestoreButton(field: string, index = 0): Element | null {
  return getFields(field)[index].closest('.discogs-submitter__results__field')!.querySelector('.is-restore');
}

async function restore(field: string, index = 0): Promise<void> {
  getRestoreButton(field, index)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));

  await settle();
}

function getStatus(): HTMLElement {
  return document.querySelector<HTMLElement>('.discogs-submitter__status')!;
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
    await edit('artists.name', 'Artist New', 1);
    expect(getRestoreButton('artists.name', 1)).toBeNull();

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
    const elements = Array.from(document.querySelectorAll('.discogs-submitter__content :is([role="combobox"], [role="listbox"])'));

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

  describe('a 24-bit release', () => {
    beforeEach(async () => {
      document.body.innerHTML = '';

      const widget = new Widget();

      widget.init();
      widget.open({ ...store, parse: async () => ({ ...createRelease(), is24Bit: true }) });

      await settle();
    });

    it('shows and submits "24-bit" right after the parse', () => {
      expect(getValues('formatText')).toEqual(['24-bit']);
      expect(submit().format[0].text).toBe('24-bit');
    });

    it('has the bitrate instead for MP3', async () => {
      await selectFormat('MP3');
      expect(getValues('formatText')).toEqual(['320 kbps']);

      await selectFormat('WAV');
      expect(getValues('formatText')).toEqual(['24-bit']);
    });

    it('keeps the typed text when the format changes', async () => {
      await edit('formatText', 'Remastered');
      await selectFormat('MP3');
      await selectFormat('WAV');

      expect(getValues('formatText')).toEqual(['Remastered']);
    });

    it('has no "24-bit" for a format the store sells only in 16-bit', async () => {
      document.body.innerHTML = '';

      const widget = new Widget();

      widget.init();
      widget.open({
        ...store,
        supports: { formats: ['WAV', 'FLAC', 'MP3'], formats24Bit: ['WAV'] },
        parse: async () => ({ ...createRelease(), is24Bit: true }),
      });

      await settle();
      await selectFormat('FLAC');
      expect(getValues('formatText')).toEqual(['']);

      await selectFormat('WAV');
      expect(getValues('formatText')).toEqual(['24-bit']);
    });

    it('keeps a cleared text empty when the format changes to MP3 and back', async () => {
      await edit('formatText', '');
      await selectFormat('MP3');
      expect(getValues('formatText')).toEqual(['320 kbps']);

      await selectFormat('WAV');
      expect(getValues('formatText')).toEqual(['']);
    });

    it('submits no text after the user cleared it, until "Restore all"', async () => {
      await edit('formatText', '');
      await edit('title', 'New Title');
      expect(submit().format[0].text).toBe('');

      await click('Restore all original data');
      expect(getValues('formatText')).toEqual(['24-bit']);
    });
  });

  it.each([
    ['a release artist', 'artists.name', 1],
    ['the artist of the last track', 'tracks.artists.name', 1],
    ['a credit of a track', 'tracks.extraartists.name', 2],
    ['a credit of the release', 'extraartists.name', 0],
  ])('fixes a name in the whole release from %s and restores it from there', async (_place, field, index) => {
    const getAll = () => ['artists.name', 'tracks.artists.name', 'tracks.extraartists.name', 'extraartists.name'].map(getValues);

    await openRelease(['A', 'B'], [['B'], ['B', 'C']], ['B', 'C']);
    await edit(field, 'New', index);

    expect(getAll()).toEqual([['A', 'New'], ['New', 'New', 'C'], ['New', 'C', 'New', 'C'], ['New', 'C']]);

    // Every renamed place can restore it, the others have nothing to restore
    expect(document.querySelectorAll('.discogs-submitter__results .is-restore')).toHaveLength(6);

    await restore(field, index);

    expect(document.querySelector('.discogs-submitter__results .is-restore')).toBeNull();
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
    expect(getRestoreButton('artists.name')).toBeNull();

    await edit('artists.name', 'New');
    await click('Restore original artist');

    expect(getValues('artists.name')).toEqual(['B']);
    expect(getValues('tracks.artists.name')).toEqual(['A', 'B']);
  });

  it.each<[string, () => Promise<void>, string[]]>([
    ['removed', () => click('Remove artist', 1), ['One']],
    ['renamed to a duo whose second artist is removed', async () => {
      await edit('artists.name', 'One & Two');
      await click('Remove artist', 1);
    }, ['One & Two']],
    ['added and named', async () => {
      await click('Add artist');
      await edit('artists.name', 'Three', 2);
    }, ['One', 'Two', 'Three']],
    ['joined in another way', () => edit('artists.join', '&'), ['One', 'Two']],
  ])('keeps the tracks without artists of their own when an artist of the release is %s', async (_change, change, names) => {
    await openRelease(['One', 'Two'], [['One', 'Two'], []]);
    await change();

    expect(getValues('tracks.artists.name')).toEqual([]);

    const { artists, tracks } = submit();

    expect(artists.map((artist: { name: string }) => artist.name)).toEqual(names);
    expect(tracks.map((track: { artists: unknown[] }) => track.artists)).toEqual([[], []]);
  });

  it('empties the tracks too when an artist parsed without a name is restored', async () => {
    await openRelease([''], [[''], ['']]);
    await edit('artists.name', 'New');
    await restore('artists.name');

    expect(submit().artists).toEqual([{ name: '', join: ',' }]);
  });

  describe('with a track of another artist', () => {
    /** The artists of every track on the screen, with the joins between them. */
    const getTracks = () => ['0', '1', '2'].map(index => Array.from(document.querySelectorAll<HTMLTextAreaElement>(`textarea[data-field^="tracks.artists."][data-index="${index}"]`)).map(field => field.value).join(' '));

    beforeEach(async () => {
      await openRelease(['One', 'Two'], [['One', 'Two'], ['Two', 'One'], ['One']]);
      await edit('tracks.artists.join', 'vs.', 1);
    });

    it('changes only the tracks that had the artists of the release, each in its own order', async () => {
      await click('Remove artist', 1);
      await click('Add artist');
      await edit('artists.name', 'Three', 1);

      expect(getTracks()).toEqual(['One , Three', 'One , Three', 'One']);
    });

    it('puts the next name of a cleared artist in the place of the old one', async () => {
      await edit('artists.name', '', 1);
      await edit('artists.name', 'New', 1);

      expect(getTracks()).toEqual(['One , New', 'New vs. One', 'One']);
    });

    it('changes a join in the tracks that had the one of the release', async () => {
      await edit('artists.join', '&');
      expect(getTracks()).toEqual(['One & Two', 'Two vs. One', 'One']);

      await edit('tracks.artists.join', 'feat.');
      await edit('artists.join', 'x');
      expect(getTracks()).toEqual(['One feat. Two', 'Two vs. One', 'One']);
      // The second track has the join after its last artist
      expect(submit().tracks[1].artists[1]).toEqual({ name: 'One', join: 'x' });
    });

    it('leaves no join after the artist that becomes the last one', async () => {
      // The last track keeps another artist, so every track submits its own
      await openRelease(['One', 'Two'], [['One', 'Two'], ['Three']]);
      await edit('artists.join', '&');
      await click('Remove artist', 1);

      const { artists, tracks } = submit();

      expect(artists).toEqual([{ name: 'One', join: ',' }]);
      expect(tracks[0].artists).toEqual([{ name: 'One', join: ',' }]);
    });

    it('keeps an artist whose name is cleared in a track that stops following the release', async () => {
      await click('Add artist');
      await edit('artists.name', 'Three', 2);
      await edit('tracks.artists.name', '', 2);
      await click('Remove track artist');
      await edit('tracks.artists.name', 'New', 1);

      expect(getTracks()).toEqual(['Two , New', 'Two vs. One , New', 'One']);
    });

    it('leaves no nameless artist in a track that stops following the release', async () => {
      await click('Add artist');
      await click('Remove track artist');
      await edit('artists.name', 'Three', 2);

      expect(getTracks()).toEqual(['Two', 'Two vs. One , Three', 'One']);
    });

    it('leaves a track alone after an artist was added in it, but renames it with the others', async () => {
      await click('Add track artist');
      await click('Add artist');
      await edit('artists.name', 'Three', 2);
      expect(getTracks()).toEqual(['One , Two , ', 'Two vs. One , Three', 'One']);

      await edit('tracks.artists.name', 'New');
      expect(getValues('artists.name')).toEqual(['New', 'Two', 'Three']);
      expect(getTracks()).toEqual(['New , Two , ', 'Two vs. New , Three', 'New']);

      await restore('artists.name');
      expect(getTracks()).toEqual(['One , Two , ', 'Two vs. One , Three', 'One']);
    });

    it('lets a track follow the release again only after "restore all"', async () => {
      await click('Remove track artist', 1);
      await click('Remove artist', 0);
      expect(getTracks()).toEqual(['One', 'Two', 'One']);

      await click('Restore all original data');
      expect(getTracks()).toEqual(['One , Two', 'Two , One', 'One']);

      await click('Remove artist', 0);
      expect(getTracks()).toEqual(['Two', 'Two', 'One']);
    });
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
    document.querySelectorAll<HTMLElement>('[aria-label="Remove track artist"]')[1].focus();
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

  describe('role of a credit', () => {
    /** The triggers of the role lists: the ones of the tracks first, then the ones of the release. */
    function getRoles(): HTMLElement[] {
      return Array.from(document.querySelectorAll<HTMLElement>('[role="combobox"][aria-label$="redit role"]'));
    }

    function getRoleNames(): string[] {
      return getRoles().map(role => role.textContent!.trim());
    }

    function getOptions(role: HTMLElement): HTMLElement[] {
      return Array.from(role.parentElement!.querySelectorAll<HTMLElement>('[role="option"]'));
    }

    /** Checks the unchecked roles and unchecks the checked ones. */
    async function toggle(role: HTMLElement, ...names: string[]): Promise<void> {
      role.click();

      for (const name of names) {
        getOptions(role).find(option => option.dataset.value === name)!.click();

        await settle();
      }

      role.click();
    }

    it('submits the roles chosen for a track and for the release and restores the parsed ones', async () => {
      await openRelease(['One'], [['One']], ['Two']);
      expect(getRoleNames()).toEqual(['Remix', 'Remix']);

      await toggle(getRoles()[0], 'Remix', 'Producer');
      await toggle(getRoles()[1], 'Remix', 'Mastered By');
      expect(getRoleNames()).toEqual(['Producer', 'Mastered By']);

      const { extraartists, tracks } = submit();

      expect([tracks[0].extraartists[0].role, extraartists[0].role]).toEqual(['Producer', 'Mastered By']);

      await click('Restore all original data');
      expect(getRoleNames()).toEqual(['Remix', 'Remix']);
    });

    it('submits several roles of one credit, separated by a comma', async () => {
      await openRelease(['One'], [['One']], ['Two']);
      await toggle(getRoles()[1], 'Producer', 'Mastered By', 'Remix');

      expect(submit().extraartists).toEqual([{ name: 'Two', role: 'Mastered By, Producer' }]);
    });

    it('starts without a role in an added credit, with the focus on its list', async () => {
      await click('Add credit');

      const [role] = getRoles();

      expect(document.activeElement).toBe(role);
      expect(submit().extraartists?.[0]?.role ?? '').toBe('');

      role.click();
      expect(getOptions(role).filter(option => option.getAttribute('aria-selected') === 'true')).toEqual([]);
    });

    it('moves the roles up with their artists when a credit is removed', async () => {
      await openRelease(['One'], [['One']], ['Two', 'Three']);
      await toggle(getRoles()[3], 'Remix', 'Producer');
      await click('Remove credit');

      expect(getValues('extraartists.name')).toEqual(['Three']);
      expect(getRoleNames()).toEqual(['Remix', 'Remix', 'Producer']);
    });

    it('moves the focus from the restore button of a credit to the name, not to the role', async () => {
      await openRelease(['One'], [['One']], ['Two']);
      await edit('extraartists.name', 'New');
      await restore('extraartists.name');

      expect(document.activeElement).toBe(getFields('extraartists.name')[0]);
    });
  });

  it('offers no restore for an untouched release', () => {
    expect(document.querySelector('.discogs-submitter__results .is-restore')).toBeNull();
  });

  it.each([
    ['title', 'New Title'],
    ['number', 'CAT001'],
    ['tracks.title', 'New Track'],
  ])('offers to restore %s only while it differs from the parsed value', async (field, value) => {
    const [parsed] = getValues(field);

    await edit(field, value);
    expect(getRestoreButton(field)).not.toBeNull();

    await restore(field);
    expect(getValues(field)[0]).toBe(parsed);
    expect(getRestoreButton(field)).toBeNull();
  });

  it('offers to restore a changed country', async () => {
    const getCountry = () => document.querySelector<HTMLSelectElement>('select.is-country')!;
    const parsed = getCountry().value;

    getCountry().value = 'Germany';
    getCountry().dispatchEvent(new Event('change', { bubbles: true }));
    await click('Restore original country');

    expect(getCountry().value).toBe(parsed);
    expect(document.querySelector('[aria-label="Restore original country"]')).toBeNull();
  });

  it('offers no restore for a catalog number that was never parsed and is cleared again', async () => {
    await edit('number', 'CAT001');
    await edit('number', '');

    expect(getValues('number')).toEqual(['none']);
    expect(getRestoreButton('number')).toBeNull();
  });

  it('moves the focus from the used restore button to its field', async () => {
    await edit('artists.name', 'Artist New');

    const button = getRestoreButton('artists.name') as SVGElement;

    button.focus();
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    expect(document.activeElement).toBe(getFields('artists.name')[0]);
  });

  it('types nothing into the restored field while the key of the button is still held', async () => {
    await edit('artists.name', 'Artist New');

    const press = (isRepeat: boolean) => {
      const event = new KeyboardEvent('keydown', { key: ' ', repeat: isRepeat, bubbles: true, cancelable: true });

      document.activeElement!.dispatchEvent(event);

      return event;
    };

    (getRestoreButton('artists.name') as SVGElement).focus();
    press(false);

    expect(document.activeElement).toBe(getFields('artists.name')[0]);
    expect(press(true).defaultPrevented).toBe(true);
    // The next press is typing
    expect(press(false).defaultPrevented).toBe(false);
    expect(press(true).defaultPrevented).toBe(false);
  });

  it('counts the empty fields in the status until they are filled', async () => {
    expect(getStatus().textContent).toContain('Ready to submit');

    await edit('label', '  ');
    await edit('tracks.title', '', 1);
    expect(getValues('label')).toEqual(['']);
    expect(getStatus().textContent).toContain('Empty fields to check: 2');
    expect(getStatus().classList.contains('is-warning')).toBe(true);
    expect(getStatus().querySelector('.is-debug')!.hasAttribute('hidden')).toBe(false);

    await edit('label', 'Label Name');
    expect(getStatus().textContent).toContain('Empty fields to check: 1');

    await click('Restore all original data');
    expect(getStatus().textContent).toContain('Ready to submit');
    expect(getStatus().classList.contains('is-success')).toBe(true);
  });

  it('counts the titles of the release and of a track the store did not give right after the parse', async () => {
    document.body.innerHTML = '';

    const widget = new Widget();
    const release = createRelease();

    release.title = '';
    release.tracks[1].title = '';

    widget.init();
    widget.open({ ...store, parse: async () => release });
    await settle();

    expect(getStatus().textContent).toContain('Empty fields to check: 2');
  });

  it('fits the fields to their text and borders again when the widget gets another width', async () => {
    let resize = (): void => {};

    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) {
        resize = callback;
      }

      observe(): void {}
    });
    document.body.innerHTML = '';

    const widget = new Widget();

    widget.init();
    widget.open(store);
    await settle();

    // The narrower field needs two lines: 30 of text and 2 of borders
    const [title] = getFields('title');

    Object.defineProperties(title, {
      scrollHeight: { value: 30 },
      clientHeight: { value: 22 },
      offsetHeight: { value: 24 },
    });
    Object.defineProperty(document.querySelector('.discogs-submitter__content'), 'offsetWidth', { value: 300 });
    resize();

    expect(title.style.height).toBe('32px');

    vi.unstubAllGlobals();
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
