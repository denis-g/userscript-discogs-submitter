import { renderTemplate } from '@/libs/template';
import { getRequiredElement } from '@/utils/dom';
import templateItem from './template-item.html?raw';
import template from './template.html?raw';

/**
 * Enhances a standard HTMLSelectElement (single or multiple) with a custom, interactive UI
 * inspired by modern design patterns (tags for multiple, clean dropdown for single).
 *
 * @example
 * ```typescript
 * const select = document.querySelector('select');
 * Select.init(select);
 * ```
 */
export class Select {
  /** Select elements that already have the custom UI. */
  private static readonly enhanced = new WeakSet<HTMLSelectElement>();

  private readonly isMultiple: boolean;
  private readonly placeholderText: string;

  private readonly container: HTMLElement;
  private readonly label: HTMLElement;
  private readonly list: HTMLElement;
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
    }, wrapper);

    this.container = wrapper.firstElementChild as HTMLElement;
    this.label = getRequiredElement(this.container, '.discogs-submitter__select__label');
    this.list = getRequiredElement(this.container, '.discogs-submitter__select__list');
    this.placeholder = getRequiredElement(this.container, '.discogs-submitter__select__placeholder');
    this.count = this.container.querySelector('.discogs-submitter__select__count');

    // The original select stays inside the custom UI, hidden, and keeps the value
    select.setAttribute('hidden', 'true');
    select.before(this.container);
    this.container.appendChild(select);

    this.bindEvents();
    this.refresh();

    Select.enhanced.add(select);
  }

  /**
   * Refreshes the custom UI to match the current state of the underlying select element.
   */
  private refresh(): void {
    this.list.innerHTML = '';

    for (const option of this.select.options) {
      renderTemplate(templateItem, {
        value: option.value,
        text: option.text,
        isSelected: option.selected,
        isMultiple: this.isMultiple,
        itemClass: option.selected ? 'is-selected' : '',
      }, this.list);
    }

    this.updateLabel();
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
    this.list.addEventListener('click', (event) => {
      const item = (event.target as HTMLElement).closest<HTMLElement>('.discogs-submitter__select__list__item');

      if (item) {
        this.selectOption(item);
      }
    });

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
    this.label.setAttribute('aria-expanded', 'true');

    // Bound only while open: every preview render replaces the selects, and a permanent listener
    // would keep each old one alive. One replaced while open is released by the next click.
    document.addEventListener('click', this.handleOutsideClick);
  }

  private closeDropdown(): void {
    this.isOpen = false;

    this.container.classList.remove('is-open');
    this.label.setAttribute('aria-expanded', 'false');

    document.removeEventListener('click', this.handleOutsideClick);
  }

  private readonly handleOutsideClick = (event: MouseEvent): void => {
    if (!this.container.contains(event.target as Node)) {
      this.closeDropdown();
    }
  };

  private selectOption(item: HTMLElement): void {
    const value = item.dataset.value ?? '';
    const option = Array.from(this.select.options).find(option => option.value === value);

    if (!option) {
      return;
    }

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
    if (!Select.enhanced.has(select)) {
      void new Select(select);
    }
  }
}
