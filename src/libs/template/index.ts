import { getValueByPath } from '@/utils/object';

/**
 * Rendering options.
 */
export interface RenderOptions {
  /** If true, clears the target container before rendering. */
  replace?: boolean;
}

/**
 * Renders a <template> element into live DOM using declarative directives.
 *
 * Supported directives:
 *   • data-loop="items"   – repeats element for each entry in data.items or object maps
 *   • data-if="expr"      – conditionally render elements based on boolean expressions
 *   • data-text="path"    – sets element textContent from data.path
 *   • data-value="path"   – sets the value of an input/textarea/select from data.path
 *   • data-attr="src:path"– sets HTML attributes (e.g., src, href, alt) from data.path
 *   • data-unwrap         – replaces the element with its children
 *   • <var>path</var>     – text placeholders resolved from data, including within loops
 *
 * @param template - The <template> node or HTML string to instantiate.
 * @param data - Arbitrary data object for binding.
 * @param domElement - Insertion point in the live DOM.
 * @param options - Optional parameters.
 * @param options.replace - If true, clears the target container before rendering.
 *
 * @example
 * ```typescript
 * const template = '<div>Hello <var>name</var>!</div>';
 * renderTemplate(template, { name: 'World' }, document.body);
 * ```
 */
export function renderTemplate(template: HTMLTemplateElement | string, data: any, domElement: HTMLElement, { replace = false }: RenderOptions = {}): void {
  // Optionally clear existing content
  if (replace) {
    domElement.textContent = '';
  }

  let templateElement: HTMLTemplateElement;

  if (typeof template === 'string') {
    templateElement = document.createElement('template');

    templateElement.innerHTML = template;
  }
  else {
    templateElement = template;
  }

  const fragment = templateElement.content.cloneNode(true) as DocumentFragment;

  walk(fragment, data);

  domElement.append(fragment);
}

/**
 * Resolves a directive path to text. An empty path means the current loop item itself.
 *
 * @param context - Current data context.
 * @param rawPath - The path from the directive.
 * @returns The value as text, empty when it is missing.
 */
function resolveText(context: any, rawPath: string): string {
  const path = rawPath.trim();
  const value = path === ''
    ? (context && typeof context === 'object' && '_value' in context ? context._value : context)
    : getValueByPath(context, path);

  return value != null ? String(value) : '';
}

/**
 * Tells whether only the children of an element belong in the output.
 *
 * @param element - The element to check.
 * @returns True for a `<var>` wrapper or an element with `data-unwrap`.
 */
function isWrapper(element: HTMLElement): boolean {
  return element.tagName === 'VAR' || 'unwrap' in element.dataset;
}

/**
 * Replaces a wrapper with its children and processes them. A wrapper at the root of the template
 * has no parent element and stays in place.
 *
 * @param element - The wrapper to unwrap.
 * @param context - Current data context.
 */
function unwrap(element: HTMLElement, context: any): void {
  const children = Array.from(element.childNodes);

  if (element.parentElement) {
    element.before(...children);
    element.remove();
  }

  for (const childNode of children) {
    walk(childNode, context);
  }
}

/**
 * Processes data-if directive.
 *
 * @param element - The element to check for data-if.
 * @param context - Current data context.
 * @returns True if the element was removed or unwrapped.
 */
function processIf(element: HTMLElement, context: any): boolean {
  if (!element.dataset.if) {
    return false;
  }

  const expression = element.dataset.if.trim();
  const isInverted = expression.startsWith('!');
  const path = isInverted ? expression.slice(1).trim() : expression;
  const isShown = Boolean(getValueByPath(context, path)) !== isInverted;

  element.removeAttribute('data-if');

  if (!isShown) {
    element.remove();

    return true;
  }

  if (isWrapper(element)) {
    unwrap(element, context);

    return true;
  }

  return false;
}

/**
 * Processes data-loop directive.
 *
 * @param element - The element to repeat.
 * @param context - Current data context.
 * @returns True if the element had the directive: the original is then replaced by its copies.
 */
