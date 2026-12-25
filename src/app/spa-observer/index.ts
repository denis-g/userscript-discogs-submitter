/** How long the page must stay unchanged before a mutation is reported. */
const MUTATION_DEBOUNCE_MS = 100;
/** When to look at the page again after a URL change. */
const POST_NAVIGATION_DELAYS_MS = [100, 300, 600, 1000];

/**
 * Reduces a URL to the part that identifies the shown page. Stores change the query or an anchor
 * on the same release; a hash that holds a route (`#/album/1`) is part of the page.
 *
 * @param url - The full page URL.
 * @returns The URL without its query and anchor.
 */
function getPageUrl(url: string): string {
  const { origin, pathname, hash } = new URL(url);
  const route = hash.startsWith('#/') ? hash.split('?')[0] : '';

  return `${origin}${pathname}${route}`;
}

/**
 * Callbacks the app registers with the observer.
 */
export interface SpaObserverHandlers {
  /** Fired (debounced) on DOM mutations, so the app can re-detect the active store after SPA renders. */
  onMutate: () => void;
  /** Fired when the page changes (`pushState`, `replaceState`, back / forward), not on a new query or anchor. */
  onUrlChange: () => void;
}

/**
 * Watches the host page for two distinct events the userscript cares about:
 *
 *  1. Generic DOM mutations (new nodes inserted by the host SPA's renderer): debounced
 *     and reported via `onMutate` so the app can re-detect the active store.
 *  2. URL changes (SPA navigation): reported via `onUrlChange`, followed by a series of
 *     scheduled `onMutate` calls because the host page typically re-renders asynchronously
 *     after the URL flip.
 *
 * URL changes come from browser events, not from a patched `history`: a script manager may run
 * the script in a sandbox with its own `history` object, and the page's calls never reach a patch there.
 *
 * The observer keeps its own `currentUrl` cursor so it only emits `onUrlChange` on true changes.
 */
export class SpaObserver {
  private currentUrl: string;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * Remembers the current page, so only a later change is reported.
   */
  constructor() {
    this.currentUrl = getPageUrl(unsafeWindow.location.href);
  }

  /**
   * Starts the observer. Safe to call once at app bootstrap.
   *
   * @param handlers - Callback bundle invoked on DOM mutations and URL changes.
   */
  public start(handlers: SpaObserverHandlers): void {
    const checkUrl = () => this.handlePotentialUrlChange(handlers);
    const handleMutation = () => {
      // Fallback for browsers without the Navigation API. Runs before the debounce, which a page
      // that keeps rendering would postpone.
      checkUrl();

      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer);
      }

      this.debounceTimer = setTimeout(handlers.onMutate, MUTATION_DEBOUNCE_MS);
    };
    const mutationObserver = new MutationObserver(handleMutation);

    // Not `<body>`: a store may replace it on navigation (Turbo), and an observer of the old one goes silent
    mutationObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });

    // Fires on `pushState` and `replaceState` too, unlike `popstate`
    unsafeWindow.navigation?.addEventListener('currententrychange', checkUrl);
    unsafeWindow.addEventListener('popstate', checkUrl);
  }

  /**
   * Compares the current URL against the cached one. On mismatch, updates the cursor,
   * fires `onUrlChange`, and schedules follow-up `onMutate` calls to let the SPA settle.
   *
   * @param handlers - The same handler bundle passed to `start`.
   */
  private handlePotentialUrlChange(handlers: SpaObserverHandlers): void {
    const newUrl = getPageUrl(unsafeWindow.location.href);

    if (newUrl === this.currentUrl) {
      return;
    }

    this.currentUrl = newUrl;

    handlers.onUrlChange();

    // The host SPA usually renders the new view asynchronously; trigger several delayed mutates
    // so the app can re-detect the active store as the DOM settles
    POST_NAVIGATION_DELAYS_MS.forEach(delay => setTimeout(handlers.onMutate, delay));
  }
}
