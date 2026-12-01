const DB_NAME = 'shikshyalaya_files_db';
const STORE_NAME = 'files';
const DB_VERSION = 1;

export const IDB_MARKER = '__idb__';

function openFilesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

// In-memory registry mapping transient blob: object URLs created on upload to their source Blob/File
const transientBlobMap = new Map<string, Blob>();
// Track object URLs explicitly uploaded through the video uploader even if OS omitted video/* MIME type
const forcedVideoBlobUrls = new Set<string>();
// Cached live object URLs created when reading Blob records from IndexedDB
const idbBlobUrlCache = new Map<string, string>();
// Track last persisted value per IndexedDB key to prevent redundant writes and self-revocation
const idbStoredValueCache = new Map<string, Blob | string>();
// Track in-flight IndexedDB writes so concurrent getStoredFile calls wait for commit
const pendingWrites = new Map<string, Promise<boolean>>();

export function registerTransientBlob(blobUrl: string, blob: Blob, isVideo = false): void {
  transientBlobMap.set(blobUrl, blob);
  if (isVideo || blob.type.toLowerCase().startsWith('video/')) {
    forcedVideoBlobUrls.add(blobUrl);
  }
}

export function createTransientBlobUrl(blob: Blob, isVideo = false): string {
  const url = URL.createObjectURL(blob);
  registerTransientBlob(url, blob, isVideo);
  return url;
}

export function getTransientBlob(blobUrl: string): Blob | undefined {
  return transientBlobMap.get(blobUrl);
}

export function isRegisteredVideoBlob(blobUrl?: string): boolean {
  if (!blobUrl || !blobUrl.startsWith('blob:')) return false;
  if (forcedVideoBlobUrls.has(blobUrl)) return true;
  const blob = transientBlobMap.get(blobUrl);
  return Boolean(blob && blob.type.toLowerCase().startsWith('video/'));
}

export const CHUNKED_PREFIX = 'chunked:';
export const DBCHUNKS_PREFIX = 'dbchunks:';

export interface ChunkedStorageManifest {
  v: number;
  mime: string;
  size: number;
  name: string;
  urls: string[];
}

export interface DbChunksManifest {
  v: number;
  mime: string;
  size: number;
  name: string;
  keys: string[];
}

export function parseChunkedManifest(url?: string): ChunkedStorageManifest | null {
  if (!url || !url.startsWith(CHUNKED_PREFIX)) return null;
  try {
    const parsed = JSON.parse(url.slice(CHUNKED_PREFIX.length));
    if (parsed && Array.isArray(parsed.urls) && parsed.urls.length > 0) {
      return parsed as ChunkedStorageManifest;
    }
  } catch {}
  return null;
}

export function parseDbChunksManifest(url?: string): DbChunksManifest | null {
  if (!url || !url.startsWith(DBCHUNKS_PREFIX)) return null;
  try {
    const parsed = JSON.parse(url.slice(DBCHUNKS_PREFIX.length));
    if (parsed && Array.isArray(parsed.keys) && parsed.keys.length > 0) {
      return parsed as DbChunksManifest;
    }
  } catch {}
  return null;
}

export function isCloudPlayableUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith(CHUNKED_PREFIX) ||
    trimmed.startsWith(DBCHUNKS_PREFIX)
  );
}

export function isUsableMaterialUrl(url?: string): boolean {
  if (!url || url === IDB_MARKER) return false;
  if (url.startsWith('blob:')) {
    return Boolean(transientBlobMap.get(url));
  }
  return true;
}

export async function waitForStoredFileWrites(): Promise<void> {
  if (pendingWrites.size === 0) return;
  await Promise.allSettled(Array.from(pendingWrites.values()));
}

