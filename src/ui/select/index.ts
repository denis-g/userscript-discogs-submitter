import { renderTemplate } from '@/libs/template';
import { getRequiredElement } from '@/utils/dom';
import templateItem from './template-item.html?raw';
import template from './template.html?raw';

/**
 * Prepares a text for the search: no case, no accents, every word after a single space.
 *
 * @param text - The label of an option or the query.
 */
function toSearchable(text: string): string {
  const words = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

  return ` ${words.join(' ')}`;
}

/**
 * Enhances a standard HTMLSelectElement (single or multiple) with a custom, interactive UI
 * inspired by modern design patterns (tags for multiple, clean dropdown for single).
 * A `data-search` attribute adds a search field to the list; its value is the placeholder.
 *
 * @example
 * ```typescript
 * const select = document.querySelector('select');
 * Select.init(select);
 * ```
 */
export class Select {
  /** The custom UI by its container. */
  private static readonly instances = new WeakMap<Node, Select>();

  private readonly isMultiple: boolean;
  private readonly placeholderText: string;

  private readonly container: HTMLElement;
  private readonly label: HTMLElement;
  /** One element per option of the select, in the same order. */
  private readonly items: HTMLElement[];
  private readonly search: HTMLInputElement | null;
  private readonly placeholder: HTMLElement;
  /** Counter of the further selected options; only a multiple select has it. */
  private readonly count: HTMLElement | null;

  private isOpen = false;

  constructor(private readonly select: HTMLSelectElement) {
    this.isMultiple = select.multiple;
    this.placeholderText = select.dataset.placeholder || (this.isMultiple ? 'Select options...' : 'Select an option...');

    const wrapper = document.createElement('div');

    renderTemplate(template, {
      containerClass: this.isMultiple ? 'is-multiple' : 'is-single',
      placeholder: this.placeholderText,
      count: '',
      isMultiple: this.isMultiple,
      search: select.dataset.search,
    }, wrapper);

    this.container = wrapper.firstElementChild as HTMLElement;
    this.label = getRequiredElement(this.container, '.discogs-submitter__select__label');
    this.placeholder = getRequiredElement(this.container, '.discogs-submitter__select__placeholder');
    this.count = this.container.querySelector('.discogs-submitter__select__count');
    this.search = this.container.querySelector('.discogs-submitter__select__search');
    this.items = this.renderItems();

    // The original select stays inside the custom UI, hidden, and keeps the value
    select.setAttribute('hidden', 'true');
    select.before(this.container);
    this.container.appendChild(select);

    this.bindEvents();
    this.refresh();

    Select.instances.set(this.container, this);
  }

  private renderItems(): HTMLElement[] {
    const options = getRequiredElement(this.container, '.discogs-submitter__select__options');

    for (const option of this.select.options) {
      renderTemplate(templateItem, { value: option.value, text: option.text, isMultiple: this.isMultiple }, options);
    }

    return Array.from(options.querySelectorAll<HTMLElement>('.discogs-submitter__select__list__item'));
  }

  /**
   * Refreshes the custom UI to match the current state of the underlying select element.
   */
  private refresh(): void {
    this.items.forEach((item, index) => {
      const { selected } = this.select.options[index];

      item.classList.toggle('is-selected', selected);
      item.setAttribute('aria-selected', String(selected));
    });

    this.updateLabel();
  }

  /**
   * Shows only the options with a word that starts with the query and marks the first of them,
   * which Enter chooses.
   */
  private filter(): void {
    const query = toSearchable(this.search?.value ?? '');
    const matches = this.items.filter((item, index) => {
      const isMatch = toSearchable(this.select.options[index].text).includes(query);

      item.hidden = !isMatch;
      item.classList.remove('is-active');

      return isMatch;
    });

    if (query.trim()) {
      matches[0]?.classList.add('is-active');
    }
  }

  private updateLabel(): void {
    const selectedOptions = Array.from(this.select.options).filter(option => option.selected);

    this.placeholder.textContent = selectedOptions[0]?.text ?? this.placeholderText;
    this.placeholder.classList.toggle('is-selected', selectedOptions.length > 0);

    if (this.count) {
      this.count.textContent = selectedOptions.length > 1 ? `+${selectedOptions.length - 1}` : '';
    }
  }

