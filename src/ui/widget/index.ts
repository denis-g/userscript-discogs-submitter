import type { WidgetState } from './types';
import type { DockSide, StoreAdapter } from '@/types';
import { DEFAULT_COUNTRY, DEFAULT_FILE_FORMAT, USERSCRIPT, VARIOUS_ARTIST_NAME } from '@/config';
import { mapToPayload } from '@/domain/mapper';
import { removeRepeatedGuests } from '@/domain/normalizers/artists';
import { extractFormatFromTitle, get24BitFormats, getDefaultFormatText } from '@/domain/normalizers/format';
import { isDistributor, normalizeLabel } from '@/domain/normalizers/label';
import { loadSetting, saveSetting } from '@/libs/storage';
import { renderTemplate } from '@/libs/template';
import { Select } from '@/ui/select';
import { getRequiredElement, injectStyle } from '@/utils/dom';
import { cloneDeep } from '@/utils/object';
import { escapeHtml } from '@/utils/string';
import { isHttpUrl, isWebarchive } from '@/utils/url';
import { AboutController } from './about';
import { HeaderController } from './header';
import { LoaderController } from './loader';
import { PreviewController } from './preview';
import { ResizeController } from './resize';
import { StatusController } from './status';
import { SubmissionController } from './submission';
import template from './template.html?raw';
import { ThemeController } from './theme';
import { createWidgetState } from './types';

/**
 * Aggregated CSS payload built from every `styles.css` co-located inside `src/ui/widget/`.
 * Auto-discovered via `import.meta.glob` so adding a new sub-controller folder with its own
 * `styles.css` requires no wiring here.
 */
const WIDGET_CSS = Object.values(
  import.meta.glob('./**/styles.css', { eager: true, query: '?inline', import: 'default' }),
).join('\n') as string;
const WIDGET_STYLES_ID = `${USERSCRIPT.ID}-widget-styles`;
const DOCK_SIDE_SETTING = 'dock-side';
/** How long the debug button shows whether the copy worked. */
const DEBUG_FEEDBACK_DURATION_MS = 2000;

/**
 * Lifecycle callbacks the app shell can wire into the widget so it can sync siblings
 * (inject button visibility, position class, etc.) without the widget needing to know
 * about them.
 */
export interface WidgetHooks {
  /** Fired right after the widget starts opening (animation in flight). */
  onOpen?: () => void;
  /** Fired when the widget is closed (via header button or `reset()`). Safe to call repeatedly. */
  onClose?: () => void;
  /** Fired with the saved side by `init()`, then when the user docks the widget to a different side. */
  onPositionChange?: (_side: DockSide) => void;
}

/**
 * Top-level orchestrator for the floating widget. Owns the shared state, builds the DOM,
 * composes per-concern controllers (theme, resize, header, loader, status, preview, submission, about),
 * and wires the high-level lifecycle (`init`, `open`, `reset`) plus shell-level events.
 *
 * @example
 * ```typescript
 * const widget = new Widget();
 * widget.init();
 * widget.open(detectedStore);
 * ```
 */
export class Widget {
  private readonly state: WidgetState = createWidgetState();
  private readonly hooks: WidgetHooks;

  private element!: HTMLElement;
  private theme!: ThemeController;
  private resize!: ResizeController;
  private loader!: LoaderController;
  private header!: HeaderController;
  private status!: StatusController;
  private preview!: PreviewController;
  private submission!: SubmissionController;
  private about!: AboutController;

  /** Id of the latest parse; an older parse that finishes later must not touch the state or the UI. */
  private parseId = 0;
  private isParsing = false;

  /** The side of the page the widget is docked to. */
  private side: DockSide = loadSetting(DOCK_SIDE_SETTING, ['left', 'right', 'bottom'], 'right');

  /** The cover that failed to load; the logo is shown instead of it. */
  private brokenThumb: string | null = null;

  /**
   * @param hooks - Callbacks that keep the rest of the page in sync with the widget.
   */
  constructor(hooks: WidgetHooks = {}) {
    this.hooks = hooks;
  }

  /**
   * Bootstraps the widget: injects its CSS, builds DOM, instantiates controllers,
   * binds events. Must be called once, before any other method.
   */
  public init(): void {
    injectStyle(WIDGET_STYLES_ID, WIDGET_CSS);

    this.buildPopup();
    this.composeControllers();
    this.bindEvents();

    this.hooks.onPositionChange?.(this.side);
  }

  /**
   * Adds the widget to the page, again after the store has replaced `<body>`. A copy restored
   * from the store's page cache has no event listeners and is removed.
   */
  public mount(): void {
    if (this.element.isConnected) {
      return;
    }

    document.getElementById(USERSCRIPT.ID)?.remove();
    document.body.appendChild(this.element);
  }

  /**
   * Opens the widget and triggers parsing against the given store.
   *
   * @param store - The detected store adapter.
   */
  public open(store: StoreAdapter): void {
    this.state.currentDigitalStore = store;

    this.theme.refresh();
    this.element.classList.add('is-open');

    this.hooks.onOpen?.();

    this.startParsing();
  }

