// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { AboutController } from '..';

function getButton(): SVGElement {
  return document.querySelector<SVGElement>('[role="button"][aria-label="About"]')!;
}

function getCard(): HTMLElement {
  return document.getElementById(getButton().getAttribute('aria-controls')!)!;
}

/** Tells whether the card is open; the button has to say the same. */
function isOpen(): boolean {
  const isShown = !getCard().hidden;

  expect(getButton().getAttribute('aria-expanded')).toBe(String(isShown));

  return isShown;
}

/** An `<svg>` has no `click()`. */
function click(target: Element): void {
  target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}

function press(target: Element, key: string): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

describe('about card', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="slot"></div><div id="outside" tabindex="0"></div>';

    void new AboutController(document.getElementById('slot')!);
  });

  it('opens and closes with the button, by mouse and by keyboard', () => {
    expect(isOpen()).toBe(false);

    click(getButton());
    expect(isOpen()).toBe(true);

    click(getButton());
    expect(isOpen()).toBe(false);

    press(getButton(), 'Enter');
    expect(isOpen()).toBe(true);
  });

  it('closes with Escape inside the card and gives the focus back to the button', () => {
    click(getButton());

    const link = getCard().querySelector('a')!;

    link.focus();
    press(link, 'Escape');

    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(getButton());
  });

  it('closes on a click outside, not on one inside', () => {
    click(getButton());
    click(getCard());
    expect(isOpen()).toBe(true);

    click(document.getElementById('outside')!);
    expect(isOpen()).toBe(false);
  });

  it('closes when the focus moves out of it, not when the window loses the focus', () => {
    click(getButton());

    const link = getCard().querySelector('a')!;

    link.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: getButton() }));
    link.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    expect(isOpen()).toBe(true);

    link.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.getElementById('outside') }));
    expect(isOpen()).toBe(false);
  });
});
