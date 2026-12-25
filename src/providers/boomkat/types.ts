/**
 * The part of the store's JSON-LD the cover is read from.
 */
export interface ProductGroup {
  url?: string;
  hasVariant?: { category?: string; image?: string }[];
}
