import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import type {
  BucketRecord,
  BucketSummary,
  FileObjectRecord,
  FolderRecord,
  StorageMetadata,
  StorageSummaryResponse,
} from './types.ts';

export const ALLOWED_EXTENSIONS = new Set(['pdf', 'docx', 'xlsx', 'jpg', 'jpeg']);

export const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  txt: 'text/plain; charset=utf-8',
  csv: 'text/csv; charset=utf-8',
  png: 'image/png',
  json: 'application/json',
};

export function getStorageRoot(): string {
  if (process.env.STORAGE_ROOT) {
    return path.resolve(process.cwd(), process.env.STORAGE_ROOT);
  }
  if (process.env.VERCEL === '1') {
    return '/tmp/educloud_storage';
  }
  return path.resolve(process.cwd(), './storage_data');
}

export function getObjectsBaseDir(): string {
  return path.join(getStorageRoot(), 'objects');
}

export function getMetadataFilePath(): string {
  return path.join(getStorageRoot(), 'metadata.json');
}

export function getQuotaBytes(): number {
  const parsed = Number(process.env.STORAGE_QUOTA_BYTES);
  if (Number.isFinite(parsed) && parsed > 0) {
    return parsed;
  }
  return 524_288_000; // 500 MB default simulated institutional quota
}

export function ensureStorageDirs(): void {
  const root = getStorageRoot();
  const objectsDir = getObjectsBaseDir();
  if (!fs.existsSync(root)) {
    fs.mkdirSync(root, { recursive: true });
  }
  if (!fs.existsSync(objectsDir)) {
    fs.mkdirSync(objectsDir, { recursive: true });
  }
}

export function validateBucketName(name: string): string {
  const trimmed = name.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(trimmed)) {
    throw new Error(
      'Nama bucket harus 3–63 karakter, hanya huruf kecil, angka, dan tanda hubung (-).'
    );
  }
  if (trimmed.includes('--')) {
    throw new Error('Nama bucket tidak boleh mengandung dua tanda hubung berurutan.');
  }
  return trimmed;
}

export function validateFolderName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 64) {
    throw new Error('Nama folder harus 1–64 karakter.');
  }
  if (trimmed.includes('/') || trimmed.includes('\\') || trimmed.includes('..')) {
    throw new Error('Nama folder tidak boleh mengandung karakter /, \\, atau ..');
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9 _.-]*$/.test(trimmed)) {
    throw new Error(
      'Nama folder hanya boleh diawali huruf/angka dan berisi huruf, angka, spasi, _, -, atau titik.'
    );
  }
  return trimmed;
}

export function normalizeFolderPath(rawPath: string | undefined | null): string {
  if (!rawPath) return '';
  const cleaned = rawPath
    .split('/')
    .map((seg) => seg.trim())
    .filter((seg) => seg.length > 0);

  for (const seg of cleaned) {
    if (seg === '.' || seg === '..' || seg.includes('\\')) {
      throw new Error('Path folder tidak valid.');
    }
  }
  return cleaned.join('/');
}

export function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName).trim();
  const cleaned = base.replace(/[^\w.\- ()[\]]+/g, '_').replace(/^\.+/, '');
  if (!cleaned || cleaned.length > 180) {
    throw new Error('Nama file tidak valid atau terlalu panjang.');
  }
  return cleaned;
}

/**
 * Resolves a physical path strictly inside getObjectsBaseDir() with trailing path.sep check.
 */
export function resolveSafeObjectPath(diskRelativePath: string): string {
  const baseDir = getObjectsBaseDir();
  const normalizedRel = diskRelativePath.replace(/^[/\\]+/, '');
  const resolved = path.resolve(baseDir, normalizedRel);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Akses path di luar direktori penyimpanan ditolak.');
  }
  return resolved;
}

export function readMetadata(): StorageMetadata {
  ensureStorageDirs();
  const metaPath = getMetadataFilePath();
  if (!fs.existsSync(metaPath)) {
    return { version: 1, buckets: [], folders: [], files: [] };
  }
  const raw = fs.readFileSync(metaPath, 'utf8');
  const parsed = JSON.parse(raw) as StorageMetadata;
  return {
    version: parsed.version ?? 1,
    buckets: Array.isArray(parsed.buckets) ? parsed.buckets : [],
    folders: Array.isArray(parsed.folders) ? parsed.folders : [],
    files: Array.isArray(parsed.files) ? parsed.files : [],
  };
}

