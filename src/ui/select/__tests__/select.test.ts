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

    label.click();
    expect(isOpen()).toBe(true);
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
});
