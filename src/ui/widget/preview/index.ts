import type { WidgetState } from '../types';
import type { ArtistCredit, DiscogsPayload, ReleaseData, TrackData } from '@/types';
import { CREDIT_ROLES, DEFAULT_FILE_FORMAT, NO_CATALOG_NUMBER } from '@/config';
import { mapToPayload } from '@/domain/mapper';
import { get24BitFormats, getDefaultFormatText, resolveFormatText } from '@/domain/normalizers/format';
import { Select } from '@/ui/select';
import { getRequiredElement } from '@/utils/dom';
import { getValueByPath, setValueByPath } from '@/utils/object';
import { handleFieldKeydown } from './keyboard';
import { keepFocus, patchChildren } from './patch';
import { renderFragment } from './renderer';
import { resolveCollectionPath, resolveEntryRemoval, resolvePath } from './resolver';

/**
 * Side-effects performed after the preview renders. Allows the widget shell to update
 * sibling controllers (header, status, submit button) without coupling them to preview internals.
 */
export interface PreviewControllerHooks {
  /**
   * Called after every successful preview render so the shell can update the header, status, and submit button.
   * Gets the payload as JSON and the number of empty fields that Discogs needs.
   */
  onRendered: (_rawJson: string, _emptyFieldCount: number) => void;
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
 * Pairs the artists of the release with the same ones of a track, in any order.
 *
 * @param releaseArtists - The artists of the release.
 * @param trackArtists - The artists of the track.
 * @returns The entry of the track by the one of the release, or `null` when the artists differ.
 */
function linkArtists(releaseArtists: ArtistCredit[], trackArtists: ArtistCredit[]): Map<ArtistCredit, ArtistCredit> | null {
  const links = new Map<ArtistCredit, ArtistCredit>();
  const rest = [...trackArtists];

  for (const artist of releaseArtists) {
    const index = rest.findIndex(other => isSameName(other.name, artist.name));

    if (index === -1) {
      return null;
    }

    links.set(artist, rest.splice(index, 1)[0]);
  }

  return rest.length ? null : links;
}

/**
 * Counts the fields that Discogs needs and that are empty: the title, the label and the track titles.
 * The template marks the same fields with `is-check`.
 *
 * @param release - The release with the edits of the user.
 * @returns The number of the empty ones.
 */
function countEmptyFields(release: ReleaseData): number {
  return [release.title, release.label, ...release.tracks.map(track => track.title)].filter(value => !value).length;
}

/**
 * Owns the preview pane: maps `editedData` into the Discogs payload, renders the HTML,
 * wires field-level edit/restore handlers, renames an edited artist in the whole release, credits
 * included, and repeats the other edits of the release artists in the tracks that had the same ones.
 */
export class PreviewController {
  private readonly state: WidgetState;
  private readonly contentElement: HTMLElement;
  private readonly hooks: PreviewControllerHooks;
  /**
   * The parsed state of every artist/credit entry: its index changes when another one is removed.
   * An entry the user added has none.
   */
  private originals = new WeakMap<ArtistCredit, ArtistCredit>();
  /**
   * The tracks parsed with the artists of the release, which follow its edits: each release artist
   * with its entry in the track. Adding or removing an artist in a track takes it out of here.
   */
  private readonly followers = new Map<TrackData, Map<ArtistCredit, ArtistCredit>>();
  /** The data `originals` and `followers` were built for. */
  private originalsSource: ReleaseData | null = null;
  /** The last name of an entry the user cleared: typing the new one still renames the same artist. */
  private readonly clearedNames = new WeakMap<ArtistCredit, string>();
  /** A pointer is pressed in the preview, or Tab is moving the focus: the controls must stay in place. */
  private isRenderHeld = false;
  /** An edit was stored while the render was held and is not rendered yet. */
  private isRenderPending = false;
  /** The key held now has used a button, which may have moved the focus to a field. */
  private isButtonKeyHeld = false;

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
      path => this.canRestore(path),
    );

    keepFocus(this.contentElement, () => patchChildren(this.contentElement, fresh));

    for (const selector of ['.is-format', '.is-description', '.is-country']) {
      Select.init(getRequiredElement<HTMLSelectElement>(this.contentElement, selector));
    }

    this.contentElement.querySelectorAll<HTMLSelectElement>('select.is-role').forEach(select => Select.init(select, CREDIT_ROLES));

    this.autosizeAll();

    this.hooks.onRendered(rawJsonString, countEmptyFields(this.state.editedData));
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

      this.isButtonKeyHeld &&= event.repeat;