function processLoop(element: HTMLElement, context: any): boolean {
  if (!element.dataset.loop) {
    return false;
  }

  const loopExpression = element.dataset.loop;
  const source = getValueByPath(context, loopExpression);
  const processItem = (itemContext: any) => {
    const clone = element.cloneNode(true) as HTMLElement;

    clone.removeAttribute('data-loop');

    walk(clone, itemContext);

    if (isWrapper(element)) {
      element.before(...Array.from(clone.childNodes));
    }
    else {
      element.before(clone);
    }
  };

  if (Array.isArray(source)) {
    const length = source.length;

    for (let index = 0; index < length; index++) {
      const item = source[index];
      const baseContext = (item && typeof item === 'object') ? { ...item } : { _value: item };
      const itemContext = {
        _value: item,
        ...baseContext,
        _index: index,
        _first: index === 0,
        _last: index === length - 1,
      };

      processItem(itemContext);
    }
  }
  else if (source && typeof source === 'object') {
    const entries = Object.entries(source);

    for (let index = 0; index < entries.length; index++) {
      const [key, value] = entries[index];
      const itemContext = Array.isArray(value)
        ? { _key: key, _value: value, _index: index }
        : (value && typeof value === 'object'
            ? { _value: value, ...value, _key: key, _index: index }
            : { _key: key, _value: value, _index: index });

      processItem(itemContext);
    }
  }
  else if (source != null) {
    throw new TypeError(`data for "${loopExpression}" must be array or object`);
  }

  element.remove();

  return true;
}

/**
 * Processes data-attr directive.
 *
 * @param element - The element to apply attributes to.
 * @param context - Current data context.
 */
function processAttr(element: HTMLElement, context: any): void {
  if (!element.dataset.attr) {
    return;
  }

  element.dataset.attr.split('|').forEach((binding) => {
    const [key, path] = binding.split(':');
    const value = getValueByPath(context, path);

    if (value != null) {
      if (key === 'class') {
        const classNames = String(value).trim().split(/\s+/).filter(Boolean);

        if (classNames.length) {
          element.classList.add(...classNames);
        }
      }
      else {
        element.setAttribute(key, String(value));
      }
    }
  });

  element.removeAttribute('data-attr');
}

/**
 * Processes data-text directive.
 *
 * @param element - The element to set text content for.
 * @param context - Current data context.
 */
function processText(element: HTMLElement, context: any): void {
  if (element.dataset.text == null) {
    return;
  }

  element.textContent = resolveText(context, element.dataset.text);

  element.removeAttribute('data-text');
}

/**
 * Processes the data-value directive by assigning the resolved value to the form element's
 * `value` property (for `<input>`, `<textarea>`, and `<select>`).
 *
 * @param element - The element to set the value on.
 * @param context - Current data context.
 */
function processValue(element: HTMLElement, context: any): void {
  // `data-value` is a form-field directive only. Other elements (e.g. a custom-select list item
  // storing its option value in a `data-value` attribute via `data-attr`) must keep the attribute.
  const isFormField = element instanceof HTMLInputElement
    || element instanceof HTMLTextAreaElement
    || element instanceof HTMLSelectElement;

  if (!isFormField || element.dataset.value == null) {
    return;
  }

  element.value = resolveText(context, element.dataset.value);

  element.removeAttribute('data-value');
}

/**
 * Processes <var> placeholders and data-unwrap.
 *
 * @param element - The element to process as a placeholder or unwrap.
 * @param context - Current data context.
 * @returns True if the element was replaced or unwrapped.
 */
function processVar(element: HTMLElement, context: any): boolean {
  if (element.tagName === 'VAR' && !element.firstElementChild) {
    element.replaceWith(document.createTextNode(resolveText(context, element.textContent ?? '')));

    return true;
  }

  if (isWrapper(element)) {
    unwrap(element, context);

    return true;
  }

  return false;
}

/**
 * Recursively processes a node and its children in place using declarative directives.
 *
 * @param node - The node to walk.
 * @param context - Current data context.
 */
function walk(node: Node, context: any): void {
  if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
    for (const child of Array.from(node.childNodes)) {
      walk(child, context);
    }

    return;
  }

  if (node.nodeType === Node.COMMENT_NODE) {
    node.parentElement?.removeChild(node);

    return;
  }

  if (node.nodeType === Node.ELEMENT_NODE) {
    const element = node as HTMLElement;

    // Ordered processors: Control flow first, then decorators, then placeholders/unwrapping
    if (processIf(element, context) || processLoop(element, context)) {
      return;
    }

    processAttr(element, context);
    processText(element, context);
    processValue(element, context);

    if (processVar(element, context)) {
      return;
    }

    // Normal element -> recurse into its children
    for (const child of Array.from(element.childNodes)) {
      walk(child, context);
    }
  }
}