export function writeMetadata(data: StorageMetadata): void {
  ensureStorageDirs();
  const metaPath = getMetadataFilePath();
  const tempPath = `${metaPath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, metaPath);
}

export function getStorageSummary(): StorageSummaryResponse {
  const meta = readMetadata();
  const buckets: BucketSummary[] = meta.buckets.map((bucket) => {
    const bucketFiles = meta.files.filter((f) => f.bucketName === bucket.name);
    const bucketFolders = meta.folders.filter((fd) => fd.bucketName === bucket.name);
    const totalSize = bucketFiles.reduce((acc, f) => acc + f.size, 0);
    return {
      ...bucket,
      fileCount: bucketFiles.length,
      folderCount: bucketFolders.length,
      totalSize,
    };
  });

  const totalUsedBytes = meta.files.reduce((acc, f) => acc + f.size, 0);
  return {
    buckets,
    totalUsedBytes,
    quotaBytes: getQuotaBytes(),
    totalFiles: meta.files.length,
    totalFolders: meta.folders.length,
  };
}

export function createBucket(
  name: string,
  description: string,
  isSystemDefault = false
): BucketRecord {
  const validName = validateBucketName(name);
  const meta = readMetadata();

  if (meta.buckets.some((b) => b.name === validName)) {
    throw new Error(`Bucket "${validName}" sudah ada.`);
  }

  const bucketDir = resolveSafeObjectPath(validName);
  fs.mkdirSync(bucketDir, { recursive: true });

  const record: BucketRecord = {
    name: validName,
    description: description.trim() || 'Penyimpanan objek akademik',
    createdAt: new Date().toISOString(),
    isSystemDefault,
  };

  meta.buckets.push(record);
  writeMetadata(meta);
  return record;
}

export function deleteBucket(bucketName: string): { deletedFiles: number } {
  const validName = validateBucketName(bucketName);
  const meta = readMetadata();
  const exists = meta.buckets.some((b) => b.name === validName);
  if (!exists) {
    throw new Error(`Bucket "${validName}" tidak ditemukan.`);
  }

  const deletedFiles = meta.files.filter((f) => f.bucketName === validName).length;
  meta.buckets = meta.buckets.filter((b) => b.name !== validName);
  meta.folders = meta.folders.filter((fd) => fd.bucketName !== validName);
  meta.files = meta.files.filter((f) => f.bucketName !== validName);

  const bucketDir = resolveSafeObjectPath(validName);
  if (fs.existsSync(bucketDir)) {
    fs.rmSync(bucketDir, { recursive: true, force: true });
  }

  writeMetadata(meta);
  return { deletedFiles };
}

export function createFolder(
  bucketName: string,
  parentPathRaw: string,
  folderNameRaw: string
): FolderRecord {
  const validBucket = validateBucketName(bucketName);
  const parentPath = normalizeFolderPath(parentPathRaw);
  const validFolderName = validateFolderName(folderNameRaw);
  const meta = readMetadata();

  if (!meta.buckets.some((b) => b.name === validBucket)) {
    throw new Error(`Bucket "${validBucket}" tidak ditemukan.`);
  }

  if (parentPath) {
    const parentExists = meta.folders.some(
      (fd) => fd.bucketName === validBucket && fd.fullPath === parentPath
    );
    if (!parentExists) {
      throw new Error(`Folder induk "${parentPath}" tidak ditemukan.`);
    }
  }

  const fullPath = parentPath ? `${parentPath}/${validFolderName}` : validFolderName;
  if (
    meta.folders.some(
      (fd) =>
        fd.bucketName === validBucket &&
        fd.fullPath.toLowerCase() === fullPath.toLowerCase()
    )
  ) {
    throw new Error(`Folder "${validFolderName}" sudah ada di lokasi ini.`);
  }

  const folderDir = resolveSafeObjectPath(path.posix.join(validBucket, fullPath));
  fs.mkdirSync(folderDir, { recursive: true });

  const record: FolderRecord = {
    id: crypto.randomUUID(),
    bucketName: validBucket,
    name: validFolderName,
    parentPath,
    fullPath,
    createdAt: new Date().toISOString(),
  };

  meta.folders.push(record);
  writeMetadata(meta);
  return record;
}

export function deleteFolder(
  bucketName: string,
  folderPathRaw: string
): { deletedFolders: number; deletedFiles: number } {
  const validBucket = validateBucketName(bucketName);
  const targetPath = normalizeFolderPath(folderPathRaw);
  if (!targetPath) {
    throw new Error('Path folder yang akan dihapus wajib diisi.');
  }

  const meta = readMetadata();
  const folderExists = meta.folders.some(
    (fd) => fd.bucketName === validBucket && fd.fullPath === targetPath
  );
  if (!folderExists) {
    throw new Error(`Folder "${targetPath}" tidak ditemukan.`);
  }

  const prefix = `${targetPath}/`;
  const beforeFolders = meta.folders.length;
  const beforeFiles = meta.files.length;

  meta.folders = meta.folders.filter(
    (fd) =>
      fd.bucketName !== validBucket ||
      (fd.fullPath !== targetPath && !fd.fullPath.startsWith(prefix))
  );

  meta.files = meta.files.filter(
    (f) =>
      f.bucketName !== validBucket ||
      (f.folderPath !== targetPath && !f.folderPath.startsWith(prefix))
  );

  const folderDir = resolveSafeObjectPath(path.posix.join(validBucket, targetPath));
  if (fs.existsSync(folderDir)) {
    fs.rmSync(folderDir, { recursive: true, force: true });
  }

  writeMetadata(meta);
  return {
    deletedFolders: beforeFolders - meta.folders.length,
    deletedFiles: beforeFiles - meta.files.length,
  };
}

export function listBucketItems(bucketName: string, folderPathRaw: string) {
  const validBucket = validateBucketName(bucketName);
  const currentPath = normalizeFolderPath(folderPathRaw);
  const meta = readMetadata();

  const bucket = meta.buckets.find((b) => b.name === validBucket);
  if (!bucket) {
    throw new Error(`Bucket "${validBucket}" tidak ditemukan.`);
  }

  const folders = meta.folders
    .filter((fd) => fd.bucketName === validBucket && fd.parentPath === currentPath)
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  // Calculate recursive item counts and sizes for each folder in current view
  const folderSummaries = folders.map((fd) => {
    const prefix = `${fd.fullPath}/`;
    const containedFiles = meta.files.filter(
      (f) =>
        f.bucketName === validBucket &&
        (f.folderPath === fd.fullPath || f.folderPath.startsWith(prefix))
    );
    const containedSubfolders = meta.folders.filter(
      (sub) => sub.bucketName === validBucket && sub.fullPath.startsWith(prefix)
    );
    return {
      ...fd,
      itemCount: containedFiles.length + containedSubfolders.length,
      totalSize: containedFiles.reduce((acc, f) => acc + f.size, 0),
    };
  });

  const files = meta.files
    .filter((f) => f.bucketName === validBucket && f.folderPath === currentPath)
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  return {
    bucket,
    currentPath,
    folders: folderSummaries,
    files,
  };
}

export function saveFileObject(params: {
  bucketName: string;
  folderPath: string;
  originalName: string;
  buffer: Buffer;
  mimeType?: string;
  allowOtherFormats?: boolean;
}): FileObjectRecord {
  const validBucket = validateBucketName(params.bucketName);
  const normalizedFolder = normalizeFolderPath(params.folderPath);
  const cleanName = sanitizeFileName(params.originalName);
  const ext = path.extname(cleanName).replace('.', '').toLowerCase();

  if (!ext) {
    throw new Error(`File "${cleanName}" tidak memiliki ekstensi format yang valid.`);
  }

  if (!params.allowOtherFormats && !ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(
      `Format ".${ext}" ditolak. Format standar yang didukung adalah PDF, DOCX, XLSX, dan JPG.`
    );
  }

  const meta = readMetadata();
  if (!meta.buckets.some((b) => b.name === validBucket)) {
    throw new Error(`Bucket "${validBucket}" tidak ditemukan.`);
  }

  if (normalizedFolder) {
    const folderExists = meta.folders.some(
      (fd) => fd.bucketName === validBucket && fd.fullPath === normalizedFolder
    );
    if (!folderExists) {
      throw new Error(`Folder tujuan "${normalizedFolder}" tidak ditemukan.`);
    }
  }

  const id = crypto.randomUUID();
  const uniqueDiskName = `${id.slice(0, 8)}-${cleanName}`;
  const diskRelativePath = normalizedFolder
    ? path.posix.join(validBucket, normalizedFolder, uniqueDiskName)
    : path.posix.join(validBucket, uniqueDiskName);

  const absTarget = resolveSafeObjectPath(diskRelativePath);
  fs.mkdirSync(path.dirname(absTarget), { recursive: true });
  fs.writeFileSync(absTarget, params.buffer);

  const sha256 = crypto.createHash('sha256').update(params.buffer).digest('hex');
  const md5 = crypto.createHash('md5').update(params.buffer).digest('hex');
  const now = new Date().toISOString();

  const objectKey = normalizedFolder
    ? `${validBucket}/${normalizedFolder}/${cleanName}`
    : `${validBucket}/${cleanName}`;

  // If a file with the same objectKey exists, replace its record cleanly
  const existingIdx = meta.files.findIndex((f) => f.objectKey === objectKey);
  if (existingIdx !== -1) {
    const oldFile = meta.files[existingIdx];
    try {
      const oldAbs = resolveSafeObjectPath(oldFile.diskRelativePath);
      if (fs.existsSync(oldAbs)) {
        fs.unlinkSync(oldAbs);
      }
    } catch {
      // ignore missing old file
    }
    meta.files.splice(existingIdx, 1);
  }

  const resolvedMime =
    MIME_BY_EXT[ext] || params.mimeType || 'application/octet-stream';

  const record: FileObjectRecord = {
    id,
    bucketName: validBucket,
    folderPath: normalizedFolder,
    name: cleanName,
    extension: ext === 'jpeg' ? 'jpg' : ext,
    mimeType: resolvedMime,
    size: params.buffer.length,
    checksumSha256: sha256,
    etag: `"${md5}"`,
    objectKey,
    diskRelativePath,
    uploadedAt: now,
    updatedAt: now,
  };

  meta.files.push(record);
  writeMetadata(meta);
  return record;
}

export function getFileObjectById(id: string): FileObjectRecord | null {
  const meta = readMetadata();
  return meta.files.find((f) => f.id === id) ?? null;
}

export function deleteFileObject(id: string): FileObjectRecord {
  const meta = readMetadata();
  const idx = meta.files.findIndex((f) => f.id === id);
  if (idx === -1) {
    throw new Error('Objek file tidak ditemukan.');
  }

  const [removed] = meta.files.splice(idx, 1);
  const absPath = resolveSafeObjectPath(removed.diskRelativePath);
  if (fs.existsSync(absPath)) {
    fs.unlinkSync(absPath);
  }
  writeMetadata(meta);
  return removed;
}

export function searchObjects(query: string, bucketFilter?: string) {
  const q = query.trim().toLowerCase();
  const meta = readMetadata();

  let targetBucket = '';
  if (bucketFilter && bucketFilter !== 'ALL') {
    targetBucket = validateBucketName(bucketFilter);
  }

  const files = meta.files.filter((f) => {
    if (targetBucket && f.bucketName !== targetBucket) return false;
    if (!q) return true;
    return (
      f.name.toLowerCase().includes(q) ||
      f.folderPath.toLowerCase().includes(q) ||
      f.extension.toLowerCase().includes(q)
    );
  });

  const folders = meta.folders.filter((fd) => {
    if (targetBucket && fd.bucketName !== targetBucket) return false;
    if (!q) return false;
    return fd.name.toLowerCase().includes(q) || fd.fullPath.toLowerCase().includes(q);
  });

  return {
    query,
    scope: targetBucket || 'ALL',
    files: files.sort((a, b) => a.name.localeCompare(b.name, 'id')),
    folders: folders.sort((a, b) => a.name.localeCompare(b.name, 'id')),
  };
}

/**
 * Parses lightweight readable preview content from .docx and .xlsx packages
 * so the browser detail modal can render authentic document text & spreadsheet rows.
 */
export async function inspectFileContent(file: FileObjectRecord): Promise<{
  previewType: 'image' | 'pdf' | 'docx' | 'xlsx' | 'binary';
  paragraphs?: string[];
  sheetName?: string;
  tableRows?: string[][];
}> {
  const absPath = resolveSafeObjectPath(file.diskRelativePath);
  if (!fs.existsSync(absPath)) {
    throw new Error('Berkas fisik tidak ditemukan di storage.');
  }

  const ext = file.extension.toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg' || ext === 'png') {
    return { previewType: 'image' };
  }
  if (ext === 'pdf') {
    return { previewType: 'pdf' };
  }

  const buf = fs.readFileSync(absPath);

  if (ext === 'docx') {
    try {
      const zip = await JSZip.loadAsync(buf);
      const docXml = await zip.file('word/document.xml')?.async('string');
      if (!docXml) return { previewType: 'docx', paragraphs: [] };
      const paraMatches = docXml.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) ?? [];
      const paragraphs: string[] = [];
      for (const pXml of paraMatches) {
        const textMatches = pXml.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) ?? [];
        const line = textMatches
          .map((t) =>
            t
              .replace(/<[^>]+>/g, '')
              .replace(/&amp;/g, '&')
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .replace(/&quot;/g, '"')
              .replace(/&apos;/g, "'")
          )
          .join('')
          .trim();
        if (line) paragraphs.push(line);
      }
      return { previewType: 'docx', paragraphs: paragraphs.slice(0, 40) };
    } catch {
      return { previewType: 'docx', paragraphs: ['Pratinjau XML DOCX tidak tersedia untuk berkas ini.'] };
    }
  }

  if (ext === 'xlsx') {
    try {
      const zip = await JSZip.loadAsync(buf);
      const ssXml = await zip.file('xl/sharedStrings.xml')?.async('string');
      const sheetXml = await zip.file('xl/worksheets/sheet1.xml')?.async('string');
      const wbXml = await zip.file('xl/workbook.xml')?.async('string');

      const sheetNameMatch = wbXml?.match(/<sheet[^>]*name="([^"]+)"/);
      const sheetName = sheetNameMatch ? sheetNameMatch[1] : 'Sheet1';

      const sharedStrings: string[] = [];
      if (ssXml) {
        const siMatches = ssXml.match(/<si>[\s\S]*?<\/si>/g) ?? [];
        for (const si of siMatches) {
          const tMatches = si.match(/<t[^>]*>([\s\S]*?)<\/t>/g) ?? [];
          sharedStrings.push(
            tMatches
              .map((t) =>
                t
                  .replace(/<[^>]+>/g, '')
                  .replace(/&amp;/g, '&')
                  .replace(/&lt;/g, '<')
                  .replace(/&gt;/g, '>')
              )
              .join('')
          );
        }
      }

      const tableRows: string[][] = [];
      if (sheetXml) {
        const rowMatches = sheetXml.match(/<row[^>]*>[\s\S]*?<\/row>/g) ?? [];
        for (const rXml of rowMatches.slice(0, 30)) {
          const cells: string[] = [];
          const cellMatches = rXml.match(/<c[^>]*>[\s\S]*?<\/c>/g) ?? [];
          for (const cXml of cellMatches) {
            const isShared = /\bt="s"/.test(cXml);
            const vMatch = cXml.match(/<v>([\s\S]*?)<\/v>/);
            if (!vMatch) {
              cells.push('');
            } else if (isShared) {
              const idx = Number(vMatch[1]);
              cells.push(sharedStrings[idx] ?? '');
            } else {
              cells.push(vMatch[1]);
            }
          }
          if (cells.length > 0) tableRows.push(cells);
        }
      }
      return { previewType: 'xlsx', sheetName, tableRows };
    } catch {
      return { previewType: 'xlsx', sheetName: 'Sheet1', tableRows: [] };
    }
  }

  return { previewType: 'binary' };
}
