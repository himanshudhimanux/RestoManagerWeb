/**
 * Returns an ImageKit URL resized on the fly (smaller downloads, WebP/AVIF
 * negotiated automatically by ImageKit). Non-ImageKit URLs are returned as-is.
 */
export function imageUrl(url, { width, height, crop = 'maintain_ratio' } = {}) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.endsWith('imagekit.io')) return url;
    const parts = [];
    if (width) parts.push(`w-${width}`);
    if (height) parts.push(`h-${height}`);
    if (width && height) parts.push(`c-${crop}`);
    if (parts.length) parsed.searchParams.set('tr', parts.join(','));
    return parsed.toString();
  } catch {
    return url;
  }
}

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_MB = 2;

/** Client-side pre-check; the server re-validates type (by file bytes) and size. */
export function validateImageFile(file) {
  if (!file) return 'Please choose an image';
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return 'Only JPG, PNG or WebP images are allowed';
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) return `Image must be ${MAX_IMAGE_MB} MB or smaller`;
  return '';
}
