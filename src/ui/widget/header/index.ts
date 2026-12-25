import type { DockSide } from '@/types';
import { USERSCRIPT } from '@/config';
import { renderTemplate } from '@/libs/template';
import { bindActivation, getRequiredElement } from '@/utils/dom';
import template from './template.html?raw';

/**
 * Callbacks the header invokes when the user interacts with its buttons.
 * Mirrors the shape of `WidgetHooks` but is narrowed to header-scoped events.
 */
export interface HeaderHooks {
  /** Fired when the close button is activated (mouse or keyboard). */
  onClose?: () => void;
  /** Fired when the user docks the widget to a different side. */
  onPositionChange?: (_side: DockSide) => void;
}

/**
 * Owns the widget header subtree: title, dock-left/right buttons, close button,
 * and the cover (release thumbnail when available, logo fallback otherwise, both
 * declared inline in `template.html` via `data-if`). The header has no static
 * regions to preserve, so a new thumbnail re-renders the whole template and re-binds
 * activation handlers on the new buttons.
 */
export class HeaderController {
  private readonly slot: HTMLElement;
  private readonly hooks: HeaderHooks;
  private readonly getThumb: () => string | null;
  /** The thumbnail of the last render; `undefined` before the first one. */
  private shownThumb: string | null | undefined;

  /**
   * @param slot - The `.discogs-submitter__header` element in the widget shell.
   * @param hooks - Callbacks invoked when header buttons are activated.
   * @param getThumb - Lazy getter for the active release thumbnail; read on every refresh.
   */
  constructor(slot: HTMLElement, hooks: HeaderHooks, getThumb: () => string | null) {
    this.slot = slot;
    this.hooks = hooks;
    this.getThumb = getThumb;

    this.updateCover();
  }

  /**
   * Re-renders the header with the current thumbnail and re-binds activation handlers.
   * Does nothing while the thumbnail stays the same: an edit is rendered between the press and the
   * release of a header button, and a replaced button would lose the click.
   */
  public updateCover(): void {
    const thumb = this.getThumb();

    if (thumb === this.shownThumb) {
      return;
    }

    this.shownThumb = thumb;

    renderTemplate(
      template,
      {
        scriptName: USERSCRIPT.NAME,
        thumb,
      },
      this.slot,
      { replace: true },
    );

    bindActivation(getRequiredElement(this.slot, '.discogs-submitter__button.is-to-left'), () => this.hooks.onPositionChange?.('left'));
    bindActivation(getRequiredElement(this.slot, '.discogs-submitter__button.is-to-right'), () => this.hooks.onPositionChange?.('right'));
    bindActivation(getRequiredElement(this.slot, '.discogs-submitter__button.is-close'), () => this.hooks.onClose?.());
  }
}
