import { USERSCRIPT } from '@/config';
import { renderTemplate } from '@/libs/template';
import { getRequiredElement } from '@/utils/dom';
import templateItem from './template-item.html?raw';
import template from './template.html?raw';

/** The least distance of the open list from the edges of its area; covers the gap to the trigger in the styles. */
const LIST_MARGIN_PX = 8;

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
 * The `aria-label` of the select names the custom UI. A `data-icon` attribute on every option (the id
 * of the icon without `ds-icon-`) turns the trigger into an icon button with the icon of the choice,
 * which grows into a column of icons.
 * A long list that many selects share is passed to `Select.init`: each select gets it when it opens.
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
  /** The select whose list was opened last. */
  private static opened: Select | null = null;

  private readonly isMultiple: boolean;
  private readonly hasIcons: boolean;
  private readonly name: string;
  private readonly placeholderText: string;
  private readonly listId: string;

  private readonly container: HTMLElement;
  private readonly label: HTMLElement;
  /** One element per option of the select, in the same order. A shared list gets them when it opens. */
  private items: HTMLElement[] = [];
  private readonly search: HTMLInputElement | null;
  /** The text of the trigger; one with an icon has none. */
  private readonly placeholder: HTMLElement | null;
  /** Counter of the further selected options; only a multiple select has it. */
  private readonly count: HTMLElement | null;

  private isOpen = false;

  /**
   * Builds the custom UI around the select. Use `Select.init`, which skips an enhanced one.
   *
   * @param select - The native select element to enhance.
   * @param sharedValues - The values of a shared list; the select itself has only the options of its choice.
   */
  constructor(private readonly select: HTMLSelectElement, private readonly sharedValues?: readonly string[]) {
    this.isMultiple = select.multiple;
    this.hasIcons = Boolean(select.options[0]?.dataset.icon);
    this.name = select.getAttribute('aria-label') ?? '';
    this.placeholderText = select.dataset.placeholder || (this.isMultiple ? 'Select options...' : 'Select an option...');
    this.listId = `${USERSCRIPT.ID}-select-${++Select.createdCount}`;

    const wrapper = document.createElement('div');

    renderTemplate(template, {
      containerClass: `${this.isMultiple ? 'is-multiple' : ''} ${this.hasIcons ? 'is-icons' : ''}`,
      label: this.name || null,
      hasIcons: this.hasIcons,
      listId: this.listId,
      placeholder: this.placeholderText,
      count: '',
      isMultiple: this.isMultiple,
      search: select.dataset.search,
    }, wrapper);

    this.container = wrapper.firstElementChild as HTMLElement;
    this.label = getRequiredElement(this.container, '.discogs-submitter__select__label');
    this.placeholder = this.container.querySelector('.discogs-submitter__select__placeholder');
    this.count = this.container.querySelector('.discogs-submitter__select__count');
    this.search = this.container.querySelector('.discogs-submitter__select__search');

    if (!this.sharedValues) {
      this.renderItems();
    }

    // The original select stays inside the custom UI, hidden, and keeps the value
    select.setAttribute('hidden', 'true');
    select.before(this.container);
    this.container.appendChild(select);

    this.bindEvents();
    this.refresh();

    Select.instances.set(this.container, this);
  }

  /**
   * Gets the values of the chosen options.
   *
   * @param select - The native select element.
   * @returns The values in the order of the options.
   */
  private static getChoice(select: HTMLSelectElement): string[] {
    return Array.from(select.options).filter(option => option.selected).map(option => option.value);
  }

  /**
   * Gives the select the options of the shared list. The chosen ones go first, else they would be lost
   * in a long list.
   */
  private fillSharedList(): void {
    if (!this.sharedValues) {
      return;
    }

    const choice = Select.getChoice(this.select);
    const values = [...choice, ...this.sharedValues.filter(value => !choice.includes(value))];

    this.select.replaceChildren(...values.map((name) => {
      const option = document.createElement('option');

      option.value = name;
      option.text = name;

      return option;
    }));
    Array.from(this.select.options).forEach((option) => {
      option.selected = choice.includes(option.value);
    });

    getRequiredElement(this.container, '.discogs-submitter__select__options').replaceChildren();
    this.renderItems();
    this.refresh();
  }

  /**
   * Renders the list item of every option, in the order of the options.
   */
  private renderItems(): void {
    const options = getRequiredElement(this.container, '.discogs-submitter__select__options');

    Array.from(this.select.options).forEach((option, index) => {
      renderTemplate(templateItem, {
        id: `${this.listId}-option-${index}`,
        value: option.value,
        text: option.text,
        iconHref: this.hasIcons ? `#ds-icon-${option.dataset.icon}` : null,
        iconLabel: this.hasIcons ? option.text : null,
        isMultiple: this.isMultiple,
      }, options);
    });

    this.items = Array.from(options.querySelectorAll<HTMLElement>('.discogs-submitter__select__list__item'));
    this.items.forEach((item, index) => item.addEventListener('click', () => this.selectOption(index)));
  }

  /**
   * Refreshes the custom UI to match the current state of the underlying select element.
   */
  private refresh(): void {
    this.items.forEach((item, index) => {
      const { selected } = this.select.options[index];

      item.classList.toggle('is-selected', selected);
      item.setAttribute('aria-selected', String(selected));
      item.querySelector('.discogs-submitter__checkbox use')?.setAttribute('href', selected ? '#ds-icon-square-check' : '#ds-icon-square');
    });

    this.updateLabel();
  }

  /**
   * Shows only the options with a word that starts with the query and marks the one Enter chooses:
   * the first that starts with the query itself ("Producer" before "Co-producer"), else the first shown.
   */
  private filter(): void {
    const query = toSearchable(this.search?.value ?? '');
    let firstMatch: HTMLElement | undefined;
    let bestMatch: HTMLElement | undefined;

    this.items.forEach((item, index) => {
      const position = toSearchable(this.select.options[index].text).indexOf(query);

      item.hidden = position === -1;

      if (position !== -1) {
        firstMatch ??= item;
      }

      if (position === 0) {
        bestMatch ??= item;
      }
    });

    this.setActive(query.trim() ? bestMatch ?? firstMatch : undefined);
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
   * Shows the first selected option, or the placeholder, and the number of the further ones, which the
   * tooltip names. A trigger with an icon has no text, so its name holds the choice.
   */
  private updateLabel(): void {
    const selectedOptions = Array.from(this.select.options).filter(option => option.selected);
    const text = selectedOptions[0]?.text ?? this.placeholderText;

    if (this.hasIcons) {
      const label = `${this.name}: ${text}`;

      this.label.setAttribute('title', label);
      this.label.setAttribute('aria-label', label);
      getRequiredElement(this.label, 'use').setAttribute('href', `#ds-icon-${selectedOptions[0]?.dataset.icon}`);
    }

    if (this.placeholder) {
      this.placeholder.textContent = text;
      this.placeholder.classList.toggle('is-selected', selectedOptions.length > 0);
    }

    if (this.count) {
      this.count.textContent = selectedOptions.length > 1 ? `+${selectedOptions.length - 1}` : '';
      this.label.title = selectedOptions.length > 1 ? selectedOptions.map(option => option.text).join(', ') : '';
    }
  }

  /**
   * Wires the mouse and the keyboard to the trigger and the search field.
   */
  private bindEvents(): void {
    this.label.addEventListener('click', () => this.toggleDropdown());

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
    Select.opened = this;

    this.fillSharedList();
    // The closed list is not displayed and has no size to place
    this.container.classList.add('is-open');
    this.placeList();
    this.setListInert(false);
    this.label.setAttribute('aria-expanded', 'true');

    // Bound only while open: every parsed release gets new selects, and a permanent listener would
    // keep each old one alive. One removed while open is released by the next click.
    document.addEventListener('click', this.handleOutsideClick);

    this.search?.focus();
  }

  /**
   * Lets the list open upward when it does not fit below the trigger and there is more room above, moves
   * it to the left when it does not fit on the right, and makes it no larger than the room: the areas
   * around the select that scroll or hide their overflow would cut it off.
   */
  private placeList(): void {
    const list = getRequiredElement(this.container, '.discogs-submitter__select__list');

    this.container.classList.remove('is-upward');
    list.style.left = '';
    list.style.maxWidth = '';
    list.style.maxHeight = '';

    const trigger = this.container.getBoundingClientRect();
    let areaTop = 0;
    let areaBottom = window.innerHeight;
    let areaLeft = 0;
    let areaRight = document.documentElement.clientWidth;
    let isAbsolute = false;

    for (let parent = this.container.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      const { overflowY, position } = getComputedStyle(parent);

      // An area that an absolute element is not placed against does not cut it off
      if (isAbsolute && position === 'static') {
        continue;
      }

      isAbsolute = position === 'absolute';

      if (overflowY !== 'visible') {
        const area = parent.getBoundingClientRect();
        const contentLeft = area.left + parent.clientLeft;

        areaTop = Math.max(areaTop, area.top);
        areaBottom = Math.min(areaBottom, area.bottom);
        areaLeft = Math.max(areaLeft, contentLeft);
        // Without the scrollbar
        areaRight = Math.min(areaRight, contentLeft + parent.clientWidth);
      }
    }

    // The width goes first: a narrower list wraps its options and gets higher
    const roomAcross = areaRight - areaLeft - 2 * LIST_MARGIN_PX;

    if (list.offsetWidth > roomAcross) {
      list.style.maxWidth = `${Math.max(roomAcross, 0)}px`;
    }

    // The offsets, unlike the position on the screen, do not count the transition of the list
    const listRight = trigger.left + this.container.clientLeft + list.offsetLeft + list.offsetWidth;
    const excess = listRight - (areaRight - LIST_MARGIN_PX);

    if (excess > 0) {
      list.style.left = `${list.offsetLeft - excess}px`;
    }

    const roomBelow = areaBottom - (trigger.top + this.container.clientTop + list.offsetTop) - LIST_MARGIN_PX;
    const roomAbove = trigger.top - areaTop - LIST_MARGIN_PX;
    const isUpward = list.offsetHeight > roomBelow && roomAbove > roomBelow;
    const room = isUpward ? roomAbove : roomBelow;

    this.container.classList.toggle('is-upward', isUpward);

    if (list.offsetHeight > room) {
      list.style.maxHeight = `${Math.max(room, 0)}px`;
    }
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

    // A click on the trigger of another list has already opened that one
    if (Select.opened === this) {
      Select.opened = null;
    }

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
   * Closes the open list, if there is one: its place and height fit only the size and the page it was opened with.
   */
  public static closeOpen(): void {
    Select.opened?.closeDropdown();
  }

  /**
   * Initializes the component on a select element. An already enhanced one is skipped.
   *
   * @param select - The native select element to enhance.
   * @param sharedValues - The values of a long list that many selects share, for a multiple select whose
   * markup has only the options of its choice, or none.
   */
  public static init(select: HTMLSelectElement, sharedValues?: readonly string[]): void {
    if (!select.parentNode || !Select.isEnhanced(select.parentNode)) {
      void new Select(select, sharedValues);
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

    if (instance.sharedValues) {
      if (Select.getChoice(instance.select).join() === Select.getChoice(next).join()) {
        return;
      }

      // The new choice may be missing in the list, which is filled again when it opens
      instance.select.replaceChildren(...Array.from(next.options));
      getRequiredElement(instance.container, '.discogs-submitter__select__options').replaceChildren();
      instance.items = [];
    }
    else if (instance.isMultiple) {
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
