import type { DockSide } from '@/types';
import { USERSCRIPT } from '@/config';
import { renderTemplate } from '@/libs/template';
import { injectStyle } from '@/utils/dom';
import styles from './styles.css?inline';
import template from './template.html?raw';

/**
 * Manages the "Inject" button that appears on supported digital store pages.
 */
export class InjectButton {
  /** The button; the app adds it to the page and removes it. */
  public readonly element: HTMLElement;

  /**
   * Builds the button and injects its styles. It is not on the page yet.
   */
  constructor() {
    const wrapper = document.createElement('div');

    renderTemplate(template, { scriptName: USERSCRIPT.NAME }, wrapper);

    this.element = wrapper.firstElementChild as HTMLElement;

    injectStyle(`${USERSCRIPT.ID}-inject-button-styles`, styles);
  }

  /**
   * Docks the button to the given side by toggling the `is-position-*` classes. Kept in sync
   * with the widget so opening the popup feels like one continuous motion.
   *
   * @param side - Target dock side.
   */
  public setPosition(side: DockSide): void {
    this.element.classList.toggle('is-position-left', side === 'left');
    this.element.classList.toggle('is-position-right', side === 'right');
    this.element.classList.toggle('is-position-bottom', side === 'bottom');
  }

  /**
   * Animates the button in/out by toggling the `is-hidden` class. Used by the app shell to
   * tuck the button away while the widget is open.
   *
   * @param hidden - When true, slides the button off-screen on its docked side.
   */
  public setHidden(hidden: boolean): void {
    this.element.classList.toggle('is-hidden', hidden);
  }
}
