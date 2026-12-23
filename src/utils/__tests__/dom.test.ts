// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { bindActivation, getManyTextFromTags, getRequiredElement, getTextFromTag, getVisibleText } from '../dom';

describe('dom utilities', () => {
  describe('getTextFromTag', () => {
    it('extracts text from a simple element', () => {
      document.body.innerHTML = '<span class="test">Hello World</span>';
      expect(getTextFromTag('.test')).toBe('Hello World');
    });

    it('extracts attribute from an element', () => {
      document.body.innerHTML = '<meta property="og:title" content="Expected Title">';
      expect(getTextFromTag('meta[property="og:title"]', document, 'content')).toBe('Expected Title');
    });

    it('preserves newlines when keepNewlines is true', () => {
      document.body.innerHTML = '<div id="test">Line 1<br>Line 2</div>';
      expect(getTextFromTag('#test', document, '', true)).toBe('Line 1\nLine 2');
    });

    it('returns null for missing element', () => {
      document.body.innerHTML = '<div></div>';
      expect(getTextFromTag('.missing')).toBeNull();
    });

    it('handles parent context correctly', () => {
      document.body.innerHTML = `
        <div id="p1"><span class="c">V1</span></div>
        <div id="p2"><span class="c">V2</span></div>
      `;

      const p1 = document.getElementById('p1');
      const p2 = document.getElementById('p2');

      expect(getTextFromTag('.c', p1)).toBe('V1');
      expect(getTextFromTag('.c', p2)).toBe('V2');
    });

    it('handles keepNewlines and visible together', () => {
      document.body.innerHTML = '<div id="combined">Line 1<br><span style="display: none;">Hidden</span>Line 2</div>';
      expect(getTextFromTag('#combined', document, '', true, true)).toBe('Line 1\nLine 2');
    });
  });

  describe('getManyTextFromTags', () => {
    it('extracts multiple matching elements', () => {
      document.body.innerHTML = `
        <span class="item">Item 1</span>
        <span class="item">Item 2</span>
        <span class="other">Item 3</span>
      `;
      expect(getManyTextFromTags('.item')).toEqual(['Item 1', 'Item 2']);
    });

    it('handles newline preservation in multiple elements', () => {
      document.body.innerHTML = `
        <div class="item">L1<br>L2</div>
        <div class="item">L3<br>L4</div>
      `;
      expect(getManyTextFromTags('.item', document, true)).toEqual(['L1\nL2', 'L3\nL4']);
    });

    it('returns empty array if no matches found', () => {
      document.body.innerHTML = '<div></div>';
      expect(getManyTextFromTags('.missing')).toEqual([]);
    });
  });

  describe('getVisibleText', () => {
    it('returns only direct text nodes', () => {
      document.body.innerHTML = '<div id="container">Direct text<span>Nested text</span></div>';

      const test = document.querySelector('#container');

      expect(getVisibleText(test)).toBe('Direct text');
    });

    it('includes direct text even if a nested sibling is hidden', () => {
      document.body.innerHTML = '<div id="mixed">Direct<span style="display: none;">Hidden</span></div>';

      const test = document.querySelector('#mixed');

      expect(getVisibleText(test)).toBe('Direct');
    });

    it('includes direct text even if the container itself is hidden', () => {
      document.body.innerHTML = '<div id="hidden" style="display: none;">Hidden but direct</div>';

      const test = document.querySelector('#hidden');

      expect(getVisibleText(test)).toBe('Hidden but direct');
    });
  });

  describe('bindActivation', () => {
    it('fires the handler on click', () => {
      document.body.innerHTML = '<div id="target" role="button" tabindex="0"></div>';

      const element = getRequiredElement(document, '#target');
      const handler = vi.fn();

      bindActivation(element, handler);
      element.dispatchEvent(new MouseEvent('click', { bubbles: true }));

      expect(handler).toHaveBeenCalledTimes(1);
    });

    it('fires the handler on Enter keydown', () => {
      document.body.innerHTML = '<div id="target" role="button" tabindex="0"></div>';

      const element = getRequiredElement(document, '#target');
      const handler = vi.fn();

      bindActivation(element, handler);
      element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

      expect(handler).toHaveBeenCalledTimes(1);
    });

    it('fires the handler on Space keydown', () => {
      document.body.innerHTML = '<div id="target" role="button" tabindex="0"></div>';

      const element = getRequiredElement(document, '#target');
      const handler = vi.fn();

      bindActivation(element, handler);
      element.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));

      expect(handler).toHaveBeenCalledTimes(1);
    });

    it('fires once while Enter is held down', () => {
      document.body.innerHTML = '<div id="target" role="button" tabindex="0"></div>';

      const element = getRequiredElement(document, '#target');
      const handler = vi.fn();

      bindActivation(element, handler);
      element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, repeat: true }));

      expect(handler).toHaveBeenCalledTimes(1);
    });

    it('does not fire on other keys (e.g. Tab, Escape)', () => {
      document.body.innerHTML = '<div id="target" role="button" tabindex="0"></div>';

      const element = getRequiredElement(document, '#target');
      const handler = vi.fn();

      bindActivation(element, handler);
      element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
      element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('getRequiredElement', () => {
    it('names the selector of an element the template does not have', () => {
      document.body.innerHTML = '<div class="footer"></div>';

      expect(getRequiredElement(document.body, '.footer').className).toBe('footer');
      expect(() => getRequiredElement(document.body, '.header')).toThrow('.header');
    });
  });
});
