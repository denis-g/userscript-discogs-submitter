import type { DockSide } from '@/types';
import { loadSizeSetting, saveSetting } from '@/libs/storage';
import { Select } from '@/ui/select';

/** The part of the window the widget may take. */
const MAX_WINDOW_SHARE = 0.9;
/** How far an arrow key moves the edge. */
const KEY_STEP_PX = 20;
/** The size that changes at the sides, and the one that changes at the bottom. */
const DIMENSIONS = {
  width: {
    setting: 'panel-width',
    property: '--ds-panel-width',
    min: 480,
    getDefault: () => 580,
    getWindowSize: () => window.innerWidth,
  },
  height: {
    setting: 'panel-height',
    property: '--ds-panel-height',
    min: 320,
    getDefault: () => window.innerHeight / 2,
    getWindowSize: () => window.innerHeight,
  },
};

type DimensionName = keyof typeof DIMENSIONS;

/** The arrow keys that move the inner edge of the widget, by the dock side. */
const KEYS: Record<DockSide, { enlarge: string; reduce: string }> = {
  left: { enlarge: 'ArrowRight', reduce: 'ArrowLeft' },
  right: { enlarge: 'ArrowLeft', reduce: 'ArrowRight' },
  bottom: { enlarge: 'ArrowUp', reduce: 'ArrowDown' },
};

/** The state at the moment the handle was pressed. */
interface Drag {
  position: number;
  size: number;
  savedSize: number | null;
}

/**
 * Changes the size of the widget with the handle on its inner edge: the width at the sides, the height
 * at the bottom. Both are saved apart. A window too small for the saved size limits it for the time being.
 */
export class ResizeController {
  private readonly element: HTMLElement;
  private readonly handle: HTMLElement;
  private side: DockSide;
  private drag: Drag | null = null;

  /** The sizes the user chose; `null` stands for the default. */
  private readonly savedSizes: Record<DimensionName, number | null> = {
    width: loadSizeSetting(DIMENSIONS.width.setting),
    height: loadSizeSetting(DIMENSIONS.height.setting),
  };

  /**
   * @param element - The root element of the widget.
   * @param handle - The handle on its inner edge.
   * @param side - The side of the page the widget is docked to.
   */
  constructor(element: HTMLElement, handle: HTMLElement, side: DockSide) {
    this.element = element;
    this.handle = handle;
    this.side = side;

    this.refresh();
    this.bindEvents();
  }

  /**
   * Makes the handle change the size that belongs to another dock side.
   *
   * @param side - The new dock side.
   */
  public setSide(side: DockSide): void {
    this.side = side;

    this.refresh();
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => {
      Select.closeOpen();
      this.refresh();
    });

    this.handle.addEventListener('pointerdown', event => this.startDrag(event));

    this.handle.addEventListener('pointermove', (event) => {
      // Without the main button the release was lost, e.g. when the store replaced `<body>`
      if (!(event.buttons & 1)) {
        this.endDrag(true);
      }
      else if (this.drag) {
        this.resize(this.drag.size + this.getOffset(event) - this.drag.position);
      }
    });

    this.handle.addEventListener('pointerup', () => this.endDrag(true));
    this.handle.addEventListener('pointercancel', () => this.endDrag(false));

    this.handle.addEventListener('dblclick', () => {
      this.savedSizes[this.getDimensionName()] = null;

      this.refresh();
      this.save();
    });

    this.handle.addEventListener('keydown', event => this.handleKeydown(event));
  }

  private startDrag(event: PointerEvent): void {
    // With Ctrl it opens the context menu on macOS, which may take the release
    if (event.button !== 0 || event.ctrlKey || !event.isPrimary) {
      return;
    }

    const name = this.getDimensionName();

    Select.closeOpen();
    // The pointer stays with the handle, even over a frame of the store's page
    this.handle.setPointerCapture(event.pointerId);

    this.drag = { position: this.getOffset(event), size: this.getSize(name), savedSize: this.savedSizes[name] };
  }

  /**
   * Finishes the drag. One that left the edge in its place changes nothing.
   *
   * @param isAccepted - False for a drag the browser cancelled: the size before it comes back.
   */
  private endDrag(isAccepted: boolean): void {
    if (!this.drag) {
      return;
    }

    const name = this.getDimensionName();
    const { size, savedSize } = this.drag;

    this.drag = null;

    if (isAccepted && this.getSize(name) !== size) {
      this.save();

      return;
    }

    this.savedSizes[name] = savedSize;

    this.refresh();
  }

  private handleKeydown(event: KeyboardEvent): void {
    const { enlarge, reduce } = KEYS[this.side];

    // With a modifier it is a shortcut of the browser
    if (![enlarge, reduce].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const size = this.getSize(this.getDimensionName());

    Select.closeOpen();
    this.resize(size + (event.key === enlarge ? KEY_STEP_PX : -KEY_STEP_PX));

    if (this.getSize(this.getDimensionName()) !== size) {
      this.save();
    }
  }

  private getDimensionName(): DimensionName {
    return this.side === 'bottom' ? 'height' : 'width';
  }

  /**
   * Tells how far a pointer is in the direction that enlarges the widget.
   *
   * @param event - The pointer event.
   * @returns The distance in pixels; only the difference of two makes sense.
   */
  private getOffset(event: PointerEvent): number {
    if (this.side === 'bottom') {
      return -event.clientY;
    }

    return this.side === 'left' ? event.clientX : -event.clientX;
  }

  /**
   * Fits a size to the window. In a very small one the share of the window wins over the minimum.
   *
   * @param name - The dimension of the size.
   * @param size - The wanted size; the chosen or the default one if omitted.
   * @returns The size in whole pixels.
   */
  private getSize(name: DimensionName, size = this.savedSizes[name]): number {
    const { min, getDefault } = DIMENSIONS[name];

    return Math.round(Math.min(Math.max(size ?? getDefault(), min), this.getMaxSize(name)));
  }

  private getMaxSize(name: DimensionName): number {
    return Math.floor(DIMENSIONS[name].getWindowSize() * MAX_WINDOW_SHARE);
  }

  /**
   * Takes a new size, unless a limit keeps the edge in its place: the chosen size may be a larger one
   * that only this window limits.
   *
   * @param size - The wanted size.
   */
  private resize(size: number): void {
    const name = this.getDimensionName();
    const newSize = this.getSize(name, size);

    if (newSize !== this.getSize(name)) {
      this.savedSizes[name] = newSize;

      this.refresh();
    }
  }

  private save(): void {
    const name = this.getDimensionName();

    saveSetting(DIMENSIONS[name].setting, this.savedSizes[name] ?? '');
  }

  /**
   * Applies both sizes to the widget and describes the current one on the handle.
   */
  private refresh(): void {
    const name = this.getDimensionName();

    // The edge follows the pointer at once: the widget has a transition for its other changes
    this.element.classList.add('is-resizing');

    for (const dimension of ['width', 'height'] as const) {
      this.element.style.setProperty(DIMENSIONS[dimension].property, `${this.getSize(dimension)}px`);
    }

    // Reading the size applies it before the transition is back
    this.element.getBoundingClientRect();
    this.element.classList.remove('is-resizing');

    this.handle.setAttribute('aria-orientation', name === 'width' ? 'vertical' : 'horizontal');
    this.handle.setAttribute('aria-valuemin', String(Math.min(DIMENSIONS[name].min, this.getMaxSize(name))));
    this.handle.setAttribute('aria-valuemax', String(this.getMaxSize(name)));
    this.handle.setAttribute('aria-valuenow', String(this.getSize(name)));
  }
}
