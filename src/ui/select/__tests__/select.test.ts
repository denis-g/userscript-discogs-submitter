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
