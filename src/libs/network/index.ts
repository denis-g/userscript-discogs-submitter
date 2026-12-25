import { LOG_PREFIX } from '@/config';

/** Retries of a failed request, unless the caller gives another number. */
const DEFAULT_RETRIES = 2;
/** Milliseconds a request may take, unless the caller gives another limit. */
const DEFAULT_TIMEOUT_MS = 15000;

/**
 * Wraps `GM_xmlhttpRequest` in a Promise-based API for cross-origin requests, with retries and a timeout.
 *
 * Cookies are partitioned by the current top-level site by default. Pass `cookiePartition: undefined`
 * for requests that rely on the user's regular (unpartitioned) session on the target site.
 *
 * @template T - The expected response data type.
 * @param options - The native Tampermonkey request configuration object.
 * @param retries - Number of automatic retry attempts before failing. Pass 0 for a request that creates something.
 * @param timeout - Request timeout threshold in milliseconds.
 * @returns A promise resolving to the final HTTP response data.
 * @throws {Error} When network fails, status is not 2xx, or request times out after all retries are exhausted.
 *
 * @example
 * ```typescript
 * // Fetch HTML as text (default)
 * try {
 *   const html = await networkRequest<string>({ url: 'https://example.com' });
 * } catch (error) {
 *   console.error(error.message);
 * }
 *
 * // Fetch JSON data
 * interface User { id: number; name: string }
 * const user = await networkRequest<User>({
 *   url: 'https://api.example.com/user',
 *   responseType: 'json'
 * });
 * ```
 */
export function networkRequest<T = unknown>(options: Tampermonkey.Request, retries = DEFAULT_RETRIES, timeout = DEFAULT_TIMEOUT_MS): Promise<T> {
  const attempt = (currentTry: number): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const config: Tampermonkey.Request = {
        method: 'GET',
        timeout,
        anonymous: false,
        fetch: false,
        cookiePartition: {
          // Cloudflare may set its cookie for the top-level site and blocks a request without it
          topLevelSite: unsafeWindow.location.origin,
        },
        ...options,
        onload: (response) => {
          if (response.status >= 200 && response.status < 300) {
            const isText = !config.responseType || (config.responseType as string) === 'text';

            resolve((isText ? response.responseText : response.response) as T);
          }
          else {
            reject(new Error(`HTTP Error: ${response.status} ${response.statusText || ''}`.trim()));
          }
        },
        onerror: (response) => {
          reject(new Error(`Network Error: ${response.status} ${response.statusText || ''}`.trim()));
        },
        ontimeout: () => reject(new Error('Request timed out')),
      };

      if (!config.cookiePartition) {
        // The userscript manager must not see an explicit `undefined`
        delete config.cookiePartition;
      }

      GM_xmlhttpRequest(config);
    }).catch((error) => {
      if (currentTry < retries) {
        console.warn(`${LOG_PREFIX} Request failed (${error.message}). Retrying... (${currentTry + 1}/${retries})`);

        return attempt(currentTry + 1);
      }

      throw error;
    });

  return attempt(0);
}