export async function putStoredFile(
  key: string,
  value: string | Blob,
  activeBlobUrl?: string
): Promise<boolean> {
  const alreadyCachedUrl = idbBlobUrlCache.get(key);
  if (
    idbStoredValueCache.get(key) === value &&
    (!activeBlobUrl || alreadyCachedUrl === activeBlobUrl)
  ) {
    return true;
  }

  if (value instanceof Blob) {
    if (alreadyCachedUrl && alreadyCachedUrl !== activeBlobUrl) {
      URL.revokeObjectURL(alreadyCachedUrl);
      transientBlobMap.delete(alreadyCachedUrl);
      forcedVideoBlobUrls.delete(alreadyCachedUrl);
      idbBlobUrlCache.delete(key);
    }
    if (activeBlobUrl) {
      idbBlobUrlCache.set(key, activeBlobUrl);
      registerTransientBlob(activeBlobUrl, value, value.type.toLowerCase().startsWith('video/'));
    }
  }
  idbStoredValueCache.set(key, value);

  let writePromise!: Promise<boolean>;
  writePromise = (async () => {
    try {
      const db = await openFilesDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return true;
    } catch (err) {
      console.warn('IndexedDB putStoredFile error:', err);
      return false;
    } finally {
      if (pendingWrites.get(key) === writePromise) {
        pendingWrites.delete(key);
      }
    }
  })();

  pendingWrites.set(key, writePromise);
  return writePromise;
}

function resolveCachedFallback(key: string, isVideoHint: boolean): string | null {
  const cachedUrl = idbBlobUrlCache.get(key);
  if (cachedUrl) return cachedUrl;
  const cachedVal = idbStoredValueCache.get(key);
  if (typeof cachedVal === 'string') return cachedVal;
  if (cachedVal instanceof Blob) {
    const isVid = isVideoHint || cachedVal.type.toLowerCase().startsWith('video/');
    const url = URL.createObjectURL(cachedVal);
    registerTransientBlob(url, cachedVal, isVid);
    idbBlobUrlCache.set(key, url);
    return url;
  }
  return null;
}

export async function getStoredFile(key: string, isVideoHint = false): Promise<string | null> {
  const inflight = pendingWrites.get(key);
  if (inflight) {
    await inflight.catch(() => false);
  }

  const immediateCached = resolveCachedFallback(key, isVideoHint);
  if (immediateCached) {
    return immediateCached;
  }

  try {
    const db = await openFilesDb();
    return await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        const res = req.result;
        if (typeof res === 'string') {
          idbStoredValueCache.set(key, res);
          resolve(res);
          return;
        }
        if (res instanceof Blob) {
          idbStoredValueCache.set(key, res);
          const isVid = isVideoHint || res.type.toLowerCase().startsWith('video/');
          const cached = idbBlobUrlCache.get(key);
          if (cached) {
            registerTransientBlob(cached, res, isVid);
            resolve(cached);
            return;
          }
          const url = URL.createObjectURL(res);
          registerTransientBlob(url, res, isVid);
          idbBlobUrlCache.set(key, url);
          resolve(url);
          return;
        }
        resolve(null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('IndexedDB getStoredFile error:', err);
    return resolveCachedFallback(key, isVideoHint);
  }
}

export async function deleteStoredFile(key: string): Promise<void> {
  try {
    const inflight = pendingWrites.get(key);
    if (inflight) {
      await inflight.catch(() => false);
    }
    const cached = idbBlobUrlCache.get(key);
    if (cached) {
      URL.revokeObjectURL(cached);
      transientBlobMap.delete(cached);
      forcedVideoBlobUrls.delete(cached);
      idbBlobUrlCache.delete(key);
    }
    idbStoredValueCache.delete(key);
    const db = await openFilesDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('IndexedDB deleteStoredFile error:', err);
  }
}

export function isVideoFileName(fileName?: string): boolean {
  if (!fileName) return false;
  return /\.(mp4|mpeg4|m4v|webm|mov|qt|mkv|avi|ogv|3gp|wmv|flv|f4v|mpeg|mpg|mts|m2ts|ts|vob|hevc|rmvb|asf|divx)(\?|#|$)/i.test(
    fileName.trim()
  );
}

export function inferVideoMimeFromName(fileName?: string, declaredMime?: string): string {
  if (declaredMime && declaredMime.toLowerCase().startsWith('video/')) {
    return declaredMime;
  }
  const lower = (fileName || '').toLowerCase().trim();
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.mkv')) return 'video/x-matroska';
  if (lower.endsWith('.avi')) return 'video/x-msvideo';
  if (lower.endsWith('.ogv') || lower.endsWith('.ogg')) return 'video/ogg';
  if (lower.endsWith('.3gp')) return 'video/3gpp';
  if (lower.endsWith('.wmv')) return 'video/x-ms-wmv';
  if (lower.endsWith('.flv')) return 'video/x-flv';
  if (lower.endsWith('.mpeg') || lower.endsWith('.mpg')) return 'video/mpeg';
  return 'video/mp4';
}

export function isExternalVideoUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/^data:video\//i.test(trimmed)) return true;
  if (trimmed.startsWith(CHUNKED_PREFIX)) {
    const manifest = parseChunkedManifest(trimmed);
    return Boolean(
      manifest &&
        (manifest.mime.toLowerCase().startsWith('video/') || isVideoFileName(manifest.name))
    );
  }
  if (trimmed.startsWith(DBCHUNKS_PREFIX)) {
    const manifest = parseDbChunksManifest(trimmed);
    return Boolean(
      manifest &&
        (manifest.mime.toLowerCase().startsWith('video/') || isVideoFileName(manifest.name))
    );
  }
  if (isRegisteredVideoBlob(trimmed)) return true;
  if (isVideoFileName(trimmed)) return true;
  if (/(?:youtube\.com|youtu\.be|vimeo\.com|dailymotion\.com|loom\.com)/i.test(trimmed)) return true;
  return false;
}

