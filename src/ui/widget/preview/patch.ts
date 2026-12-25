import { Select } from '@/ui/select';

/**
 * Builds the key that tells the fields and buttons of the preview apart. A field wrapper is known
 * by the first control inside it.
 *
 * @param element - An element of the preview.
 * @returns The key; the same for all elements without field metadata.
 */
function getKey(element: Element): string {
  const source = element.matches('.discogs-submitter__results__field')
    ? element.querySelector('[data-field]')
    : element;

  return ['data-field', 'data-index', 'data-subindex', 'aria-label']
    .map(name => source?.getAttribute(name) ?? '')
    .join('|');
}

/**
 * Tells whether an element on the page can be updated to become the next one.
 *
 * @param current - A node on the page.
 * @param next - The freshly rendered node.
 * @returns True when both stand for the same part of the preview.
 */
function isSame(current: Node, next: Node): boolean {
  if (next instanceof HTMLSelectElement) {
    return Select.isEnhanced(current);
  }

  if (current.nodeName !== next.nodeName) {
    return false;
  }

  return !(current instanceof Element && next instanceof Element) || getKey(current) === getKey(next);
}

/**
 * Updates one node on the page. The inline `style` is left alone: it holds the height of the field.
 *
 * @param current - The node on the page.
 * @param next - The freshly rendered node.
 */
function patchNode(current: Node, next: Node): void {
  if (next instanceof HTMLSelectElement) {
    Select.sync(current, next);

    return;
  }

  if (!(current instanceof Element && next instanceof Element)) {
    if (current.nodeValue !== next.nodeValue) {
      current.nodeValue = next.nodeValue;
    }

    return;
  }

  for (const { name } of Array.from(current.attributes)) {
    if (name !== 'style' && !next.hasAttribute(name)) {
      current.removeAttribute(name);
    }
  }

  for (const { name, value } of Array.from(next.attributes)) {
    if (current.getAttribute(name) !== value) {
      current.setAttribute(name, value);
    }
  }

  const isField = (node: Node) => node instanceof HTMLTextAreaElement || node instanceof HTMLInputElement;

  if (isField(current)) {
    const field = current as HTMLInputElement;
    const { value } = next as HTMLInputElement;

    // Assigning an equal value would still move the caret
    if (field.value !== value) {
      field.value = value;
    }

    return;
  }

  patchChildren(current, next);
}

/**
 * Makes the children of an element equal to freshly rendered ones and keeps the elements that are
 * already there. Replacing them would drop the focus, and a button replaced between `mousedown`
 * and `mouseup` never gets its `click`.
 *
 * @param current - The element on the page.
 * @param next - The detached element with the fresh children; new ones are moved out of it.
 */
export function patchChildren(current: Element, next: Element): void {
  let cursor = current.firstChild;

  for (const nextChild of Array.from(next.childNodes)) {
    let match: ChildNode | null = cursor;

    // Text has no key, so it is only compared with the node in its place
    while (match && !isSame(match, nextChild)) {
      match = nextChild instanceof Element ? match.nextSibling : null;
    }

    if (!match) {
      current.insertBefore(nextChild, cursor);

      continue;
    }

    while (cursor && cursor !== match) {
      const skipped: ChildNode = cursor;

      cursor = cursor.nextSibling;
      skipped.remove();
    }

    cursor = match.nextSibling;

    patchNode(match, nextChild);
  }

  while (cursor) {
    const rest: ChildNode = cursor;

    cursor = cursor.nextSibling;
    rest.remove();
  }
}

/**
 * Runs an update of a container. When it removes the focused control, the focus goes to the next
 * one that is left, or to the previous one after the last.
 *
 * @param container - The element with the controls.
 * @param update - Changes the content of the container.
 */
export function keepFocus(container: Element, update: () => void): void {
  const controls = Array.from(container.querySelectorAll<HTMLElement | SVGElement>('textarea, [tabindex="0"]'));
  const index = controls.findIndex(control => control === document.activeElement);

  update();

  if (index !== -1 && !controls[index].isConnected) {
    [...controls.slice(index), ...controls.slice(0, index).reverse()]
      .find(control => control.isConnected)
      ?.focus();
  }
}
