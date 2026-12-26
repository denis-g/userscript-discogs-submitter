// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Select } from '..';

function createSelect(): HTMLSelectElement {
  document.body.innerHTML = '<div><select><option value="WAV" selected>WAV</option><option value="FLAC">FLAC</option></select></div>';

  const select = document.querySelector('select')!;

  Select.init(select);

  return select;
}

function isOpen(): boolean {
  return document.querySelector('.discogs-submitter__select')!.classList.contains('is-open');
}

function getLabel(): HTMLElement {
  return document.querySelector<HTMLElement>('.discogs-submitter__select__label')!;
}

function press(element: HTMLElement, key: string, options: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });

  element.dispatchEvent(event);

  return event;
}

/** Returns the value of the option a screen reader announces as the active one. */
function getActiveValue(focused: HTMLElement): string | undefined {
  return document.getElementById(focused.getAttribute('aria-activedescendant') ?? '')?.dataset.value;
}

/** Sets a size happy-dom does not compute: it has no layout. */
function setSize(element: HTMLElement, name: 'clientWidth' | 'offsetWidth', getSize: () => number): void {
  Object.defineProperty(element, name, { configurable: true, get: getSize });
}

describe('select', () => {
  beforeEach(() => {
    setSize(document.documentElement, 'clientWidth', () => 1000);
  });

  afterEach(() => {
    vi.restoreAllMocks();

    document.body.innerHTML = '';
  });

  it('leaves no document listener behind when the preview is rendered again and again', async () => {
    const add = vi.spyOn(document, 'addEventListener');

    for (let index = 0; index < 10; index++) {
      createSelect();
    }

    await Promise.resolve();

    expect(add.mock.calls.filter(([type]) => type === 'click')).toHaveLength(0);
  });

  it('drops the listener of a dropdown that was removed while open', () => {
    createSelect();

    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');

    document.querySelector<HTMLElement>('.discogs-submitter__select__label')!.click();
    document.body.innerHTML = '';
    document.body.click();

    expect(add).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith(...add.mock.calls[0]);
  });

  it('closes on a click outside and can be opened again', async () => {
    createSelect();

    await Promise.resolve();

    const label = document.querySelector<HTMLElement>('.discogs-submitter__select__label')!;

    label.click();
    expect(isOpen()).toBe(true);

    document.body.click();
    expect(isOpen()).toBe(false);
    // Tab must not stop in the closed list, which stays visible until its transition ends
    expect(document.querySelector('.discogs-submitter__select__list')!.hasAttribute('inert')).toBe(true);

    label.click();
    expect(isOpen()).toBe(true);
    expect(document.querySelector('.discogs-submitter__select__list')!.hasAttribute('inert')).toBe(false);
  });

  it('is usable right after init and reports a chosen option once', () => {
    const select = createSelect();
    const onChange = vi.fn();

    select.addEventListener('change', onChange);

    const items = document.querySelectorAll<HTMLElement>('.discogs-submitter__select__list__item');

    expect(Array.from(items, item => item.dataset.value)).toEqual(['WAV', 'FLAC']);

    document.querySelector<HTMLElement>('.discogs-submitter__select__label')!.click();
    items[1].click();

    expect(select.value).toBe('FLAC');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(isOpen()).toBe(false);
  });

  it('gives the trigger and the list the name of the select', () => {
    document.body.innerHTML = '<div><select aria-label="File format"><option value="WAV">WAV</option></select></div>';

    Select.init(document.querySelector('select')!);

    expect(getLabel().getAttribute('aria-label')).toBe('File format');
    expect(document.querySelector('[role="listbox"]')!.getAttribute('aria-label')).toBe('File format');
  });

  it.each([
    ['downward when the list fits below', { trigger: 110, upward: false, maxHeight: '' }],
    ['upward when it fits only above', { trigger: 350, upward: true, maxHeight: '' }],
    ['downward and shorter when there is more room below, but not enough', { trigger: 230, upward: false, maxHeight: '138px' }],
  ])('opens %s of the scroll area around it', (_case, { trigger, upward, maxHeight }) => {
    createSelect();

    const area = document.querySelector<HTMLElement>('body > div')!;
    const container = document.querySelector<HTMLElement>('.discogs-submitter__select')!;
    const list = document.querySelector<HTMLElement>('.discogs-submitter__select__list')!;

    // An area from 100 to 400 in a window that is much higher; the trigger is 24 high, the list 200
    area.style.overflowY = 'auto';
    vi.spyOn(area, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 100, 300, 300));
    vi.spyOn(container, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, trigger, 100, 24));
    Object.defineProperty(list, 'offsetTop', { value: 24 });
    Object.defineProperty(list, 'offsetHeight', { value: 200 });

    getLabel().click();

    expect(container.classList.contains('is-upward')).toBe(upward);
    expect(list.style.maxHeight).toBe(maxHeight);
  });

  // The content of the area goes from 50 to 335: the scrollbar takes 15 of its 300
  it.each([
    ['at the trigger when it fits', { trigger: 60, width: 200, left: '', maxWidth: '' }],
    ['more to the left near the right edge', { trigger: 250, width: 200, left: '-123px', maxWidth: '' }],
    ['no wider than the area', { trigger: 250, width: 400, left: '-192px', maxWidth: '269px' }],
  ])('puts the list %s', (_case, { trigger, width, left, maxWidth }) => {
    createSelect();

    const area = document.querySelector<HTMLElement>('body > div')!;
    const container = document.querySelector<HTMLElement>('.discogs-submitter__select')!;
    const list = document.querySelector<HTMLElement>('.discogs-submitter__select__list')!;

    area.style.overflowY = 'auto';
    vi.spyOn(area, 'getBoundingClientRect').mockReturnValue(new DOMRect(50, 0, 300, 300));
    setSize(area, 'clientWidth', () => 285);
    vi.spyOn(container, 'getBoundingClientRect').mockReturnValue(new DOMRect(trigger, 0, 100, 24));
    setSize(list, 'offsetWidth', () => Math.min(width, Number.parseInt(list.style.maxWidth || '1000')));

    getLabel().click();

    expect(list.style.left).toBe(left);
    expect(list.style.maxWidth).toBe(maxWidth);
  });

  it('is not limited by an area that does not cut off the absolute column around it', () => {
    document.body.innerHTML = '<section style="position: static; overflow-y: auto"><div style="position: absolute; overflow-y: visible"><select><option>WAV</option></select></div></section>';
    Select.init(document.querySelector('select')!);

    const area = document.querySelector('section')!;
    const list = document.querySelector<HTMLElement>('.discogs-submitter__select__list')!;

    vi.spyOn(area, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 300));
    setSize(area, 'clientWidth', () => 100);
    setSize(list, 'offsetWidth', () => 200);

    getLabel().click();

    expect(list.style.left).toBe('');
    expect(list.style.maxWidth).toBe('');
  });

  describe('shared list', () => {
    function toOptions(choices: string[]): string {
      return choices.map(choice => `<option value="${choice}" selected>${choice}</option>`).join('');
    }

    function createShared(...choices: string[]): HTMLSelectElement {
      document.body.innerHTML = `<div><select multiple>${toOptions(choices)}</select></div>`;

      const select = document.querySelector('select')!;

      Select.init(select, ['Artwork', 'Producer', 'Remix']);

      return select;
    }

    function getItems(): { all: (string | undefined)[]; selected: (string | undefined)[] } {
      const items = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'));

      return {
        all: items.map(item => item.dataset.value),
        selected: items.filter(item => item.classList.contains('is-selected')).map(item => item.dataset.value),
      };
    }

    it('adds nothing to the page until it opens: a release has hundreds of these selects', () => {
      createShared('Producer');

      expect(getLabel().textContent).toContain('Producer');
      expect(getItems().all).toEqual([]);
    });

    it.each([
      ['the choices first', ['Remix', 'Producer'], ['Remix', 'Producer', 'Artwork'], ['Remix', 'Producer']],
      ['a choice that the list does not have', ['Producer', 'Engineer'], ['Producer', 'Engineer', 'Artwork', 'Remix'], ['Producer', 'Engineer']],
      ['nothing as chosen without a choice', [], ['Artwork', 'Producer', 'Remix'], []],
    ])('shows %s', (_case, choices, all, selected) => {
      const select = createShared(...choices);

      getLabel().click();

      expect(getItems()).toEqual({ all, selected });
      expect(Array.from(select.selectedOptions, option => option.value)).toEqual(selected);
    });

    it('takes over a choice that the opened list does not have', () => {
      const select = createShared('Producer');
      const next = document.createElement('select');

      getLabel().click();
      document.body.click();

      next.multiple = true;
      next.innerHTML = toOptions(['Engineer']);
      Select.sync(document.querySelector('.discogs-submitter__select')!, next);

      expect(select.value).toBe('Engineer');
      expect(getLabel().textContent).toContain('Engineer');

      getLabel().click();
      expect(getItems()).toEqual({ all: ['Engineer', 'Artwork', 'Producer', 'Remix'], selected: ['Engineer'] });
    });
  });

  describe('keyboard', () => {
    it('opens on the selected option, moves with the arrows and chooses on Enter', () => {
      const select = createSelect();
      const label = getLabel();

      press(label, 'ArrowDown');
      expect(isOpen()).toBe(true);
      expect(getActiveValue(label)).toBe('WAV');

      press(label, 'ArrowDown');
      press(label, 'ArrowDown');
      expect(getActiveValue(label)).toBe('FLAC');

      press(label, 'ArrowUp');
      expect(getActiveValue(label)).toBe('WAV');

      press(label, 'ArrowDown');
      press(label, 'Enter');
      expect(select.value).toBe('FLAC');
      expect(isOpen()).toBe(false);
      expect(label.hasAttribute('aria-activedescendant')).toBe(false);
    });

    it('keeps a multiple list open while Space chooses several options', () => {
      document.body.innerHTML = '<div><select multiple><option value="EP">EP</option><option value="Album">Album</option></select></div>';

      const select = document.querySelector('select')!;

      Select.init(select);

      const label = getLabel();

      for (const key of ['ArrowDown', ' ', 'ArrowDown', ' ']) {
        press(label, key);
      }

      expect(Array.from(select.selectedOptions, option => option.value)).toEqual(['EP', 'Album']);
      expect(isOpen()).toBe(true);

      press(label, 'Escape');
      expect(isOpen()).toBe(false);
    });

    it('shows an empty checkbox at an option that is not chosen and a checked one after the choice', () => {
      document.body.innerHTML = '<div><select multiple><option value="EP" selected>EP</option><option value="Album">Album</option></select></div>';

      Select.init(document.querySelector('select')!);

      const getIcons = (): (string | null)[] => Array.from(document.querySelectorAll('.discogs-submitter__checkbox use'), icon => icon.getAttribute('href'));

      expect(getIcons()).toEqual(['#ds-icon-square-check', '#ds-icon-square']);

      document.querySelectorAll<HTMLElement>('.discogs-submitter__select__list__item').forEach(item => item.click());

      expect(getIcons()).toEqual(['#ds-icon-square', '#ds-icon-square-check']);
    });

    it('names and shows the choice on a trigger that has only an icon', () => {
      document.body.innerHTML = '<div><select aria-label="Theme"><option value="light" data-icon="sun">Light</option><option value="dark" data-icon="moon">Dark</option></select></div>';

      Select.init(document.querySelector('select')!);

      const label = getLabel();
      const getIcon = (): string | null | undefined => label.querySelector('use')?.getAttribute('href');

      expect([label.getAttribute('aria-label'), getIcon()]).toEqual(['Theme: Light', '#ds-icon-sun']);

      label.querySelector('svg')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(isOpen()).toBe(true);

      const items = Array.from(document.querySelectorAll<HTMLElement>('.discogs-submitter__select__list__item'));

      expect(items.map(item => item.getAttribute('aria-label'))).toEqual(['Light', 'Dark']);

      items[1].click();
      expect([label.getAttribute('aria-label'), getIcon()]).toEqual(['Theme: Dark', '#ds-icon-moon']);
    });

    it('does not open and close the list again and again while a key is held', () => {
      createSelect();

      press(getLabel(), 'Enter');
      press(getLabel(), 'Enter', { repeat: true });

      expect(isOpen()).toBe(true);
    });

    it('closes the list when Tab leaves it', () => {
      createSelect();

      press(getLabel(), 'ArrowDown');

      expect(press(getLabel(), 'Tab').defaultPrevented).toBe(false);
      expect(isOpen()).toBe(false);
    });

    it('gives every option on the page its own ID', () => {
      document.body.innerHTML = `<div>${'<select><option>WAV</option><option>FLAC</option></select>'.repeat(2)}</div>`;
      document.querySelectorAll('select').forEach(select => Select.init(select));

      const ids = Array.from(document.querySelectorAll('[role="option"]'), option => option.id);

      expect(ids.every(Boolean)).toBe(true);
      expect(new Set(ids).size).toBe(4);
    });
  });

  describe('search', () => {
    function openCountries(): { select: HTMLSelectElement; search: HTMLInputElement } {
      document.body.innerHTML = `<div><select data-search="Search...">${
        ['Australia', 'US', 'Curaçao', 'Papua New Guinea', 'Guinea'].map(name => `<option value="${name}">${name}</option>`).join('')
      }</select></div>`;

      const select = document.querySelector('select')!;

      Select.init(select);

      document.querySelector<HTMLElement>('.discogs-submitter__select__label')!.click();

      return { select, search: document.querySelector<HTMLInputElement>('.discogs-submitter__select__search')! };
    }

    function find(search: HTMLInputElement, query: string): string[] {
      search.value = query;
      search.dispatchEvent(new Event('input', { bubbles: true }));

      return Array.from(document.querySelectorAll<HTMLElement>('.discogs-submitter__select__list__item'))
        .filter(item => !item.hidden)
        .map(item => item.dataset.value!);
    }

    it('takes the focus and finds by the start of any word without case and accents', () => {
      const { search } = openCountries();

      expect(document.activeElement).toBe(search);
      expect(find(search, 'us')).toEqual(['US']);
      expect(find(search, 'curacao')).toEqual(['Curaçao']);
      expect(find(search, 'GUI')).toEqual(['Papua New Guinea', 'Guinea']);
      expect(find(search, 'new gui')).toEqual(['Papua New Guinea']);
      expect(find(search, '')).toHaveLength(5);
    });

    it('chooses on Enter the match that starts with the query, else the first one, and nothing without a match', () => {
      const { select, search } = openCountries();
      const pressEnter = () => search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

      find(search, 'atlantis');
      pressEnter();
      expect(isOpen()).toBe(true);

      find(search, 'gui');
      pressEnter();
      expect(select.value).toBe('Guinea');
      expect(isOpen()).toBe(false);

      getLabel().click();
      find(search, 'new');
      pressEnter();
      expect(select.value).toBe('Papua New Guinea');
    });

    it('moves with the arrows over the matches only and leaves Space to the query', () => {
      const { select, search } = openCountries();

      find(search, 'gui');
      expect(getActiveValue(search)).toBe('Guinea');
      expect(press(search, ' ').defaultPrevented).toBe(false);

      press(search, 'ArrowUp');
      expect(getActiveValue(search)).toBe('Papua New Guinea');

      press(search, 'ArrowDown');
      press(search, 'ArrowDown');
      expect(getActiveValue(search)).toBe('Guinea');

      press(search, 'ArrowUp');
      press(search, 'Enter');
      expect(select.value).toBe('Papua New Guinea');
      expect(isOpen()).toBe(false);
    });

    it('closes on Escape, gives the focus back and forgets the query', () => {
      const { search } = openCountries();

      find(search, 'gui');
      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

      expect(isOpen()).toBe(false);
      expect(document.activeElement).toBe(document.querySelector('.discogs-submitter__select__label'));
      expect(document.querySelectorAll('.discogs-submitter__select__list__item[hidden]')).toHaveLength(0);
    });
  });
});
