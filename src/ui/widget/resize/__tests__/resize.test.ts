// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Widget } from '@/ui/widget';

describe('widget size', () => {
  let saved: Record<string, unknown>;

  /** Starts the widget as on a new page. */
  function restart(): void {
    document.body.innerHTML = '';
    new Widget().init();
  }

  function resizeWindow(width: number, height: number): void {
    vi.stubGlobal('innerWidth', width);
    vi.stubGlobal('innerHeight', height);
    window.dispatchEvent(new Event('resize'));
  }

  function getHandle(): HTMLElement {
    return document.querySelector<HTMLElement>('.discogs-submitter [role="separator"]')!;
  }

  function getSize(dimension: 'width' | 'height'): string {
    return document.querySelector<HTMLElement>('.discogs-submitter')!.style.getPropertyValue(`--ds-panel-${dimension}`);
  }

  function dock(side: string): void {
    document.querySelector<HTMLElement>(`.discogs-submitter__header [role="option"][data-value="${side}"]`)!.click();
  }

  function point(type: string, clientX: number, clientY = 0): void {
    getHandle().dispatchEvent(new PointerEvent(type, { clientX, clientY, buttons: 1, isPrimary: true, pointerId: 1 }));
  }

  function drag(fromX: number, toX: number, fromY = 0, toY = 0): void {
    point('pointerdown', fromX, fromY);
    point('pointermove', toX, toY);
    point('pointerup', toX, toY);
  }

  /** Presses a key on the handle and tells whether the store's page got it. */
  function press(key: string, modifiers: KeyboardEventInit = {}): boolean {
    const onPageKeydown = vi.fn();

    document.addEventListener('keydown', onPageKeydown);
    getHandle().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...modifiers }));
    document.removeEventListener('keydown', onPageKeydown);

    return onPageKeydown.mock.calls.length > 0;
  }

  beforeEach(() => {
    saved = {};

    vi.stubGlobal('unsafeWindow', window);
    vi.stubGlobal('GM_getValue', (name: string) => saved[name]);
    vi.stubGlobal('GM_setValue', (name: string, value: unknown) => {
      saved[name] = value;
    });
    HTMLElement.prototype.setPointerCapture = () => {};

    resizeWindow(1500, 1000);
    restart();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps the width and the height apart, also on the next start', () => {
    expect([getSize('width'), getSize('height')]).toEqual(['580px', '500px']);

    drag(900, 800);
    dock('bottom');
    drag(0, 0, 500, 450);
    restart();

    expect([getSize('width'), getSize('height')]).toEqual(['680px', '550px']);
    expect(saved).toMatchObject({ 'panel-width': 680, 'panel-height': 550 });
  });

  it.each([
    ['right', 'ArrowLeft', 'ArrowRight', 'width', 'vertical', 580],
    ['left', 'ArrowRight', 'ArrowLeft', 'width', 'vertical', 580],
    ['bottom', 'ArrowUp', 'ArrowDown', 'height', 'horizontal', 500],
  ] as const)('moves the edge of the %s side in the direction of the arrow', (side, enlarge, reduce, dimension, orientation, size) => {
    dock(side);

    expect(press(enlarge)).toBe(false);
    expect(getSize(dimension)).toBe(`${size + 20}px`);
    expect(getHandle().getAttribute('aria-valuenow')).toBe(String(size + 20));
    expect(getHandle().getAttribute('aria-orientation')).toBe(orientation);
    expect(saved[`panel-${dimension}`]).toBe(size + 20);

    press(reduce);
    press(reduce);
    expect(getSize(dimension)).toBe(`${size - 20}px`);
  });

  it('leaves the other keys to the page and the browser', () => {
    expect(press('ArrowUp')).toBe(true);
    expect(press('ArrowLeft', { altKey: true })).toBe(true);
    expect(getSize('width')).toBe('580px');
  });

  it('stays between the minimum and 90% of the window', () => {
    drag(900, -5000);
    expect(getSize('width')).toBe('1350px');

    drag(100, 5000);
    expect(getSize('width')).toBe('480px');

    // 90% wins when it is below the minimum
    resizeWindow(500, 1000);
    expect(getSize('width')).toBe('450px');
  });

  it('gets the saved size back after a smaller window', () => {
    drag(900, 480);
    expect(getSize('width')).toBe('1000px');

    resizeWindow(1000, 1000);
    expect(getSize('width')).toBe('900px');

    // A click on the limited edge and an arrow that cannot move it are no new size
    drag(100, 100);
    press('ArrowLeft');
    resizeWindow(1500, 1000);
    expect(getSize('width')).toBe('1000px');
  });

  it('gives the default back on a double click, half of the height in any window', () => {
    dock('bottom');
    drag(0, 0, 500, 300);
    getHandle().dispatchEvent(new MouseEvent('dblclick'));

    expect(getSize('height')).toBe('500px');

    restart();
    resizeWindow(1500, 800);

    expect(getSize('height')).toBe('400px');
  });

  it('saves nothing for a click and for a cancelled drag', () => {
    drag(900, 900);

    point('pointerdown', 900);
    point('pointermove', 700);
    expect(getSize('width')).toBe('780px');

    point('pointercancel', 700);
    expect(getSize('width')).toBe('580px');
    expect(saved).not.toHaveProperty('panel-width');
  });

  it('keeps the size of a drag whose release was lost and leaves the edge alone from then on', () => {
    const move = (clientX: number, buttons: number) => getHandle().dispatchEvent(new PointerEvent('pointermove', { clientX, buttons, isPrimary: true, pointerId: 1 }));

    point('pointerdown', 900);
    point('pointermove', 800);
    move(700, 0);
    expect(saved['panel-width']).toBe(680);

    // The right button
    move(600, 2);
    expect(getSize('width')).toBe('680px');
  });

  it.each(['wide', -5, 0, Number.NaN, null, { width: 700 }])('starts with the default size when the saved one is %s', (value) => {
    saved = { 'panel-width': value };
    restart();

    expect(getSize('width')).toBe('580px');
  });

  it.each([
    ['a drag', () => point('pointerdown', 900)],
    ['an arrow', () => press('ArrowLeft')],
    ['a change of the window', () => resizeWindow(1500, 700)],
  ])('closes an open list at the start of %s', (_change, change) => {
    const trigger = document.querySelector<HTMLElement>('.discogs-submitter__header [role="combobox"]')!;

    trigger.click();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    change();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes a list that was opened right from another one', () => {
    const [first, second] = document.querySelectorAll<HTMLElement>('.discogs-submitter__header [role="combobox"]');

    first.click();
    second.click();
    expect(second.getAttribute('aria-expanded')).toBe('true');

    point('pointerdown', 900);
    expect(second.getAttribute('aria-expanded')).toBe('false');
  });
});
