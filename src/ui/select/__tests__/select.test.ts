// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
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

describe('select', () => {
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

    it('chooses the first match on Enter and nothing without a match', () => {
      const { select, search } = openCountries();
      const pressEnter = () => search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

      find(search, 'atlantis');
      pressEnter();
      expect(isOpen()).toBe(true);

      find(search, 'gui');
      pressEnter();
      expect(select.value).toBe('Papua New Guinea');
      expect(isOpen()).toBe(false);
    });

    it('moves with the arrows over the matches only and leaves Space to the query', () => {
      const { select, search } = openCountries();

      find(search, 'gui');
      expect(getActiveValue(search)).toBe('Papua New Guinea');
      expect(press(search, ' ').defaultPrevented).toBe(false);

      press(search, 'ArrowDown');
      expect(getActiveValue(search)).toBe('Guinea');

      press(search, 'ArrowUp');
      press(search, 'ArrowUp');
      expect(getActiveValue(search)).toBe('Papua New Guinea');

      press(search, 'ArrowDown');
      press(search, 'Enter');
      expect(select.value).toBe('Guinea');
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