export function getVideoEmbedUrl(url?: string): { embedUrl: string; provider: string } | null {
  if (!url) return null;
  const trimmed = url.trim();
  // YouTube watch / share / shorts / embed
  const ytMatch = trimmed.match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i
  );
  if (ytMatch?.[1]) {
    return {
      embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0&modestbranding=1`,
      provider: 'YouTube',
    };
  }
  // Vimeo
  const vimeoMatch = trimmed.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeoMatch?.[1]) {
    return {
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
      provider: 'Vimeo',
    };
  }
  // Loom
  const loomMatch = trimmed.match(/loom\.com\/(?:share|embed)\/([A-Za-z0-9]+)/i);
  if (loomMatch?.[1]) {
    return {
      embedUrl: `https://www.loom.com/embed/${loomMatch[1]}`,
      provider: 'Loom',
    };
  }
  // Google Drive preview link (for uploaded lecture videos hosted on Drive)
  const driveMatch =
    trimmed.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/i) ||
    trimmed.match(/drive\.google\.com\/(?:open|uc)\?(?:.*&)?id=([A-Za-z0-9_-]+)/i);
  if (driveMatch?.[1]) {
    return {
      embedUrl: `https://drive.google.com/file/d/${driveMatch[1]}/preview`,
      provider: 'Google Drive',
    };
  }
  return null;
}

export function isVideoMaterial(
  material?: {
    resourceType?: string;
    fileName?: string;
    attachmentName?: string;
    downloadUrl?: string;
  } | null,
  resolvedUrl?: string
): boolean {
  if (!material && !resolvedUrl) return false;
  if (material?.resourceType === 'Recorded Videos') return true;
  if (isVideoFileName(material?.fileName) || isVideoFileName(material?.attachmentName)) return true;
  if (isExternalVideoUrl(resolvedUrl) || isExternalVideoUrl(material?.downloadUrl)) return true;
  return false;
}

/**
 * Infers MIME type from binary magic bytes and optional filename when a data URL
 * was saved with an empty or generic application/octet-stream header.
 */
