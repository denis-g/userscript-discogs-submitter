import type { Theme } from '.';

/** A more transparent background says nothing about the color the user sees. */
const MIN_OPAQUE_ALPHA = 0.9;
/** White and black text have the same contrast on a color of this luminance. */
const DARK_LUMINANCE_LIMIT = 0.179;
/** A page container may leave room for a scrollbar or a narrow margin. */
const MIN_CONTAINER_WIDTH_RATIO = 0.9;
/** A lower element is only a block of the page: a long track list or a footer may be higher than the window. */
const MIN_CONTAINER_HEIGHT_RATIO = 0.5;

/** Red, green and blue from 0 to 255, alpha from 0 to 1. */
type Color = [red: number, green: number, blue: number, alpha: number];

/**
 * Finds the theme of the page: the one its background looks like, else the one it declares with
 * `color-scheme`. A store may declare the dark theme and still show a white page.
 *
 * @returns The theme, or `null` when the page tells nothing about it.
 */
export function detectPageTheme(): Theme | null {
  return getBackgroundTheme() ?? getDeclaredTheme();
}

/**
 * Reads `color-scheme` of the page. A page that supports both themes does not tell which one it shows.
 *
 * @returns The only theme the page declares, else `null`.
 */
function getDeclaredTheme(): Theme | null {
  const declarations = [
    getComputedStyle(document.documentElement).colorScheme,
    document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content,
  ];

  for (const declaration of declarations) {
    const isLight = /\blight\b/i.test(declaration ?? '');
    const isDark = /\bdark\b/i.test(declaration ?? '');

    if (isLight !== isDark) {
      return isDark ? 'dark' : 'light';
    }
  }

  return null;
}

/**
 * Judges the page by the background the user sees: a container that fills the window covers the
 * background of the elements around it.
 *
 * @returns The theme, or `null` when every background is transparent.
 */
function getBackgroundTheme(): Theme | null {
  return getContainerTheme(document.body) ?? getColorTheme(document.body) ?? getColorTheme(document.documentElement);
}

/**
 * Looks for the innermost opaque background among the nested elements that fill the window.
 *
 * @param parent - The element to look in.
 * @returns The theme, or `null` when no such element has an opaque background.
 */
function getContainerTheme(parent: Element): Theme | null {
  for (const child of parent.children) {
    const theme = isPageContainer(child, parent) ? getContainerTheme(child) ?? getColorTheme(child) : null;

    if (theme) {
      return theme;
    }
  }

  return null;
}

/**
 * Tells whether an element is a visible part of the page that fills the window and most of its parent.
 * A fixed one is a layer over the page: a cookie overlay or the widget itself.
 *
 * @param element - An element of the page.
 * @param parent - The parent of the element.
 * @returns True for a container of the page.
 */
function isPageContainer(element: Element, parent: Element): boolean {
  const { width, height } = element.getBoundingClientRect();
  const minHeight = Math.max(window.innerHeight, parent.scrollHeight * MIN_CONTAINER_HEIGHT_RATIO);

  if (width < window.innerWidth * MIN_CONTAINER_WIDTH_RATIO || height < minHeight) {
    return false;
  }

  const { position, visibility, opacity } = getComputedStyle(element);

  return position !== 'fixed' && visibility !== 'hidden' && opacity !== '0';
}

/**
 * Judges the background color of one element.
 *
 * @param element - An element of the page.
 * @returns The theme, or `null` when the background is not opaque.
 */
function getColorTheme(element: Element): Theme | null {
  const [red, green, blue, alpha] = parseColor(getComputedStyle(element).backgroundColor);

  if (alpha < MIN_OPAQUE_ALPHA) {
    return null;
  }

  return getLuminance(red, green, blue) < DARK_LUMINANCE_LIMIT ? 'dark' : 'light';
}

/**
 * Reads a computed color. The usual `rgb()` is parsed as text: a browser that hides the user from
 * trackers may change the pixels of a canvas, which only the other formats (`oklch()`, `color()`) need.
 *
 * @param color - The computed value of a color property.
 * @returns The color; a transparent one when it cannot be read.
 */
function parseColor(color: string): Color {
  const [red, green, blue, alpha = 1] = color.startsWith('rgb') ? (color.match(/[\d.]+/g) ?? []).map(Number) : [];

  if (blue !== undefined) {
    return [red, green, blue, alpha];
  }

  const canvas = document.createElement('canvas');

  canvas.width = 1;
  canvas.height = 1;

  const context = canvas.getContext('2d');

  if (!context) {
    return [0, 0, 0, 0];
  }

  // An unknown color leaves the previous value
  context.fillStyle = 'transparent';
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);

  const [canvasRed, canvasGreen, canvasBlue, canvasAlpha] = context.getImageData(0, 0, 1, 1).data;

  return [canvasRed, canvasGreen, canvasBlue, canvasAlpha / 255];
}

/**
 * Calculates the relative luminance of a color by the formula of WCAG.
 *
 * @param channels - Red, green and blue from 0 to 255.
 * @returns The luminance from 0 (black) to 1 (white).
 */
function getLuminance(...channels: [red: number, green: number, blue: number]): number {
  const [red, green, blue] = channels.map((channel) => {
    const share = channel / 255;

    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