  /**
   * Resets the widget state and UI. Used on SPA URL changes so the next open starts clean.
   */
  public reset(): void {
    this.element.classList.remove('is-open');

    this.parseId++;
    this.isParsing = false;

    Select.closeOpen();
    this.about.close();
    this.clearRelease();
    this.loader.setActive(false);
    this.preview.clear();
    this.status.set('Ready to parse...', 'info');
    this.submission.setHidden(true);

    this.updateCover();
    this.hooks.onClose?.();
  }

  /**
   * Forgets the parsed release, its edits and its payload.
   */
  private clearRelease(): void {
    this.state.currentPayload = null;
    this.state.originalData = null;
    this.state.editedData = null;
  }

  /**
   * Builds the widget DOM and adds it to the page.
   */
  private buildPopup(): void {
    const data = {
      scriptId: USERSCRIPT.ID,
      scriptName: USERSCRIPT.NAME,
      rootClasses: `${USERSCRIPT.ID} is-position-${this.side}${isWebarchive() ? ' is-webarchive' : ''}`,
    };
    const wrapper = document.createElement('div');

    renderTemplate(template, data, wrapper);

    this.element = wrapper.firstElementChild as HTMLElement;

    this.mount();
  }

  /**
   * Finds the cover to show for the current release.
   *
   * @returns The URL of the cover, or `null` when there is none or it failed to load.
   */
  private getThumb(): string | null {
    const thumb = this.state.editedData?.thumb ?? null;

    return thumb === this.brokenThumb ? null : thumb;
  }

  /**
   * Shows the cover of the current release in the header and behind the widget, or removes the
   * previous one.
   */
  private updateCover(): void {
    const thumb = this.getThumb();
    const { style } = document.documentElement;

    // A scraped `file:` or `data:` value must never reach `url()`
    if (isHttpUrl(thumb)) {
      style.setProperty('--ds-thumb-url', `url('${thumb}')`);
    }
    else {
      style.removeProperty('--ds-thumb-url');
    }

    this.header.updateCover();
  }

  /**
   * Instantiates the per-concern controllers and wires the cross-controller hooks.
   */
  private composeControllers(): void {
    this.theme = new ThemeController(this.element);
    this.resize = new ResizeController(this.element, getRequiredElement(this.element, '.discogs-submitter__resize'), this.side);
    this.loader = new LoaderController(
      getRequiredElement(this.element, '.discogs-submitter__loader'),
      () => this.getThumb(),
    );
    this.header = new HeaderController(
      getRequiredElement(this.element, '.discogs-submitter__header'),
      {
        onClose: () => {
          this.element.classList.remove('is-open');

          this.hooks.onClose?.();
        },
        onPositionChange: side => this.setPosition(side),
        onThemeChange: choice => this.theme.choose(choice),
      },
      () => this.getThumb(),
      this.side,
      this.theme.getChoice(),
    );
    this.status = new StatusController(
      getRequiredElement(this.element, '.discogs-submitter__status'),
      () => this.state.currentDigitalStore,
      () => Boolean(this.state.originalData),
    );
    this.preview = new PreviewController(this.state, getRequiredElement(this.element, '.discogs-submitter__content'), {
      onRendered: (rawJson, emptyFieldCount) => {
        this.status.setDebugPayload(rawJson);
        this.status.setEmptyFieldCount(emptyFieldCount);
        this.updateCover();
        this.submission.setHidden(false);
      },
    });
    this.submission = new SubmissionController(
      this.state,
      getRequiredElement(this.element, '.discogs-submitter__actions'),
      this.loader,
      this.status,
      () => this.resetEditsToOriginal(),
      () => this.element.classList.contains('is-open') && !this.isParsing,
    );

    this.about = new AboutController(getRequiredElement(this.element, '.discogs-submitter__about'));
  }

  /**
   * Resets the format-related UI selections to the same defaults applied right after a parse:
   * first supported format, descriptions extracted from the title, free text of the format.
   * Shared by the initial parse and the "Restore all" action so both stay in sync.
   */
  private primeFormatDefaults(): void {
    this.state.selectedFormat = this.state.currentDigitalStore?.supports.formats[0] || DEFAULT_FILE_FORMAT;
    this.state.selectedDescriptions = extractFormatFromTitle(this.state.originalData?.rawTitle || this.state.originalData?.title);
    this.state.formatText = getDefaultFormatText(
      this.state.selectedFormat,
      get24BitFormats(this.state.originalData, this.state.currentDigitalStore?.supports),
    );
    this.state.isFormatTextEdited = false;
  }

  /**
   * Discards every user edit by restoring `editedData` from the pristine parsed `originalData`,
   * re-priming the format defaults, and re-rendering the preview. No-op before the first parse.
   */
  private resetEditsToOriginal(): void {
    if (!this.state.originalData) {
      return;
    }

    this.state.editedData = cloneDeep(this.state.originalData);

    this.primeFormatDefaults();
    this.preview.render();
    this.status.showReady();
  }