export function inferMimeType(bytes: Uint8Array, declaredMime: string, fileName?: string): string {
  if (bytes.length >= 4) {
    // %PDF
    if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
      return 'application/pdf';
    }
    // PNG
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return 'image/png';
    }
    // JPEG
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return 'image/jpeg';
    }
    // GIF
    if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
      return 'image/gif';
    }
    // WebM / Matroska EBML header: 1A 45 DF A3
    if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
      return (fileName || '').toLowerCase().endsWith('.mkv') ? 'video/x-matroska' : 'video/webm';
    }
    // Ogg: OggS
    if (bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53) {
      return 'video/ogg';
    }
  }

  if (bytes.length >= 12) {
    // ISO Base Media File Format (MP4 / M4V / MOV): "ftyp" at offset 4..7
    if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
      // QuickTime "qt  " brand vs MP4
      if (bytes[8] === 0x71 && bytes[9] === 0x74 && bytes[10] === 0x20 && bytes[11] === 0x20) {
        return 'video/quicktime';
      }
      return 'video/mp4';
    }
    // AVI: "RIFF"...."AVI "
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x41 &&
      bytes[9] === 0x56 &&
      bytes[10] === 0x49
    ) {
      return 'video/x-msvideo';
    }
  }

  const lower = (fileName || '').toLowerCase();
  if (lower.endsWith('.mp4') || lower.endsWith('.m4v')) return 'video/mp4';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.mkv')) return 'video/x-matroska';
  if (lower.endsWith('.avi')) return 'video/x-msvideo';
  if (lower.endsWith('.ogv')) return 'video/ogg';
  if (lower.endsWith('.3gp')) return 'video/3gpp';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.txt') || lower.endsWith('.md') || lower.endsWith('.csv')) return 'text/plain';

  if (declaredMime && declaredMime !== 'application/octet-stream') {
    return declaredMime;
  }
  return declaredMime || 'application/octet-stream';
}

/**
 * Decodes a base64 data: URL into a Uint8Array and resolved MIME type.
 */
export function dataUrlToUint8Array(
  dataUrl: string,
  fileName?: string
): { bytes: Uint8Array; mimeType: string } | null {
  if (!dataUrl || !dataUrl.startsWith('data:')) return null;
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const payload = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/data:([^;]+);?/i);
    const declaredMime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    const isBase64 = /;base64/i.test(header);

    let bytes: Uint8Array;
    if (isBase64) {
      const binary = atob(payload);
      const len = binary.length;
      bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
    } else {
      bytes = new TextEncoder().encode(decodeURIComponent(payload));
    }

    const mimeType = inferMimeType(bytes, declaredMime, fileName);
    return { bytes, mimeType };
  } catch {
    return null;
  }
}

/**
 * Converts a base64 data: URL into a real Blob Object URL so large PDFs/videos/files
 * preview and stream reliably without browser data-URL length limits.
 */
export function dataUrlToBlobUrl(dataUrl: string, fileName?: string): { url: string; revoke: boolean; mimeType?: string } {
  if (!dataUrl || !dataUrl.startsWith('data:')) {
    return { url: dataUrl, revoke: false };
  }
  const decoded = dataUrlToUint8Array(dataUrl, fileName);
  if (!decoded) {
    return { url: dataUrl, revoke: false };
  }
  try {
    const buffer = decoded.bytes.buffer.slice(
      decoded.bytes.byteOffset,
      decoded.bytes.byteOffset + decoded.bytes.byteLength
    ) as ArrayBuffer;
    const blob = new Blob([buffer], { type: decoded.mimeType });
    return { url: URL.createObjectURL(blob), revoke: true, mimeType: decoded.mimeType };
  } catch {
    return { url: dataUrl, revoke: false, mimeType: decoded.mimeType };
  }
}

export function triggerFileDownload(fileUrl: string, fileName: string): void {
  const { url, revoke } = dataUrlToBlobUrl(fileUrl, fileName);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (revoke) {
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
}
