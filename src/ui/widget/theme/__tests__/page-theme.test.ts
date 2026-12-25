// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectPageTheme } from '../page-theme';

/** Adds an element of the given size; happy-dom has no layout of its own. */
function addBox(parent: Element, style: string, width = window.innerWidth, height = window.innerHeight): HTMLElement {
  const box = document.createElement('div');

  box.setAttribute('style', style);
  box.getBoundingClientRect = () => new DOMRect(0, 0, width, height);
  parent.appendChild(box);

  return box;
}

describe('page theme', () => {
  afterEach(() => {
    vi.restoreAllMocks();

    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
    document.documentElement.removeAttribute('style');
  });

  it.each([
    ['rgb(69, 78, 83)', 'dark'],
    ['rgb(230, 230, 230)', 'light'],
    ['rgba(0, 0, 0, 0.95)', 'dark'],
    ['rgba(0, 0, 0, 0.8)', null],
    ['rgba(0, 0, 0, 0)', null],
  ])('takes a page with the background %s for %s', (color, theme) => {
    document.body.style.backgroundColor = color;

    expect(detectPageTheme()).toBe(theme);
  });

  it('believes the background more than the theme the page declares', () => {
    document.head.innerHTML = '<meta name="color-scheme" content="dark">';
    document.body.style.backgroundColor = 'rgb(255, 255, 255)';

    expect(detectPageTheme()).toBe('light');
  });

  it.each([
    ['dark', 'dark'],
    ['light', 'light'],
    ['light dark', null],
  ])('takes a page without a background that declares "%s" for %s', (declaration, theme) => {
    document.head.innerHTML = `<meta name="color-scheme" content="${declaration}">`;

    expect(detectPageTheme()).toBe(theme);
  });

  it('looks for the background in the nested containers that fill the window', () => {
    addBox(document.body, 'background-color: rgb(255, 255, 255)', 300, 50);
    addBox(addBox(document.body, ''), 'background-color: rgb(20, 20, 20)');

    expect(detectPageTheme()).toBe('dark');
  });

  it('believes the theme declared in the styles of <html>', () => {
    document.documentElement.style.colorScheme = 'dark';

    expect(detectPageTheme()).toBe('dark');
  });

  it('judges the background of <html> behind a transparent body', () => {
    document.documentElement.style.backgroundColor = 'rgb(20, 20, 20)';

    expect(detectPageTheme()).toBe('dark');
  });

  it('judges the inner container before the one around it', () => {
    addBox(addBox(document.body, 'background-color: rgb(255, 255, 255)'), 'background-color: rgb(20, 20, 20)');

    expect(detectPageTheme()).toBe('dark');
  });

  it.each([
    ['wide but low', window.innerWidth, 50],
    ['high but narrow', 300, window.innerHeight],
  ])('ignores a box that is %s', (_case, width, height) => {
    addBox(document.body, 'background-color: rgb(20, 20, 20)', width, height);

    expect(detectPageTheme()).toBeNull();
  });

  it.each([
    ['ignores a dark block that is higher than the window but fills little of the page', 1.2, 'light'],
    ['judges a dark container that fills most of the page', 3, 'dark'],
  ])('%s', (_case, windowHeights, theme) => {
    const page = addBox(document.body, 'background-color: rgb(255, 255, 255)', window.innerWidth, window.innerHeight * 4);

    Object.defineProperty(page, 'scrollHeight', { value: window.innerHeight * 4 });
    addBox(page, 'background-color: rgb(20, 20, 20)', window.innerWidth, window.innerHeight * windowHeights);

    expect(detectPageTheme()).toBe(theme);
  });

  it('judges a container that covers the background of the body', () => {
    document.body.style.backgroundColor = 'rgb(255, 255, 255)';
    addBox(document.body, 'background-color: rgb(20, 20, 20)');

    expect(detectPageTheme()).toBe('dark');
  });

  it.each([
    ['transparent', 'position: absolute'],
    ['invisible', 'opacity: 0; background-color: rgb(255, 255, 255)'],
    ['hidden', 'visibility: hidden; background-color: rgb(255, 255, 255)'],
  ])('looks past a layer that is %s to the container next to it', (_case, style) => {
    addBox(document.body, style);
    addBox(document.body, 'background-color: rgb(20, 20, 20)');

    expect(detectPageTheme()).toBe('dark');
  });

  it('ignores a fixed layer over the page', () => {
    addBox(document.body, 'position: fixed; background-color: rgb(0, 0, 0)');

    expect(detectPageTheme()).toBeNull();
  });

  it('reads a color in another format than rgb() from a canvas', () => {
    document.body.style.backgroundColor = 'rgb(0, 0, 0)';
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({ backgroundColor: 'oklch(0.2 0 0)' } as CSSStyleDeclaration);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      fillRect: () => {},
      getImageData: () => ({ data: [22, 22, 22, 255] }),
    } as unknown as null);

    expect(detectPageTheme()).toBe('dark');
  });
});
