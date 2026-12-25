import { USERSCRIPT } from '@/config';
import { renderTemplate } from '@/libs/template';
import { getRequiredElement } from '@/utils/dom';
import templateItem from './template-item.html?raw';
import template from './template.html?raw';

/**
 * Prepares a text for the search: no case, no accents, every word after a single space.
 *
 * @param text - The label of an option or the query.
 * @returns The words of the text, each with a space in front.
 */
function toSearchable(text: string): string {
  const words = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

  return ` ${words.join(' ')}`;
}

/**
 * Enhances a standard HTMLSelectElement (single or multiple) with a custom, interactive UI
 * inspired by modern design patterns (tags for multiple, clean dropdown for single).
 * A `data-search` attribute adds a search field to the list; its value is the placeholder.
 * The `aria-label` of the select names the custom UI.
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
  /** Number of the selects created so far; keeps the element IDs unique on the page. */
  private static createdCount = 0;

  private readonly isMultiple: boolean;
  private readonly placeholderText: string;
  private readonly listId: string;

  private readonly container: HTMLElement;
  private readonly label: HTMLElement;
  /** One element per option of the select, in the same order. */
  private readonly items: HTMLElement[];
  private readonly search: HTMLInputElement | null;
  private readonly placeholder: HTMLElement;
  /** Counter of the further selected options; only a multiple select has it. */
  private readonly count: HTMLElement | null;

  private isOpen = false;

  /**
   * Builds the custom UI around the select. Use `Select.init`, which skips an enhanced one.
   *
   * @param select - The native select element to enhance.
   */
  constructor(private readonly select: HTMLSelectElement) {
    this.isMultiple = select.multiple;
    this.placeholderText = select.dataset.placeholder || (this.isMultiple ? 'Select options...' : 'Select an option...');
    this.listId = `${USERSCRIPT.ID}-select-${++Select.createdCount}`;

    const wrapper = document.createElement('div');

    renderTemplate(template, {
      containerClass: this.isMultiple ? 'is-multiple' : '',
      label: select.getAttribute('aria-label'),
      listId: this.listId,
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

  /**
   * Renders the list item of every option.
   *
   * @returns The items in the order of the options.
   */
  private renderItems(): HTMLElement[] {
    const options = getRequiredElement(this.container, '.discogs-submitter__select__options');

    Array.from(this.select.options).forEach((option, index) => {
      renderTemplate(templateItem, {
        id: `${this.listId}-option-${index}`,
        value: option.value,
        text: option.text,
        isMultiple: this.isMultiple,
      }, options);
    });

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

      return isMatch;
    });

    this.setActive(query.trim() ? matches[0] : undefined);
  }

  /**
   * Marks the option the keyboard chooses and announces it to screen readers.
   *
   * @param activeItem - The item of the option; none removes the mark.
   */
  private setActive(activeItem?: HTMLElement): void {
    const focusTarget = this.search ?? this.label;

    this.items.forEach(item => item.classList.toggle('is-active', item === activeItem));

    if (activeItem) {
      focusTarget.setAttribute('aria-activedescendant', activeItem.id);
      activeItem.scrollIntoView({ block: 'nearest' });
    }
    else {
      focusTarget.removeAttribute('aria-activedescendant');
    }
  }

  /**
   * Moves the mark to the next or the previous shown option. Without a mark it starts at the
   * selected option, else at the first one.
   *
   * @param step - The direction: 1 is down, -1 is up.
   */
  private moveActive(step: 1 | -1): void {
    const shownItems = this.items.filter(item => !item.hidden);
    const activeIndex = shownItems.findIndex(item => item.classList.contains('is-active'));
    const nextItem = activeIndex === -1
      ? shownItems.find(item => item.classList.contains('is-selected')) ?? shownItems[0]
      : shownItems[activeIndex + step];

    if (nextItem) {
      this.setActive(nextItem);
    }
  }

  /**
   * Shows the first selected option, or the placeholder, and the number of the further ones.
   */
  private updateLabel(): void {
    const selectedOptions = Array.from(this.select.options).filter(option => option.selected);

    this.placeholder.textContent = selectedOptions[0]?.text ?? this.placeholderText;
    this.placeholder.classList.toggle('is-selected', selectedOptions.length > 0);

    if (this.count) {
      this.count.textContent = selectedOptions.length > 1 ? `+${selectedOptions.length - 1}` : '';
    }
  }

  /**
   * Wires the mouse and the keyboard to the trigger, the options and the search field.
   */
  private bindEvents(): void {
    this.items.forEach((item, index) => item.addEventListener('click', () => this.selectOption(index)));

    this.label.addEventListener('click', (event) => {
      const arrow = (event.target as HTMLElement).closest('.discogs-submitter__select__arrow');
      const placeholder = (event.target as HTMLElement).closest('.discogs-submitter__select__placeholder');

      if (arrow || placeholder || event.target === this.label) {
        this.toggleDropdown();
      }
    });

    this.label.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();

        if (!event.repeat && !this.chooseActive()) {
          this.toggleDropdown();
        }
      }
      else {
        this.handleListKeydown(event);
      }
    });

    this.search?.addEventListener('input', () => this.filter());
    this.search?.addEventListener('keydown', (event) => {
      // Keeps the shortcuts of the store page from firing while the user types
      event.stopPropagation();

      if (event.key === 'Enter') {
        event.preventDefault();

        if (!event.repeat) {
          this.chooseActive();
        }
      }
      else {
        this.handleListKeydown(event);
      }
    });
    this.search?.addEventListener('keyup', event => event.stopPropagation());
  }

  /**
   * Handles the keys that work the same on the trigger and in the search field: the arrows,
   * Escape and Tab.
   *
   * @param event - The keyboard event.
   */
  private handleListKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();

      if (!this.isOpen) {
        this.openDropdown();
      }

      this.moveActive(event.key === 'ArrowDown' ? 1 : -1);
    }
    else if (event.key === 'Escape' && this.isOpen) {
      event.preventDefault();
      this.closeDropdown();
    }
    else if (event.key === 'Tab' && this.isOpen) {
      this.closeDropdown();
    }
  }

  /**
   * Chooses the marked option.
   *
   * @returns False when no option is marked.
   */
  private chooseActive(): boolean {
    const index = this.items.findIndex(item => item.classList.contains('is-active'));

    if (index === -1) {
      return false;
    }

    this.selectOption(index);

    return true;
  }

  /**
   * Opens the closed list and closes the open one.
   */
  private toggleDropdown(): void {
    if (this.isOpen) {
      this.closeDropdown();
    }
    else {
      this.openDropdown();
    }
  }

  /**
   * Opens the list and puts the cursor into its search field, if it has one.
   */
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
   *
   * @param isInert - Whether the list ignores the focus.
   */
  private setListInert(isInert: boolean): void {
    getRequiredElement(this.container, '.discogs-submitter__select__list').toggleAttribute('inert', isInert);
  }

  /**
   * Closes the list and forgets the query and the marked option.
   */
  private closeDropdown(): void {
    this.isOpen = false;

    if (this.search) {
      // The closed list is hidden, and a hidden field would drop the focus to the page
      if (document.activeElement === this.search) {
        this.label.focus();
      }

      this.search.value = '';
    }

    this.filter();

    this.container.classList.remove('is-open');
    this.setListInert(true);
    this.label.setAttribute('aria-expanded', 'false');

    document.removeEventListener('click', this.handleOutsideClick);
  }

  /** Closes the open list on a click anywhere else on the page. */
  private readonly handleOutsideClick = (event: MouseEvent): void => {
    if (!this.container.contains(event.target as Node)) {
      this.closeDropdown();
    }
  };

  /**
   * Selects an option, or toggles it in a multiple select, and reports the change.
   *
   * @param index - The index of the option.
   */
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
   * Initializes the component on a select element. An already enhanced one is skipped.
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
   * @returns True for the container of an enhanced select.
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
