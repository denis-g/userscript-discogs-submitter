import type { WidgetState } from '../types';
import type { ArtistCredit, DiscogsPayload, ReleaseData } from '@/types';
import { DEFAULT_FILE_FORMAT } from '@/config';
import { mapToPayload } from '@/domain/mapper';
import { resolveFormatText } from '@/domain/normalizers/format';
import { Select } from '@/ui/select';
import { getRequiredElement } from '@/utils/dom';
import { cloneDeep, getValueByPath, setValueByPath } from '@/utils/object';
import { handleFieldKeydown } from './keyboard';
import { keepFocus, patchChildren } from './patch';
import { renderFragment } from './renderer';
import { resolveCollectionPath, resolveEntryRemoval, resolvePath } from './resolver';

/**
 * Side-effects performed after the preview renders. Allows the widget shell to update
 * sibling controllers (header, status, submit button) without coupling them to preview internals.
 */
export interface PreviewControllerHooks {
  /** Called after every successful preview render so the shell can update the header, status, and submit button. */
  onRendered: (_rawJson: string) => void;
}

/** What a button of the preview does. */
type PreviewAction = 'add' | 'remove' | 'date' | 'restore';

/**
 * Compares two artist names without case and outer spaces.
 *
 * @param left - The first name.
 * @param right - The second name.
 * @returns True when both name the same artist.
 */
function isSameName(left: string | undefined, right: string): boolean {
  return (left || '').trim().toLowerCase() === right.trim().toLowerCase();
}

/**
 * Owns the preview pane: maps `editedData` into the Discogs payload, renders the HTML,
 * wires field-level edit/restore handlers, and renames an edited artist in the whole release,
 * credits included.
 */
export class PreviewController {
  private readonly state: WidgetState;
  private readonly contentElement: HTMLElement;
  private readonly hooks: PreviewControllerHooks;
  /** Artist/credit entries the user added this session; tracked by reference so they never show a restore button. */
  private readonly addedEntries = new WeakSet<ArtistCredit>();
  /** The parsed state of every artist/credit entry: its index changes when another one is removed. */
  private originals = new WeakMap<ArtistCredit, ArtistCredit>();
  /** The data `originals` was built for. */
  private originalsSource: ReleaseData | null = null;
  /** The last name of an entry the user cleared: typing the new one still renames the same artist. */
  private readonly clearedNames = new WeakMap<ArtistCredit, string>();
  /** A pointer is pressed in the preview, or Tab is moving the focus: the controls must stay in place. */
  private isRenderHeld = false;
  /** An edit was stored while the render was held and is not rendered yet. */
  private isRenderPending = false;

  /**
   * @param state - Shared widget state (read+write).
   * @param contentElement - The `.discogs-submitter__content` container hosting the preview.
   * @param hooks - Callbacks invoked after every render so the shell can react.
   */
  constructor(state: WidgetState, contentElement: HTMLElement, hooks: PreviewControllerHooks) {
    this.state = state;
    this.contentElement = contentElement;
    this.hooks = hooks;
  }

  /**
   * Finalizes the Discogs payload from the current `editedData` and updates the preview in place.
   * Initializes the custom `<select>` widgets and notifies the shell via `hooks.onRendered`.
   */
  public render(): void {
    this.isRenderPending = false;

    if (!this.state.editedData || !this.state.currentDigitalStore) {
      return;
    }

    this.collectOriginals();

    const previewObject = this.updatePayload(this.state.editedData)._previewObject;
    const rawJsonString = JSON.stringify(previewObject, null, 2);
    const fresh = document.createElement('div');

    renderFragment(
      previewObject,
      {
        selectedFormat: this.state.selectedFormat || DEFAULT_FILE_FORMAT,
        selectedDescriptions: this.state.selectedDescriptions,
        formatText: this.state.formatText,
        supports: this.state.currentDigitalStore.supports,
      },
      fresh,
      this.state.editedData,
      this.addedEntries,
    );

    keepFocus(this.contentElement, () => patchChildren(this.contentElement, fresh));

    for (const selector of ['.is-format', '.is-description', '.is-country']) {
      Select.init(getRequiredElement<HTMLSelectElement>(this.contentElement, selector));
    }

    this.contentElement.querySelectorAll<HTMLTextAreaElement>('textarea.is-edit').forEach(textarea => this.autosizeTextarea(textarea));

    this.hooks.onRendered(rawJsonString);
  }