  private bindEvents(): void {
    this.items.forEach((item, index) => item.addEventListener('click', () => this.selectOption(index)));

    this.label.addEventListener('click', (event) => {
      const arrow = (event.target as HTMLElement).closest('.discogs-submitter__select__arrow');
      const placeholder = (event.target as HTMLElement).closest('.discogs-submitter__select__placeholder');

      if (arrow || placeholder || event.target === this.label) {
        this.toggleDropdown();
      }
    });

    // Keyboard activation on the combobox trigger (Enter/Space) — pairs with click for parity
    this.label.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.toggleDropdown();
      }
      else if (event.key === 'Escape' && this.isOpen) {
        event.preventDefault();
        this.closeDropdown();
      }
    });

    this.search?.addEventListener('input', () => this.filter());
    this.search?.addEventListener('keydown', event => this.handleSearchKeydown(event));
    this.search?.addEventListener('keyup', event => event.stopPropagation());
  }

  private handleSearchKeydown(event: KeyboardEvent): void {
    // Keeps the shortcuts of the store page from firing while the user types
    event.stopPropagation();

    if (event.key === 'Enter') {
      event.preventDefault();

      const index = this.items.findIndex(item => item.classList.contains('is-active'));

      if (index !== -1) {
        this.selectOption(index);
      }
    }
    else if (event.key === 'Escape') {
      event.preventDefault();
      this.closeDropdown();
    }
    else if (event.key === 'Tab') {
      this.closeDropdown();
    }
  }

  private toggleDropdown(): void {
    if (this.isOpen) {
      this.closeDropdown();
    }
    else {
      this.openDropdown();
    }
  }

  private openDropdown(): void {
    this.isOpen = true;

    this.container.classList.add('is-open');
    this.setListInert(false);
    this.label.setAttribute('aria-expanded', 'true');

    // Bound only while open: every parsed release gets new selects, and a permanent listener would
    // keep each old one alive. One removed while open is released by the next click.
    document.addEventListener('click', this.handleOutsideClick);

    this.search?.focus();
  }

  /**
   * Keeps the focus out of the closed list: it stays visible until its transition ends, and Tab would
   * stop in it.
   */
  private setListInert(isInert: boolean): void {
    getRequiredElement(this.container, '.discogs-submitter__select__list').toggleAttribute('inert', isInert);
  }

  private closeDropdown(): void {
    this.isOpen = false;

    if (this.search) {
      // The closed list is hidden, and a hidden field would drop the focus to the page
      if (document.activeElement === this.search) {
        this.label.focus();
      }

      this.search.value = '';
      this.filter();
    }

    this.container.classList.remove('is-open');
    this.setListInert(true);
    this.label.setAttribute('aria-expanded', 'false');

    document.removeEventListener('click', this.handleOutsideClick);
  }

  private readonly handleOutsideClick = (event: MouseEvent): void => {
    if (!this.container.contains(event.target as Node)) {
      this.closeDropdown();
    }
  };

  private selectOption(index: number): void {
    const option = this.select.options[index];

    if (this.isMultiple) {
      option.selected = !option.selected;
    }
    else {
      // Unselect others for single mode
      Array.from(this.select.options).forEach((otherOption) => {
        otherOption.selected = false;
      });

      option.selected = true;

      this.closeDropdown();
    }

    this.refresh();
    this.select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /**
   * Helper to initialize the component on a select element. An already enhanced one is skipped.
   *
   * @param select - The native select element to enhance.
   */
  public static init(select: HTMLSelectElement): void {
    if (!select.parentNode || !Select.isEnhanced(select.parentNode)) {
      void new Select(select);
    }
  }

  /**
   * Tells whether a node is the container of the custom UI.
   *
   * @param node - Any node.
   */
  public static isEnhanced(node: Node): boolean {
    return Select.instances.has(node);
  }

  /**
   * Takes over the selection of a freshly rendered select with the same options. An open dropdown
   * stays open.
   *
   * @param container - The container of the custom UI on the page.
   * @param next - The select to copy the selection from.
   */
  public static sync(container: Node, next: HTMLSelectElement): void {
    const instance = Select.instances.get(container);

    if (!instance) {
      return;
    }

    if (instance.isMultiple) {
      Array.from(instance.select.options).forEach((option, index) => {
        option.selected = next.options[index].selected;
      });
    }
    else {
      instance.select.value = next.value;
    }

    instance.refresh();
  }
}