  /**
   * Drives the initial parse: invokes the active store adapter, normalizes the result,
   * primes widget state with defaults, and triggers the first preview render.
   */
  private async startParsing(): Promise<void> {
    const store = this.state.currentDigitalStore;

    if (!store) {
      return;
    }

    const parseId = ++this.parseId;

    this.isParsing = true;

    // A reopened release still holds its previous parse: the loader would show its cover, and a
    // running submission would take it as shown
    this.clearRelease();
    this.status.set('Parsing current release...', 'info');
    this.loader.setActive(true);
    this.submission.setHidden(true);
    this.preview.clear();
    this.status.clearDebugPayload();

    try {
      await store.beforeParse?.();

      const data = removeRepeatedGuests(await store.parse());

      if (parseId !== this.parseId) {
        return;
      }

      if (data.tracks.length === 0) {
        throw new Error('No release found on the page. Wait until it is loaded and try again.');
      }

      // The country is never detected: the user picks another one if needed
      data.country = DEFAULT_COUNTRY;

      const primaryArtistName = (data.artists?.[0]?.name || '').trim();

      if (isDistributor(data.label)) {
        data.label = null;
        data.number = null;
      }

      data.label = normalizeLabel(data.label, primaryArtistName);

      // A track without artists has those of the release; "Various" says nothing about a single track
      if (primaryArtistName && primaryArtistName !== VARIOUS_ARTIST_NAME) {
        for (const track of data.tracks) {
          if (!track.artists?.length) {
            track.artists = data.artists;
          }
        }
      }

      this.state.originalData = cloneDeep(data);
      this.state.editedData = cloneDeep(data);

      this.primeFormatDefaults();

      // Pre-fill notes/submissionNotes from the mapper output so they show up in edit fields
      const initialPayload = mapToPayload(this.state.editedData, unsafeWindow.location.href, {
        format: this.state.selectedFormat || DEFAULT_FILE_FORMAT,
        descriptions: this.state.selectedDescriptions,
      });

      if (!this.state.editedData.notes && initialPayload._previewObject.notes) {
        this.state.editedData.notes = initialPayload._previewObject.notes;
        this.state.originalData.notes = initialPayload._previewObject.notes;
      }

      if (!this.state.editedData.submissionNotes) {
        this.state.editedData.submissionNotes = initialPayload._previewObject.submissionNotes;
        this.state.originalData.submissionNotes = initialPayload._previewObject.submissionNotes;
      }

      this.preview.render();
      this.status.showReady();
    }
    catch (error) {
      if (parseId !== this.parseId) {
        return;
      }

      this.clearRelease();
      this.updateCover();

      const errorMessage = (error as Error).message || String(error);

      // Provider parse() may throw with scraped page text embedded in the message;
      // escape it before it reaches the innerHTML-backed status banner
      this.status.set(escapeHtml(errorMessage), 'error');

      this.status.setDebugPayload(`URL: ${unsafeWindow.location.href}\nVersion: ${USERSCRIPT.VERSION}\nError Trace:\n${(error as Error).stack || error}`);
    }
    finally {
      if (parseId === this.parseId) {
        this.isParsing = false;
        this.loader.setActive(false);

        // A failed parse keeps its own error on screen
        if (this.state.originalData) {
          this.submission.showMissedFailure();
        }
      }
    }
  }

  /**
   * Wires shell-level event listeners (debug copy, a cover that fails to load) and lets the
   * preview and submission controllers bind their own scoped events.
   */
  private bindEvents(): void {
    this.preview.bindEvents();
    this.submission.bindEvents();

    this.status.bindDebugCopy(() => void this.handleDebugCopy());

    // `error` does not bubble, so it is caught on the way down; covers are the only images here
    this.element.addEventListener('error', (event) => {
      this.brokenThumb = (event.target as HTMLElement).getAttribute('src');

      this.updateCover();
    }, true);
  }

  /**
   * Docks the widget to another side by swapping the `is-position-*` class on the widget root, and
   * saves the choice.
   *
   * @param side - Target dock side.
   */
  private setPosition(side: DockSide): void {
    this.side = side;

    saveSetting(DOCK_SIDE_SETTING, side);

    this.element.classList.toggle('is-position-left', side === 'left');
    this.element.classList.toggle('is-position-right', side === 'right');
    this.element.classList.toggle('is-position-bottom', side === 'bottom');
    this.resize.setSide(side);

    this.hooks.onPositionChange?.(side);
  }

  /**
   * Copies the stored debug payload (raw JSON or error trace) to the clipboard and flashes the button.
   */
  private async handleDebugCopy(): Promise<void> {
    const textToCopy = this.status.getDebugPayload();

    if (!textToCopy) {
      return;
    }

    this.loader.setActive(true);

    const feedback = (className: 'is-success' | 'is-error') => {
      this.status.setDebugFeedback(className, true);

      setTimeout(() => {
        this.status.setDebugFeedback(className, false);
        this.loader.setActive(false);
      }, DEBUG_FEEDBACK_DURATION_MS);
    };

    try {
      await GM_setClipboard(textToCopy, 'text');
      feedback('is-success');
    }
    catch {
      feedback('is-error');
    }
  }
}
