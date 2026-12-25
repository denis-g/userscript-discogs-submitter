import { LOG_PREFIX } from '@/config';

/**
 * Reads a setting from the storage of the script manager, which all stores share. A missing, refused
 * or unknown value gives the fallback: a setting never stops the script.
 *
 * @template T - The values the setting can have.
 * @param name - The name of the setting.
 * @param allowedValues - The values the setting can have.
 * @param fallback - The result when there is no valid saved value.
 * @returns The saved value or the fallback.
 *
 * @example
 * ```typescript
 * const side = loadSetting('dock-side', ['left', 'right', 'bottom'], 'right');
 * ```
 */
export function loadSetting<T extends string>(name: string, allowedValues: readonly T[], fallback: T): T {
  const savedValue = readValue(name);

  return allowedValues.find(value => value === savedValue) ?? fallback;
}

/**
 * Reads a setting that is a size in pixels, in the same way.
 *
 * @param name - The name of the setting.
 * @returns The saved size, or `null` when there is no valid one.
 */
export function loadSizeSetting(name: string): number | null {
  const savedValue = readValue(name);

  return typeof savedValue === 'number' && Number.isFinite(savedValue) && savedValue > 0 ? savedValue : null;
}

function readValue(name: string): unknown {
  try {
    return GM_getValue<unknown>(name);
  }
  catch (error) {
    console.warn(`${LOG_PREFIX} Setting "${name}" cannot be read:`, error);

    return undefined;
  }
}

/**
 * Saves a setting to the storage of the script manager. A refused write is only logged: the setting
 * then works until the page is closed.
 *
 * @param name - The name of the setting.
 * @param value - The value to save; an empty string brings the default back.
 */
export function saveSetting(name: string, value: string | number): void {
  try {
    GM_setValue(name, value);
  }
  catch (error) {
    console.warn(`${LOG_PREFIX} Setting "${name}" cannot be saved:`, error);
  }
}