      if (target.classList.contains('is-edit')) {
        // The key must not type into the field that got the focus from the button
        if (this.isButtonKeyHeld) {
          event.preventDefault();
          event.stopPropagation();

          return;
        }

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
            this.isButtonKeyHeld = true;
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
        this.autosizeTextareas([target]);
      }
    });

    // Another dock side or a resized window gives the fields another width, and their text other lines
    let width = 0;

    new ResizeObserver(() => {
      if (this.contentElement.offsetWidth !== width) {
        width = this.contentElement.offsetWidth;

        this.autosizeAll();
      }
    }).observe(this.contentElement);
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
   * Gives the free text of the selected format that a release has until the user edits it.
   *
   * @returns The default text, empty for a format without one.
   */
  private getDefaultFormatText(): string {
    return getDefaultFormatText(
      this.state.selectedFormat || DEFAULT_FILE_FORMAT,
      get24BitFormats(this.state.editedData, this.state.currentDigitalStore?.supports),
    );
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

      if (!this.state.isFormatTextEdited) {
        this.state.formatText = this.getDefaultFormatText();
      }

      this.render();
    }
    else if (target.classList.contains('is-description')) {
      const select = target as HTMLSelectElement;

      this.state.selectedDescriptions = Array.from(select.selectedOptions).map(option => option.value);

      this.render();
    }
    else if (target.classList.contains('is-edit') && this.state.editedData) {
      // Discogs separates the roles of one credit with a comma
      const value = target instanceof HTMLSelectElement && target.multiple
        ? Array.from(target.options).filter(option => option.selected).map(option => option.value).join(', ')
        : (target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value;
      const isBlank = target.classList.contains('is-check') && !value.trim();

      // Spaces alone leave a needed field empty
      this.updateEditedData(target, isBlank ? '' : value);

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
   * Fits the height of every field to its text. The fields are lower while they are measured, which
   * would move a preview scrolled to its end: every pane gets its position back.
   */
  private autosizeAll(): void {
    const panes = [this.contentElement, ...this.contentElement.querySelectorAll('.discogs-submitter__results, .discogs-submitter__results__tracks')];
    const positions = panes.map(pane => pane.scrollTop);

    this.autosizeTextareas(this.contentElement.querySelectorAll<HTMLTextAreaElement>('textarea.is-edit'));

    panes.forEach((pane, index) => {
      pane.scrollTop = positions[index];
    });
  }

  /**
   * Grows editable textareas to fit their content: long values wrap and the field expands
   * vertically instead of overflowing. Resetting `height` to `auto` first lets the field also
   * shrink when content is removed. This is the cross-browser fallback for `field-sizing: content`.
   * All heights are read before the first one is written: the browser then lays the page out once,
   * not once per field.
   *
   * @param textareas - The editable textareas to size.
   */
  private autosizeTextareas(textareas: Iterable<HTMLTextAreaElement>): void {
    const fields = Array.from(textareas);

    fields.forEach((field) => {
      field.style.height = 'auto';
    });

    // `scrollHeight` has no borders, the height of the field includes them
    const heights = fields.map(field => field.scrollHeight + field.offsetHeight - field.clientHeight);

    fields.forEach((field, index) => {
      field.style.height = `${heights[index]}px`;
    });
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

    const restoreButton = target.closest('.discogs-submitter__button.is-restore');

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
   * still have the same order, and finds the tracks that follow the artists of the release.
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

    this.followers.clear();

    for (const track of editedData.tracks) {
      const links = linkArtists(editedData.artists ?? [], track.artists ?? []);

      if (links) {
        this.followers.set(track, links);
      }
    }
  }

  /**
   * Lets a track keep its artists from now on, whatever changes in the release.
   *
   * @param arrayPath - The path of the collection the user added an entry to or removed one from.
   */
  private stopFollowing(arrayPath: string): void {
    const trackPath = arrayPath.match(/^(tracks\.\d+)\.artists$/)?.[1];
    const track = trackPath && getValueByPath<TrackData>(this.state.editedData, trackPath);

    if (!track) {
      return;
    }

    // An artist added in the release that never had a name would not get one here
    for (const linked of this.followers.get(track)?.values() ?? []) {
      const isNameless = !linked.name.trim() && !this.originals.has(linked) && !this.clearedNames.has(linked);

      if (isNameless && track.artists.includes(linked)) {
        track.artists.splice(track.artists.indexOf(linked), 1);
      }
    }

    this.followers.delete(track);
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
   * Tells whether a field needs a restore button: its value on the screen differs from the parsed one.
   *
   * @param path - The dot-notation path of the field in `editedData`.
   * @returns False for an unchanged field and for an entry the user added.
   */
  private canRestore(path: string): boolean {
    const originalValue = this.getOriginalValue(path);

    if (originalValue === undefined && this.getNamedEntry(path)) {
      return false;
    }

    const toShown = (value: unknown) => value || (path === 'number' ? NO_CATALOG_NUMBER : '');

    return toShown(getValueByPath(this.state.editedData, path)) !== toShown(originalValue);
  }

  /**
   * Puts the parsed value back into the field of a "restore" button and re-renders. The button is
   * gone then, so the focus goes to its field.
   *
   * @param element - The restore button sharing its sibling field's `data-field`/index metadata.
   */
  private handleRestore(element: HTMLElement): void {
    const path = resolvePath(element);

    if (!path || !this.state.originalData || !this.state.editedData) {
      return;
    }

    const originalValue = this.getOriginalValue(path);
    const entry = this.getNamedEntry(path);

    if (entry && typeof originalValue === 'string') {
      this.restoreArtist(entry, originalValue);
    }
    else {
      setValueByPath(this.state.editedData, path, originalValue);
    }

    const field = element.closest('.discogs-submitter__results__field')
      ?.querySelector<HTMLElement>(`.is-edit[data-field="${element.dataset.field}"]`);

    this.render();
    this.focusField(field);
  }

  /**
   * Moves the focus to a field. A select is hidden inside its custom UI, whose trigger gets the focus.
   *
   * @param field - The field, if it was found.
   */
  private focusField(field?: HTMLElement | null): void {
    const target = field instanceof HTMLSelectElement
      ? field.parentElement?.querySelector<HTMLElement>('[role="combobox"]')
      : field;

    target?.focus();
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

    collection.push(entry);

    if (arrayPath === 'artists') {
      for (const [track, links] of this.followers) {
        const linked = { ...entry };

        track.artists.push(linked);
        links.set(entry, linked);
      }
    }

    this.stopFollowing(arrayPath);

    this.render();

    const entryPath = `${arrayPath}.${collection.length - 1}.`;

    this.focusField(
      Array.from(this.contentElement.querySelectorAll<HTMLElement>('.is-edit'))
        .find(field => resolvePath(field).startsWith(entryPath)),
    );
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
      const [entry] = collection.splice(removal.index, 1);

      // Only an artist of the release has linked entries
      for (const [track, links] of this.followers) {
        const linked = links.get(entry);

        if (linked) {
          track.artists.splice(track.artists.indexOf(linked), 1);
          links.delete(entry);
          this.closeArtists(track.artists);
        }
      }

      this.stopFollowing(removal.arrayPath);
      this.closeArtists(collection);

      this.render();
    }
  }

  /**
   * Gives the last artist the default join: the artist it led to is gone, and its field with it.
   *
   * @param artists - The artists or credits left after a removal; credits have no join.
   */
  private closeArtists(artists: ArtistCredit[]): void {
    const last = artists.at(-1);

    if (last?.join) {
      last.join = ',';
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
      this.state.isFormatTextEdited = resolveFormatText(this.state.selectedFormat, value) !== this.getDefaultFormatText();
    }
    else {
      const entry = this.getNamedEntry(path);

      if (entry) {
        this.renameArtist(entry, value);
      }
      else {
        this.changeLinkedJoins(path, value);

        setValueByPath(this.state.editedData, path, value);
      }
    }
  }

  /**
   * Changes the join of a release artist in the tracks that follow the release, unless a track
   * joins the artist in its own way.
   *
   * @param path - The dot-notation path of the edited field, which may be any other one.
   * @param value - The new join.
   */
  private changeLinkedJoins(path: string, value: string): void {
    const entryPath = path.match(/^(artists\.\d+)\.join$/)?.[1];
    const entry = entryPath && getValueByPath<ArtistCredit>(this.state.editedData, entryPath);

    if (!entry) {
      return;
    }

    for (const links of this.followers.values()) {
      const linked = links.get(entry);

      if (linked && linked.join === entry.join) {
        linked.join = value;
      }
    }
  }

  /**
   * Finds the entries added together with a given one, in the release and in the tracks that follow
   * it: they have no name to be found by until the first of them is named.
   *
   * @param entry - An entry without a name.
   * @returns The entries of the same artist that have no name either.
   */
  private getBlankPeers(entry: ArtistCredit): ArtistCredit[] {
    const pairs = Array.from(this.followers.values()).flatMap(links => Array.from(links));
    const releaseEntry = pairs.find(pair => pair.includes(entry))?.[0];

    return pairs
      .filter(([artist]) => artist === releaseEntry)
      .flat()
      .filter(peer => !peer.name.trim());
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
   * track artists and all credits. An entry that never had a name has only the ones added with it.
   *
   * @param entry - The entry the user edits or restores.
   * @returns The entries with that name, the given one included unless its name is cleared.
   */
  private getNamesakes(entry: ArtistCredit): ArtistCredit[] {
    const { editedData } = this.state;
    const name = entry.name.trim() ? entry.name : this.clearedNames.get(entry) ?? '';

    if (!editedData) {
      return [];
    }

    if (!name) {
      return this.getBlankPeers(entry);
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

      // An empty parsed name counts too: a page without an artist gives one to the release and the tracks
      if (parsedName !== undefined && isSameName(parsedName, originalName)) {
        namesake.name = parsedName;
      }
    }

    this.clearedNames.delete(entry);

    entry.name = originalName;
  }
}
