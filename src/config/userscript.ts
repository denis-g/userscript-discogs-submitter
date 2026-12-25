import { bugs, funding, homepage, name, version } from '~/package.json' with { type: 'json' };

// Safely access GM_info from global scope to avoid vite-plugin-monkey client side-effects in Vitest
const info = typeof GM_info !== 'undefined' ? GM_info : null;

/** Goes in front of every message the script writes to the console. */
export const LOG_PREFIX = '[Discogs Submitter]';

/**
 * Metadata of the userscript: its ID, name, version, and links.
 * Read from the `GM_info` global, or from `package.json` when there is none (in tests).
 */
export const USERSCRIPT = {
  ID: info?.script?.namespace || 'discogs-submitter',
  NAME: info?.script?.name || name,
  VERSION: info?.script?.version || version,
  HOMEPAGE: info?.script?.homepage || homepage,
  SUPPORT_URL: info?.script?.supportURL || bugs?.url,
  FUNDING_URL: funding || '',
};
