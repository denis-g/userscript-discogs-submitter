import { USERSCRIPT } from '@/config';
import { renderTemplate } from '@/libs/template';
import { bindActivation, getRequiredElement } from '@/utils/dom';
import template from './template.html?raw';

/**
 * The About button next to the submit button and its card: the version, a short text and the links of the userscript.
 * The card closes with the button, Escape, a click outside and when the focus leaves it.
 */
export class AboutController {
  private readonly slot: HTMLElement;
  private readonly button: HTMLElement;
  private readonly card: HTMLElement;

  /**
   * @param slot - The `.discogs-submitter__about` element in the footer.
   */
  constructor(slot: HTMLElement) {
    this.slot = slot;

    renderTemplate(template, {
      cardId: `${USERSCRIPT.ID}-about`,
      name: USERSCRIPT.NAME,
      version: USERSCRIPT.VERSION,
      homepage: USERSCRIPT.HOMEPAGE,
      supportURL: USERSCRIPT.SUPPORT_URL,
      funding: USERSCRIPT.FUNDING_URL,
    }, slot);

    this.button = getRequiredElement(slot, '.discogs-submitter__button.is-about');
    this.card = getRequiredElement(slot, '.discogs-submitter__about__card');

    this.bindEvents();
  }

  private bindEvents(): void {
    bindActivation(this.button, () => this.setOpen(this.card.hasAttribute('hidden')));

    this.slot.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !this.card.hidden) {
        event.preventDefault();

        // Before the card is hidden, or the focus inside it would drop to the page
        this.button.focus();
        this.setOpen(false);
      }
    });

    this.slot.addEventListener('focusout', (event) => {
      // Without a next element the window lost the focus, e.g. to the tab of a link
      if (event.relatedTarget && !this.slot.contains(event.relatedTarget as Node)) {
        this.setOpen(false);
      }
    });
  }

  /**
   * Closes the card.
   */
  public close(): void {
    this.setOpen(false);
  }

  /**
   * Shows or hides the card.
   *
   * @param isOpen - Whether the card should be visible.
   */
  private setOpen(isOpen: boolean): void {
    this.card.hidden = !isOpen;
    this.button.setAttribute('aria-expanded', String(isOpen));

    if (isOpen) {
      document.addEventListener('click', this.handleOutsideClick);
    }
    else {
      document.removeEventListener('click', this.handleOutsideClick);
    }
  }

  /** Closes the card on a click anywhere else on the page. */
  private readonly handleOutsideClick = (event: MouseEvent): void => {
    if (!this.slot.contains(event.target as Node)) {
      this.setOpen(false);
    }
  };
}
