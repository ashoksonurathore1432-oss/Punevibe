/**
 * Resolves local root-relative asset paths (e.g. "/src/assets/images/...", "/images/...", "/sw.js")
 * against Vite's configured BASE_URL so assets load cleanly both at root ("/") and under subpaths
 * like GitHub Pages ("/Punevibe/"). External URLs, data URIs, blob URLs, and already-relative
 * paths are returned untouched.
 */
export function resolveAssetUrl(rawPath?: string): string {
  if (!rawPath) return '';
  const trimmed = rawPath.trim();
  if (!trimmed) return '';

  if (
    /^(https?:)?\/\//i.test(trimmed) ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../')
  ) {
    return trimmed;
  }

  if (trimmed.startsWith('/')) {
    const base = import.meta.env.BASE_URL || './';
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    return `${normalizedBase}${trimmed.slice(1)}`;
  }

  return trimmed;
}
