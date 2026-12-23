import { USERSCRIPT } from '@/config';
import { injectStyle } from '@/utils/dom';

/**
 * Aggregated CSS payload built from every file in `src/assets/styles/`. Auto-discovered via
 * `import.meta.glob` and concatenated in the alphabetical order Vite returns the keys in.
 * Cascade order is encoded in the numeric filename prefix (`10-reset.css`, `20-variables.css`,
 * `30-inputs.css`, `40-buttons.css`) — foundation first, components after — so reset/variables
 * always land before any component rules. Add a new stylesheet by picking an unused number in
 * the right band; no wiring change needed here.
 */
const GLOBAL_CSS = Object.values(
  import.meta.glob('@/assets/styles/*.css', { eager: true, query: '?inline', import: 'default' }),
).join('\n') as string;
const GLOBAL_STYLES_ID = `${USERSCRIPT.ID}-styles`;
const PROVIDER_STYLES_ID_PREFIX = `${USERSCRIPT.ID}-styles-`;

/**
 * Injects the styles every part of the UI shares: variables, reset, inputs, buttons.
 * The widget and the inject button inject their own styles.
 */
export function injectGlobalStyles(): void {
  injectStyle(GLOBAL_STYLES_ID, GLOBAL_CSS);
}

/**
 * Injects the styles of the given store and removes those of any other store.
 *
 * @param storeId - The active store id.
 * @param css - The CSS of the store, typically from `DigitalStoreRegistry.getStyles`.
 */
export function injectProviderStyles(storeId: string, css: string | undefined): void {
  const styleId = `${PROVIDER_STYLES_ID_PREFIX}${storeId}`;

  if (document.getElementById(styleId)) {
    return;
  }

  removeProviderStyles();

  if (css) {
    injectStyle(styleId, css);
  }
}

/**
 * Removes the styles added by `injectProviderStyles`. The global ones stay: their id has no
 * trailing hyphen.
 */
export function removeProviderStyles(): void {
  document.querySelectorAll(`style[id^="${PROVIDER_STYLES_ID_PREFIX}"]`).forEach(element => element.remove());
}
