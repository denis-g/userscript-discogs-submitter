import { cleanString } from './string';

/**
 * Extracts text from multiple DOM elements matching a specific CSS selector.
 *
 * @param target - The CSS selector to match elements against.
 * @param parent - The contextual node to query inside. Defaults to `document`.
 * @param keepNewlines - Preserves `<br>` tags by replacing them with `\n` before extracting (default: false).
 * @returns An array of cleaned strings from the matched elements.
 *
 * @example
 * ```typescript
 * const texts = getManyTextFromTags('.artist-name');
 * ```
 */
export function getManyTextFromTags(target: string, parent: HTMLElement | Document | Element | null = null, keepNewlines = false): string[] {
  const context = parent || document;
  const results = Array.from(context.querySelectorAll(target));

  return results
    .map((element) => {
      if (keepNewlines) {
        const clone = element.cloneNode(true) as HTMLElement;

        clone.querySelectorAll('br').forEach((breakElement) => {
          breakElement.replaceWith('\n');
        });

        return cleanString(clone.textContent, false);
      }

      return cleanString(element.textContent);
    })
    .filter((text): text is string => Boolean(text));
}

/**
 * Extracts the inner text or a specific attribute value from a single DOM element.
 *
 * @param target - The CSS selector to match the element.
 * @param parent - The contextual node to query inside. Defaults to `document`.
 * @param attribute - Specific attribute to extract instead of text content (e.g. `href`, `content`).
 * @param keepNewlines - Preserves `<br>` tags by replacing them with `\n` before extracting (default: false).
 * @param visible - Whether to only extract text from immediate child text nodes (default: false).
 * @returns The extracted and cleaned string, or null if the element is missing or empty.
 *
 * @example
 * ```typescript
 * const url = getTextFromTag('meta[property="og:image"]', document, 'content');
 * ```
 */
export function getTextFromTag(target: string, parent: HTMLElement | Document | Element | ShadowRoot | null = null, attribute = '', keepNewlines = false, visible = false): string | null {
  const context = parent || document;
  const result = context.querySelector(target);
  let output = null;

  if (!result) {
    return null;
  }

  if (attribute) {
    output = cleanString(result.getAttribute(attribute));

    return output;
  }

  let elementToProcess: Element = result;

  if (keepNewlines) {
    const clone = result.cloneNode(true) as HTMLElement;

    clone.querySelectorAll('br').forEach((breakElement) => {
      breakElement.replaceWith('\n');
    });

    elementToProcess = clone;
  }

  if (visible) {
    output = getVisibleText(elementToProcess);
  }
  else {
    output = elementToProcess.textContent;
  }

  return cleanString(output, !keepNewlines);
}

/**
 * Extracts text only from immediate text nodes of a DOM element, ignoring text within nested child elements.
 * Note: This includes text that might be hidden via CSS (display: none, etc.) as long as it is a direct child.
 *
 * @param element - The DOM element to extract text from.
 * @returns The joined text from direct text nodes, or null if the element is missing or contains no child nodes.
 *
 * @example
 * ```typescript
 * // HTML: <div id="container">Direct text<span>Nested text</span></div>
 * const text = getVisibleText(document.querySelector('#container'));
 * console.log(text); // 'Direct text'
 * ```
 */
export function getVisibleText(element: HTMLElement | Element | null): string | null {
  if (element && element.childNodes.length > 0) {
    const text = Array.from(element.childNodes)
      .filter(node => node.nodeType === Node.TEXT_NODE)
      .map(node => node.textContent || '')
      .join('');

    return text;
  }

  return null;
}

/**
 * Adds a `<style>` tag to `<head>` unless one with this id is already there.
 *
 * @param id - The id of the tag.
 * @param css - The CSS text.
 *
 * @example
 * ```typescript
 * injectStyle(`${USERSCRIPT.ID}-widget-styles`, css);
 * ```
 */
export function injectStyle(id: string, css: string): void {
  if (document.getElementById(id)) {
    return;
  }

  const style = document.createElement('style');

  style.id = id;
  style.textContent = css;

  document.head.appendChild(style);
}

/**
 * Finds an element that our own template always renders. Not for store pages, where a missing
 * element is normal.
 *
 * @template T - The type of the element.
 * @param parent - The node to search in.
 * @param selector - The CSS selector of the element.
 * @returns The first matching element.
 * @throws When nothing matches: the template and the code no longer fit each other.
 *
 * @example
 * ```typescript
 * const footer = getRequiredElement(widget, '.discogs-submitter__footer');
 * ```
 */
export function getRequiredElement<T extends Element = HTMLElement>(parent: ParentNode, selector: string): T {
  const element = parent.querySelector<T>(selector);

  if (!element) {
    throw new Error(`Missing template element: ${selector}`);
  }

  return element;
}

/**
 * Wires both click and Enter/Space keyboard activation to the same handler. Use for elements
 * that act as buttons but aren't native `<button>` (DIVs/SVGs with `role="button"` and
 * `tabindex="0"`) so keyboard users get the same affordance. A held key fires the handler once.
 *
 * @param element - The element to wire.
 * @param handler - Activation callback.
 *
 * @example
 * ```typescript
 * bindActivation(getRequiredElement(container, '.is-close'), () => widget.close());
 * ```
 */
export function bindActivation(element: HTMLElement, handler: () => void): void {
  element.addEventListener('click', handler);

  element.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();

      if (!event.repeat) {
        handler();
      }
    }
  });
}
