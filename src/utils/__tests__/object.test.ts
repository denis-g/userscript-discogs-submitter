import { describe, expect, it } from 'vitest';
import { cloneDeep, getValueByPath, setValueByPath } from '../object';

describe('object utils', () => {
  describe('getValueByPath', () => {
    it('resolves a simple path', () => {
      const object = { a: 1 };

      expect(getValueByPath(object, 'a')).toBe(1);
    });

    it('resolves a nested path', () => {
      const object = { a: { b: { c: 3 } } };

      expect(getValueByPath(object, 'a.b.c')).toBe(3);
    });

    it('resolves array elements', () => {
      const object = { a: [{ b: 1 }, { b: 2 }] };

      expect(getValueByPath(object, 'a.1.b')).toBe(2);
    });

    it('returns undefined for a missing path', () => {
      const object = { a: 1 };

      expect(getValueByPath(object, 'b.c')).toBeUndefined();
    });

    it('returns the object if the path is empty', () => {
      const object = { a: 1 };

      expect(getValueByPath(object, '')).toEqual(object);
    });
  });

  describe('setValueByPath', () => {
    it('sets a simple value', () => {
      const object = {};

      setValueByPath(object, 'a', 1);
      expect(object).toEqual({ a: 1 });
    });

    it('sets a nested value', () => {
      const object = {};

      setValueByPath(object, 'a.b.c', 3);
      expect(object).toEqual({ a: { b: { c: 3 } } });
    });

    it('creates arrays for numeric keys', () => {
      const object = {};

      setValueByPath(object, 'a.0.b', 1);
      expect(object).toEqual({ a: [{ b: 1 }] });
    });

    it('leaves the object alone if the path is empty', () => {
      const object = {};

      expect(() => setValueByPath(object, '', 1)).not.toThrow();
      expect(object).toEqual({});
    });

    it('prevents prototype pollution', () => {
      setValueByPath({}, '__proto__.polluted', true);
      expect(Object.prototype).not.toHaveProperty('polluted');
    });
  });

  describe('cloneDeep', () => {
    it('gives each track its own copy of an array they shared', () => {
      const artists = [{ name: 'Artist Name' }];
      const release = { tracks: [{ artists }, { artists }] };
      const copy = cloneDeep(release);

      expect(copy).toEqual(release);

      copy.tracks[0].artists[0].name = 'Artist One';

      expect(copy.tracks[1].artists[0].name).toBe('Artist Name');
      expect(artists[0].name).toBe('Artist Name');
    });
  });
});
