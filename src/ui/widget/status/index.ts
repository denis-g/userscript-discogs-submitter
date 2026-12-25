import type { StatusKind } from '../types';
import type { StoreAdapter } from '@/types';
import { renderTemplate } from '@/libs/template';
import { bindActivation, getRequiredElement } from '@/utils/dom';
import template from './template.html?raw';

/**
 * Controls the widget status banner: message text, semantic color class,
 * and the visibility of the "copy debug" button (shown on errors and in the ready status).
 * Builds the "ready" status from the number of empty fields and stores the debug payload
 * on the status element for a later copy.
 *
 * Owns its own DOM: renders `status/template.html` into the slot passed in, then
 * caches references to the inner text + debug button elements.
 */
export class StatusController {
  private readonly statusElement: HTMLElement;
  private readonly getStore: () => StoreAdapter | null;
  private readonly hasParsedData: () => boolean;

  private readonly textElement: HTMLElement;
  private readonly debugButton: HTMLElement;

  /** The empty fields of the last preview render. */
  private emptyFieldCount = 0;
  /** The "ready" status is on screen, not the outcome of a submission or a parse error. */
  private isReadyShown = false;

  /**
   * @param statusElement - The `.discogs-submitter__status` slot in the widget shell.
   * @param getStore - Lazy getter for the currently-detected store adapter (drives store-specific warnings).
   * @param hasParsedData - Lazy probe for whether a parse already produced data (gates restoreReady).
   */
  constructor(statusElement: HTMLElement, getStore: () => StoreAdapter | null, hasParsedData: () => boolean) {
    this.statusElement = statusElement;
    this.getStore = getStore;
    this.hasParsedData = hasParsedData;

    // Live-region semantics live on the slot itself so screen readers announce updates
    this.statusElement.setAttribute('role', 'status');
    this.statusElement.setAttribute('aria-live', 'polite');

    renderTemplate(template, {}, this.statusElement, { replace: true });

    this.textElement = getRequiredElement(this.statusElement, '.discogs-submitter__status__text');
    this.debugButton = getRequiredElement(this.statusElement, '.discogs-submitter__button.is-debug');
  }

  /**
   * Sets the visible status banner and toggles the debug button.
   *
   * The message is rendered as HTML so callers can include trusted static markup
   * (`<br />`, `<strong>`, store warnings). The caller MUST run any untrusted text through
   * `escapeHtml` first, above all error text that may embed scraped page values.
   *
   * @param message - The (trusted) HTML to render inside the status text container.
   * @param kind - Semantic kind that drives styling and debug button visibility.
   */
  public set(message: string, kind: StatusKind): void {
    this.isReadyShown = false;
    this.textElement.innerHTML = message;

    this.statusElement.classList.remove('is-error', 'is-success', 'is-info', 'is-warning');
    this.statusElement.classList.add(`is-${kind}`);

    this.debugButton.toggleAttribute('hidden', kind !== 'error');
  }

  /**
   * Restores the post-parse "ready to submit" status after a submission completes.
   * No-op when no parse has been performed yet (e.g. widget was reset).
   */
  public restoreReady(): void {
    if (!this.hasParsedData()) {
      return;
    }

    this.showReady();
  }

  /**
   * Shows that the release can be submitted, or how many of its fields are empty, with the warning
   * for the current store.
   */
  public showReady(): void {
    const title = this.emptyFieldCount
      ? `Parsed. Empty fields to check: ${this.emptyFieldCount}`
      : 'Parsed. Ready to submit';

    this.set(
      `<div class="discogs-submitter__status__title">${title}</div>${this.getStoreWarning()}`,
      this.emptyFieldCount ? 'warning' : 'success',
    );

    this.debugButton.removeAttribute('hidden');
    this.isReadyShown = true;
  }

  /**
   * Takes the number of empty fields after a preview render. The "ready" status on screen follows it;
   * any other message stays.
   *
   * @param count - The number of empty fields that Discogs needs.
   */
  public setEmptyFieldCount(count: number): void {
    const isChanged = count !== this.emptyFieldCount;

    this.emptyFieldCount = count;

    if (isChanged && this.isReadyShown) {
      this.showReady();
    }
  }

  /**
   * Stores the text on the status element so the debug button can copy it later.
   *
   * @param text - The preview payload as JSON or an error trace.
   */
  public setDebugPayload(text: string): void {
    this.statusElement.dataset.debugPayload = text;
  }

  /**
   * Clears any stored debug payload from the status element.
   */
  public clearDebugPayload(): void {
    delete this.statusElement.dataset.debugPayload;
  }

  /**
   * Returns the stored debug payload, if any.
   *
   * @returns The raw JSON or error trace string, or null when nothing is stored.
   */
  public getDebugPayload(): string | null {
    return this.statusElement.dataset.debugPayload ?? null;
  }

  /**
   * Toggles a one-off feedback class on the debug button. Used by callers to flash the
   * button after a successful/failed clipboard copy without exposing the button itself.
   *
   * @param className - Modifier class (e.g. `is-success`, `is-error`).
   * @param isActive - Whether to apply or remove the class.
   */
  public setDebugFeedback(className: string, isActive: boolean): void {
    this.debugButton.classList.toggle(className, isActive);
  }

  /**
   * Wires the debug button to the given handler with click + keyboard activation.
   *
   * @param handler - Activation callback (typically copies the debug payload to the clipboard).
   */
  public bindDebugCopy(handler: () => void): void {
    bindActivation(this.debugButton, handler);
  }

  /**
   * Picks what the user must check by hand in a release of the current store.
   *
   * @returns The text of the warning.
   */
  private getStoreWarning(): string {
    const storeId = this.getStore()?.id;

    if (storeId === 'bandcamp') {
      return 'Be sure to check the metadata, as formatting can vary significantly between labels and artists.';
    }

    return 'The list of artists is presented in random order, separated by commas (`,`), and may not exactly match the list of authors from the official release source.';
  }
}
