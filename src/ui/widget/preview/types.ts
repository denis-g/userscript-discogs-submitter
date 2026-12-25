import type { StoreFormatOptions } from '@/types';

/**
 * Render-time configuration passed to the preview fragment builder.
 */
export interface PreviewRenderOptions {
  /** The chosen file format. */
  selectedFormat: string;
  /** The chosen format descriptions. */
  selectedDescriptions: string[];
  /** The free text of the format. */
  formatText: string;
  /** The formats the store offers. */
  supports: StoreFormatOptions;
}
