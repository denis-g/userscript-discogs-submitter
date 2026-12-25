import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSetting, saveSetting } from '..';

const SIDES = ['left', 'right'] as const;

describe('settings', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns the saved value', () => {
    vi.stubGlobal('GM_getValue', (name: string) => ({ 'dock-side': 'left' })[name]);

    expect(loadSetting('dock-side', SIDES, 'right')).toBe('left');
  });

  it.each([
    ['missing', undefined],
    ['unknown', 'top'],
    ['of another type', { side: 'left' }],
  ])('returns the fallback for a value that is %s', (_case, savedValue) => {
    vi.stubGlobal('GM_getValue', () => savedValue);

    expect(loadSetting('dock-side', SIDES, 'right')).toBe('right');
  });

  it('keeps the script running when the storage is not available', () => {
    const refuse = () => {
      throw new Error('Storage is not available');
    };

    vi.stubGlobal('GM_getValue', refuse);
    vi.stubGlobal('GM_setValue', refuse);

    expect(loadSetting('dock-side', SIDES, 'right')).toBe('right');
    expect(() => saveSetting('dock-side', 'left')).not.toThrow();
  });
});
