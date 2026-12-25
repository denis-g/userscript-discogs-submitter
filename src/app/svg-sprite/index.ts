import iconBug from '@/assets/icons/bug.svg?raw';
import iconCalendar from '@/assets/icons/calendar.svg?raw';
import iconChevronDown from '@/assets/icons/chevron-down.svg?raw';
import iconCircleHalf from '@/assets/icons/circle-half.svg?raw';
import iconCircleInfo from '@/assets/icons/circle-info.svg?raw';
import iconClose from '@/assets/icons/close.svg?raw';
import iconDockBottom from '@/assets/icons/dock-bottom.svg?raw';
import iconDockLeft from '@/assets/icons/dock-left.svg?raw';
import iconDockRight from '@/assets/icons/dock-right.svg?raw';
import iconLogo from '@/assets/icons/logo.svg?raw';
import iconMoon from '@/assets/icons/moon.svg?raw';
import iconPlus from '@/assets/icons/plus.svg?raw';
import iconRotateLeft from '@/assets/icons/rotate-left.svg?raw';
import iconSquareCheck from '@/assets/icons/square-check.svg?raw';
import iconSquare from '@/assets/icons/square.svg?raw';
import iconSun from '@/assets/icons/sun.svg?raw';
import iconTrash from '@/assets/icons/trash.svg?raw';
import { USERSCRIPT } from '@/config';
import { getRequiredElement } from '@/utils/dom';

/**
 * The raw SVG source of every icon by its id. Keys become `<symbol id="...">` ids consumed by
 * widget templates via `<use href="#ds-icon-...">`.
 */
const ICON_REGISTRY: Record<string, string> = {
  'ds-icon-logo': iconLogo,
  'ds-icon-close': iconClose,
  'ds-icon-dock-left': iconDockLeft,
  'ds-icon-dock-right': iconDockRight,
  'ds-icon-dock-bottom': iconDockBottom,
  'ds-icon-moon': iconMoon,
  'ds-icon-sun': iconSun,
  'ds-icon-circle-half': iconCircleHalf,
  'ds-icon-circle-info': iconCircleInfo,
  'ds-icon-bug': iconBug,
  'ds-icon-chevron-down': iconChevronDown,
  'ds-icon-square': iconSquare,
  'ds-icon-square-check': iconSquareCheck,
  'ds-icon-rotate-left': iconRotateLeft,
  'ds-icon-calendar': iconCalendar,
  'ds-icon-plus': iconPlus,
  'ds-icon-trash': iconTrash,
};

/**
 * Builds and mounts the shared SVG sprite (`<svg id="${USERSCRIPT.ID}-svg-sprite">`) in `<body>`.
 * Every entry from `ICON_REGISTRY` is parsed and re-emitted as a `<symbol>` so widget templates
 * can reference icons via `<use href="#ds-icon-...">`. Repeat calls do nothing.
 */
export function mountSvgSprite(): void {
  const spriteId = `${USERSCRIPT.ID}-svg-sprite`;

  if (document.getElementById(spriteId)) {
    return;
  }

  const sprite = document.createElementNS('http://www.w3.org/2000/svg', 'svg');

  sprite.id = spriteId;
  // Not `display: none`: browsers do not paint the gradients of a sprite hidden that way
  sprite.style.cssText = 'position: absolute; width: 0; height: 0;';
  sprite.setAttribute('aria-hidden', 'true');
  sprite.innerHTML = Object.entries(ICON_REGISTRY).map(([iconId, source]) => buildSymbol(iconId, source)).join('');

  document.body.appendChild(sprite);
}

/**
 * Turns the source of an icon into the markup of a `<symbol>`.
 *
 * @param iconId - The id of the symbol.
 * @param source - The content of the SVG file.
 * @returns The `<symbol>` markup.
 */
function buildSymbol(iconId: string, source: string): string {
  const svg = getRequiredElement<SVGElement>(new DOMParser().parseFromString(source, 'image/svg+xml'), 'svg');

  return `<symbol id="${iconId}" viewBox="${svg.getAttribute('viewBox')}">${svg.innerHTML.trim()}</symbol>`;
}