  /**
   * Maps the edited data to the payload that "Submit" sends.
   *
   * @param editedData - The release with the edits of the user.
   * @returns The payload, also stored in the widget state.
   */
  private updatePayload(editedData: ReleaseData): DiscogsPayload {
    this.state.formatText = resolveFormatText(this.state.selectedFormat, this.state.formatText);

    this.state.currentPayload = mapToPayload(editedData, unsafeWindow.location.href, {
      format: this.state.selectedFormat || DEFAULT_FILE_FORMAT,
      descriptions: this.state.selectedDescriptions,
      formatText: this.state.formatText,
      country: editedData.country || '',
    });

    return this.state.currentPayload;
  }

  /**
   * Wires every preview-scoped DOM event to the `.discogs-submitter__content` container.
   * Must be called exactly once, from `Widget.init`: a second call would add the listeners again.
   */
  public bindEvents(): void {
    this.contentElement.addEventListener('pointerdown', event => this.trackPointer(event), true);

    this.contentElement.addEventListener('change', event => this.handleChange(event));

    this.contentElement.addEventListener('click', (event) => {
      const action = this.resolveActionButton(event.target as HTMLElement);

      if (action) {
        this.runAction(action.kind, action.button);
      }
    });

    this.contentElement.addEventListener('keydown', (event) => {
      const target = event.target as HTMLElement;

      if (target.classList.contains('is-edit')) {
        handleFieldKeydown(event);

        // The edit is reported while the focus is on its way: a render now could remove the next control
        if (event.key === 'Tab' && !this.isRenderHeld) {
          this.isRenderHeld = true;
          this.releaseRender();
        }

        return;
      }

      // Keyboard activation for action buttons (mirrors the delegated click handler above)
      if (event.key === 'Enter' || event.key === ' ') {
        const action = this.resolveActionButton(target);

        if (action) {
          event.preventDefault();

          if (!event.repeat) {
            this.runAction(action.kind, action.button);
          }
        }
      }
    });

    this.contentElement.addEventListener('keyup', (event) => {
      if ((event.target as HTMLElement).classList.contains('is-edit')) {
        event.stopPropagation();
      }
    });

    // Keep auto-height textareas sized to their content as the user types
    this.contentElement.addEventListener('input', (event) => {
      const target = event.target;

      if (target instanceof HTMLTextAreaElement && target.classList.contains('is-edit')) {
        // A growing role takes the width of the name next to it, whose text then needs more lines
        target.closest('.discogs-submitter__results__field')
          ?.querySelectorAll<HTMLTextAreaElement>('textarea.is-edit')
          .forEach(textarea => this.autosizeTextarea(textarea));
      }
    });
  }

  /**
   * Marks the pointer as pressed until it is released anywhere on the page. The `click` comes right
   * after the release, so the postponed render waits for the next task. A press that opens the context
   * menu is not tracked: the menu may take its release.
   *
   * @param event - The `pointerdown` event.
   */
  private trackPointer(event: PointerEvent): void {
    if (this.isRenderHeld || event.button > 0 || event.ctrlKey) {
      return;
    }

    this.isRenderHeld = true;

    const release = () => {
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', release, true);

      this.releaseRender();
    };

    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
  }

  /**
   * Lets the postponed render run once the browser has finished the current action.
   */
  private releaseRender(): void {
    setTimeout(() => {
      this.isRenderHeld = false;

      if (this.isRenderPending) {
        this.render();
      }
    });
  }

  /**
   * Clears the preview content so the next parse starts from a blank slate.
   */
  public clear(): void {
    this.contentElement.innerHTML = '';
  }

