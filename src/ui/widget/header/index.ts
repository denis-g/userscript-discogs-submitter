import type { ThemeChoice } from '../theme';
import type { DockSide } from '@/types';
import { USERSCRIPT } from '@/config';
import { renderTemplate } from '@/libs/template';
import { Select } from '@/ui/select';
import { bindActivation, getRequiredElement } from '@/utils/dom';
import templateCover from './template-cover.html?raw';
import template from './template.html?raw';

/**
 * Callbacks the header invokes when the user interacts with its buttons and menus.
 * Mirrors the shape of `WidgetHooks` but is narrowed to header-scoped events.
 */
export interface HeaderHooks {
  /** Fired when the close button is activated (mouse or keyboard). */
  onClose?: () => void;
  /** Fired when the user chooses a side in the dock menu. */
  onPositionChange?: (_side: DockSide) => void;
  /** Fired when the user chooses a theme in the menu. */
  onThemeChange?: (_choice: ThemeChoice) => void;
}

/**
 * Owns the widget header subtree: title, theme menu, dock menu, close button, and the cover
 * (release thumbnail when available, logo fallback otherwise). The header is rendered once and only
 * the cover is replaced, so an open menu, the focus and a pressed button survive a new cover.
 */
export class HeaderController {
  private readonly slot: HTMLElement;
  private readonly getThumb: () => string | null;
  /** The thumbnail of the last render; `undefined` before the first one. */
  private shownThumb: string | null | undefined;

  /**
   * @param slot - The `.discogs-submitter__header` element in the widget shell.
   * @param hooks - Callbacks invoked when header buttons and menus are used.
   * @param getThumb - Lazy getter for the active release thumbnail; read on every refresh.
   * @param dockSide - The saved side, which the dock menu starts with.
   * @param themeChoice - The saved choice, which the theme menu starts with.
   */
  constructor(slot: HTMLElement, hooks: HeaderHooks, getThumb: () => string | null, dockSide: DockSide, themeChoice: ThemeChoice) {
    this.slot = slot;
    this.getThumb = getThumb;

    renderTemplate(template, { scriptName: USERSCRIPT.NAME, dockSide, themeChoice }, slot);

    const themeSelect = getRequiredElement<HTMLSelectElement>(slot, 'select.is-theme');
    const dockSelect = getRequiredElement<HTMLSelectElement>(slot, 'select.is-dock');

    Select.init(themeSelect);
    themeSelect.addEventListener('change', () => hooks.onThemeChange?.(themeSelect.value as ThemeChoice));

    Select.init(dockSelect);
    dockSelect.addEventListener('change', () => hooks.onPositionChange?.(dockSelect.value as DockSide));

    bindActivation(getRequiredElement(slot, '.discogs-submitter__button.is-close'), () => hooks.onClose?.());

    this.updateCover();
  }

  /**
   * Shows the current thumbnail, or the logo without one.
   */
  public updateCover(): void {
    const thumb = this.getThumb();

    if (thumb === this.shownThumb) {
      return;
    }

    this.shownThumb = thumb;

    renderTemplate(templateCover, { thumb }, getRequiredElement(this.slot, '.discogs-submitter__header__cover'), { replace: true });
  }
}
