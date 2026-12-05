import JSZip from 'jszip';
import { detectLanguageFromPath } from './languages';
import type { Project, ProjectFile } from '../types/ide';

const MAX_ZIP_BYTES = 10 * 1024 * 1024; // 10 MB compressed
const MAX_UNCOMPRESSED_BYTES = 25 * 1024 * 1024; // 25 MB uncompressed
const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB per file
const MAX_FILES = 200;

export function sanitizeZipEntryPath(rawPath: string): string | null {
  if (!rawPath || rawPath.includes('\0')) return null;
  const normalized = rawPath.replace(/\\/g, '/').trim();
  if (normalized.startsWith('/') || /^[a-zA-Z]:/.test(normalized)) {
    return null;
  }
  const parts = normalized.split('/').filter((seg) => seg.length > 0 && seg !== '.');
  if (parts.length === 0) return null;
  if (parts.some((seg) => seg === '..')) {
    return null;
  }
  // Ignore macOS metadata folders
  if (parts[0] === '__MACOSX' || parts.some((p) => p === '.DS_Store')) {
    return null;
  }
  return parts.join('/');
}

export async function exportProjectToZip(project: Project): Promise<Blob> {
  const zip = new JSZip();
  for (const file of project.files) {
    const safePath = sanitizeZipEntryPath(file.path);
    if (safePath) {
      zip.file(safePath, file.content);
    }
  }
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  triggerBlobDownload(blob, filename);
}

export async function importProjectFromZip(
  fileOrBuffer: File | ArrayBuffer | Uint8Array,
  fallbackName = 'Imported Project'
): Promise<{ name: string; files: ProjectFile[]; folders: string[]; skipped: string[] }> {
  const byteSize =
    fileOrBuffer instanceof ArrayBuffer
      ? fileOrBuffer.byteLength
      : fileOrBuffer instanceof Uint8Array
        ? fileOrBuffer.byteLength
        : fileOrBuffer.size;

  if (byteSize > MAX_ZIP_BYTES) {
    throw new Error(`ZIP archive exceeds the 10 MB size limit.`);
  }

  const zip = await JSZip.loadAsync(fileOrBuffer);
  const entries = Object.values(zip.files);

  if (entries.length > MAX_FILES * 2) {
    throw new Error(`ZIP archive contains too many entries (limit ${MAX_FILES} files).`);
  }

  const rawFiles: Array<{ path: string; content: string }> = [];
  const skipped: string[] = [];
  let totalUncompressed = 0;

  for (const entry of entries) {
    if (entry.dir) continue;
    const safePath = sanitizeZipEntryPath(entry.name);
    if (!safePath) {
      skipped.push(entry.name);
      continue;
    }
    if (rawFiles.length >= MAX_FILES) {
      throw new Error(`ZIP archive exceeds the maximum limit of ${MAX_FILES} files.`);
    }

    const bytes = await entry.async('uint8array');
    if (bytes.byteLength > MAX_FILE_BYTES) {
      skipped.push(`${safePath} (exceeds 2 MB per file)`);
      continue;
    }
    totalUncompressed += bytes.byteLength;
    if (totalUncompressed > MAX_UNCOMPRESSED_BYTES) {
      throw new Error('ZIP uncompressed content exceeds the 25 MB safety limit.');
    }

    // Reject binary null-byte files
    let hasNull = false;
    for (let i = 0; i < Math.min(bytes.length, 4096); i++) {
      if (bytes[i] === 0) {
        hasNull = true;
        break;
      }
    }
    if (hasNull) {
      skipped.push(`${safePath} (binary file)`);
      continue;
    }

    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    rawFiles.push({ path: safePath, content: text });
  }

  if (rawFiles.length === 0) {
    throw new Error('No valid UTF-8 source files found in the ZIP archive.');
  }

  // Strip common single top-level root folder if all files share it
  const firstSegments = new Set(rawFiles.map((f) => f.path.split('/')[0]));
  const hasSharedRootFolder =
    firstSegments.size === 1 && rawFiles.every((f) => f.path.includes('/'));
  const stripPrefix = hasSharedRootFolder ? `${Array.from(firstSegments)[0]}/` : '';

  const folderSet = new Set<string>();
  const now = Date.now();
  const projectFiles: ProjectFile[] = rawFiles.map((rf, idx) => {
    const cleanPath = stripPrefix ? rf.path.slice(stripPrefix.length) : rf.path;
    const parts = cleanPath.split('/');
    for (let i = 1; i < parts.length; i++) {
      folderSet.add(parts.slice(0, i).join('/'));
    }
    const name = parts[parts.length - 1];
    return {
      id: `file_${now}_${idx}`,
      name,
      path: cleanPath,
      content: rf.content,
      language: detectLanguageFromPath(cleanPath),
      updatedAt: now,
    };
  });

  const derivedName =
    fileOrBuffer instanceof File
      ? fileOrBuffer.name.replace(/\.zip$/i, '') || fallbackName
      : fallbackName;

  return {
    name: derivedName,
    files: projectFiles,
    folders: Array.from(folderSet).sort(),
    skipped,
  };
}
