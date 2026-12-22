/**
 * Wrapper for `GM_xmlhttpRequest` that provides a Promise-based API for cross-origin network fetching.
 * Includes built-in configurable retries and timeout handling.
 *
 * Cookies are partitioned by the current top-level site by default. Pass `cookiePartition: undefined`
 * for requests that rely on the user's regular (unpartitioned) session on the target site.
 *
 * @template T - The expected response data type.
 * @param options - The native Tampermonkey request configuration object.
 * @param retries - Number of automatic retry attempts before failing (default: 2).
 * @param timeout - Request timeout threshold in milliseconds (default: 15000).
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
export function networkRequest<T = unknown>(options: Tampermonkey.Request, retries = 2, timeout = 15000): Promise<T> {
  const attempt = (currentTry: number): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const config: Tampermonkey.Request = {
        method: 'GET',
        timeout,
        anonymous: false,
        fetch: false,
        cookiePartition: {
          // Cloudflare may add cookie with domain equal to top-level site.
          // To avoid blocking, we need to set cookie partition to top-level site.
          topLevelSite: unsafeWindow.location.origin,
        },
        ...options,
        onload: (response) => {
          if (response.status >= 200 && response.status < 300) {
            if (config.responseType === 'json') {
              resolve(response.response as T);
            }
            else {
              resolve((!config.responseType || (config.responseType as string) === 'text' ? response.responseText : response.response) as T);
            }
          }
          else {
            reject(new Error(`HTTP Error: ${response.status} ${response.statusText || ''}`.trim()));
          }
        },
        onerror: (response) => {
          reject(new Error(`Network Error: ${response.status} ${response.statusText || ''}`.trim() || 'Connection failed'));
        },
        ontimeout: () => reject(new Error('Request timed out')),
      };

      if (!config.cookiePartition) {
        // Drop the key entirely so the userscript manager never sees an explicit `undefined`.
        delete config.cookiePartition;
      }

      GM_xmlhttpRequest(config);
    }).catch((error) => {
      if (currentTry < retries) {
        console.warn(`[Discogs Submitter] Request failed (${error.message}). Retrying... (${currentTry + 1}/${retries})`);

        return attempt(currentTry + 1);
      }

      throw error;
    });

  return attempt(0);
}
