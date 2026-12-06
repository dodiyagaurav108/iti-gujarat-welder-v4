/**
 * Resolves local bundled public asset paths (/figures/..., /branding/...)
 * consistently across Web/PWA, Capacitor Android, and Windows Electron (file://).
 */
export function resolveAssetUrl(assetPath: string): string {
  if (!assetPath) return assetPath;
  if (
    assetPath.startsWith('data:') ||
    assetPath.startsWith('blob:') ||
    assetPath.startsWith('http://') ||
    assetPath.startsWith('https://')
  ) {
    return assetPath;
  }

  if (typeof window !== 'undefined' && window.location?.protocol === 'file:') {
    const trimmed = assetPath.startsWith('/') ? assetPath.slice(1) : assetPath;
    try {
      return new URL(trimmed, window.location.href).href;
    } catch {
      return `./${trimmed}`;
    }
  }

  return assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
}
