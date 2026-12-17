/**
 * Validates and normalizes archive/workspace file paths to prevent ZIP slip
 * directory traversal, null-byte injection, and invalid Windows/POSIX segments.
 */
export function sanitizeArchivePath(rawPath: string): string {
  if (!rawPath || typeof rawPath !== 'string') {
    throw new Error('File path must be a non-empty string.');
  }
  if (rawPath.includes('\0')) {
    throw new Error('File path contains null bytes.');
  }

  const normalized = rawPath.replace(/\\/g, '/').trim();
  if (normalized.startsWith('/') || /^[a-zA-Z]:/.test(normalized)) {
    throw new Error(`Absolute paths are not permitted: "${rawPath}"`);
  }

  const segments = normalized.split('/').filter((s) => s.length > 0 && s !== '.');
  if (segments.length === 0) {
    throw new Error('File path cannot be empty.');
  }

  for (const seg of segments) {
    if (seg === '..') {
      throw new Error(`Path traversal ("..") is not permitted: "${rawPath}"`);
    }
    if (/[<>:"|?*]/.test(seg)) {
      throw new Error(`Invalid character in path segment: "${seg}"`);
    }
  }

  return segments.join('/');
}

export function getParentFolder(path: string): string {
  const idx = path.lastIndexOf('/');
  return idx === -1 ? '' : path.slice(0, idx);
}

export function getBaseName(path: string): string {
  const idx = path.lastIndexOf('/');
  return idx === -1 ? path : path.slice(idx + 1);
}