  /**
   * Stores the changed format, descriptions or field and renders the result.
   *
   * @param event - The `change` event of a control in the preview.
   */
  private handleChange(event: Event): void {
    const target = event.target as HTMLElement;

    if (target.classList.contains('is-format')) {
      this.state.selectedFormat = (target as HTMLSelectElement).value;

      this.render();
    }
    else if (target.classList.contains('is-description')) {
      const select = target as HTMLSelectElement;

      this.state.selectedDescriptions = Array.from(select.selectedOptions).map(option => option.value);

      this.render();
    }
    else if (target.classList.contains('is-edit') && this.state.editedData) {
      const value = (target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value;

      this.updateEditedData(target, value);

      // Pressing a button leaves the edited field first: a render now could move the button away
      // from the pointer before its click. The payload does not wait: "Submit" may come before the render.
      if (this.isRenderHeld) {
        this.isRenderPending = true;
        this.updatePayload(this.state.editedData);
      }
      else {
        this.render();
      }
    }
  }

  /**
   * Grows an editable `<textarea>` to fit its content: long values wrap and the field expands
   * vertically instead of overflowing. Resetting `height` to `auto` first lets the field also
   * shrink when content is removed. This is the cross-browser fallback for `field-sizing: content`.
   *
   * @param textarea - The editable textarea to size.
   */
  private autosizeTextarea(textarea: HTMLTextAreaElement): void {
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
  }

  /**
   * Maps an event target to the preview action button it belongs to, matching add, remove,
   * date, restore in this order. Shared by the click and keyboard handlers.
   *
   * @param target - The event target.
   * @returns The matched action kind and its button, or `null` when the target is not an action button.
   */
  private resolveActionButton(target: HTMLElement): { kind: PreviewAction; button: HTMLElement } | null {
    const addButton = target.closest('.discogs-submitter__button.is-add');

    if (addButton) {
      return { kind: 'add', button: addButton as HTMLElement };
    }

    const removeButton = target.closest('.discogs-submitter__button.is-remove');

    if (removeButton) {
      return { kind: 'remove', button: removeButton as HTMLElement };
    }

    const dateButton = target.closest('.discogs-submitter__button.is-date');

    if (dateButton) {
      return { kind: 'date', button: dateButton as HTMLElement };
    }

    const restoreButton = target.closest('.discogs-submitter__results__field .discogs-submitter__button');

    if (restoreButton) {
      return { kind: 'restore', button: restoreButton as HTMLElement };
    }

    return null;
  }

  /**
   * Dispatches a resolved preview action to its handler.
   *
   * @param kind - The action kind from `resolveActionButton`.
   * @param button - The button element carrying the action's metadata.
   */
  private runAction(kind: PreviewAction, button: HTMLElement): void {
    if (kind === 'add') {
      this.handleAdd(button);
    }
    else if (kind === 'remove') {
      this.handleRemove(button);
    }
    else if (kind === 'date') {
      getRequiredElement<HTMLInputElement>(this.contentElement, 'input.is-date-picker').showPicker();
    }
    else {
      this.handleRestore(button);
    }
  }

  /**
   * Pairs the entries of freshly parsed (or fully restored) data with their originals, while both
   * still have the same order.
   */
  private collectOriginals(): void {
    const { editedData, originalData } = this.state;

    if (!editedData || !originalData || this.originalsSource === editedData) {
      return;
    }

    this.originalsSource = editedData;
    this.originals = new WeakMap();

    const pair = (entries: ArtistCredit[] = [], originals: ArtistCredit[] = []) => {
      entries.forEach((entry, index) => {
        if (originals[index]) {
          this.originals.set(entry, originals[index]);
        }
      });
    };

    for (const [index, holder] of [editedData, ...editedData.tracks].entries()) {
      const original = [originalData, ...originalData.tracks][index];

      pair(holder.artists, original?.artists);
      pair(holder.extraartists, original?.extraartists);
    }
  }

  /**
   * Reads the parsed value of a field.
   *
   * @param path - The dot-notation path of the field in `editedData`.
   * @returns The parsed value, or `undefined` for an entry the user added.
   */
  private getOriginalValue(path: string): unknown {
    const entryMatch = path.match(/^(.*artists\.\d+)\.(\w+)$/);

    if (!entryMatch) {
      return getValueByPath(this.state.originalData, path);
    }

    const entry = getValueByPath<ArtistCredit>(this.state.editedData, entryMatch[1]);

    return entry && getValueByPath(this.originals.get(entry), entryMatch[2]);
  }

  /**
   * Puts the parsed value back into the field of a "restore" button and re-renders.
   *
   * @param element - The restore button sharing its sibling field's `data-field`/index metadata.
   */
  private handleRestore(element: HTMLElement): void {
    const path = resolvePath(element);

    if (!path || !this.state.originalData || !this.state.editedData) {
      return;
    }

    if (path === 'formatText') {
      this.state.formatText = '';
    }
    else {
      const originalValue = this.getOriginalValue(path);
      const entry = this.getNamedEntry(path);

      if (entry && typeof originalValue === 'string') {
        this.restoreArtist(entry, originalValue);
      }
      else {
        // Deep copy for object values (e.g. an entire track) so subsequent edits don't mutate originalData
        const valueToRestore = typeof originalValue === 'object' && originalValue !== null
          ? cloneDeep(originalValue)
          : originalValue;

        setValueByPath(this.state.editedData, path, valueToRestore);
      }
    }

    this.render();
  }

  /**
   * Appends a new blank entry to the artist/credit collection targeted by an "add" button and
   * re-renders. Credits get an empty `role`; artists get a default `,` join. The first field of
   * the new entry gets the focus.
   *
   * @param element - The add button carrying the collection's `data-field` (and track `data-index`).
   */
  private handleAdd(element: HTMLElement): void {
    if (!this.state.editedData) {
      return;
    }

    const arrayPath = resolveCollectionPath(element);

    if (!arrayPath) {
      return;
    }

    const collection = getValueByPath<ArtistCredit[]>(this.state.editedData, arrayPath);

    if (!Array.isArray(collection)) {
      return;
    }

    const entry: ArtistCredit = arrayPath.endsWith('extraartists') ? { name: '', role: '' } : { name: '', join: ',' };

    this.addedEntries.add(entry);
    collection.push(entry);

    this.render();

    const entryPath = `${arrayPath}.${collection.length - 1}.`;

    Array.from(this.contentElement.querySelectorAll<HTMLTextAreaElement>('textarea.is-edit'))
      .find(textarea => resolvePath(textarea).startsWith(entryPath))
      ?.focus();
  }

  /**
   * Removes the artist/credit entry targeted by a "remove" button and re-renders.
   *
   * @param element - The remove button sharing its sibling field's `data-field`/index metadata.
   */
  private handleRemove(element: HTMLElement): void {
    if (!this.state.editedData) {
      return;
    }

    const removal = resolveEntryRemoval(element);

    if (!removal) {
      return;
    }

    const collection = getValueByPath<ArtistCredit[]>(this.state.editedData, removal.arrayPath);

    if (Array.isArray(collection)) {
      collection.splice(removal.index, 1);

      this.render();
    }
  }

  /**
   * Stores the new value of an edited field; a new artist name goes to the whole release.
   *
   * @param element - The edited field.
   * @param value - Its new value.
   */
  private updateEditedData(element: HTMLElement, value: string): void {
    const path = resolvePath(element);

    if (!path || !this.state.editedData) {
      return;
    }

    if (path === 'formatText') {
      this.state.formatText = value;
    }
    else {
      const entry = this.getNamedEntry(path);

      if (entry) {
        this.renameArtist(entry, value);
      }
      else {
        setValueByPath(this.state.editedData, path, value);
      }
    }
  }

  /**
   * Finds the artist or credit whose name a path points to.
   *
   * @param path - The dot-notation path of a field.
   * @returns The entry, or `null` for any other field.
   */
  private getNamedEntry(path: string): ArtistCredit | null {
    const match = path.match(/^(.*artists\.\d+)\.name$/);

    return match ? getValueByPath<ArtistCredit>(this.state.editedData, match[1]) ?? null : null;
  }

  /**
   * Collects the entries with the name of the given one from the whole release: its artists, the
   * track artists and all credits. An entry without a name has no namesakes.
   *
   * @param entry - The entry the user edits or restores.
   * @returns The entries with that name, the given one included unless its name is cleared.
   */
  private getNamesakes(entry: ArtistCredit): ArtistCredit[] {
    const { editedData } = this.state;
    const name = entry.name.trim() ? entry.name : this.clearedNames.get(entry) ?? '';

    if (!editedData || !name) {
      return [];
    }

    return [editedData, ...editedData.tracks]
      .flatMap(holder => [...holder.artists ?? [], ...holder.extraartists ?? []])
      .filter(other => isSameName(other.name, name));
  }

  /**
   * Renames an artist in the whole release, so a typo is fixed once, wherever it was noticed.
   * Clearing a field stays local until the new name is typed.
   *
   * @param entry - The edited entry.
   * @param newName - Its new name.
   */
  private renameArtist(entry: ArtistCredit, newName: string): void {
    if (newName.trim()) {
      this.getNamesakes(entry).forEach((namesake) => {
        namesake.name = newName;
      });
      this.clearedNames.delete(entry);
    }
    else if (entry.name.trim()) {
      this.clearedNames.set(entry, entry.name);
    }

    entry.name = newName;
  }

  /**
   * Restores the parsed name in the whole release. An artist that only got the same name by a
   * rename had another parsed one and is left alone.
   *
   * @param entry - The restored entry.
   * @param originalName - Its parsed name.
   */
  private restoreArtist(entry: ArtistCredit, originalName: string): void {
    for (const namesake of this.getNamesakes(entry)) {
      const parsedName = this.originals.get(namesake)?.name;

      if (parsedName && isSameName(parsedName, originalName)) {
        namesake.name = parsedName;
      }
    }

    this.clearedNames.delete(entry);

    entry.name = originalName;
  }
}
