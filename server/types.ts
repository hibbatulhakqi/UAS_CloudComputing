export type SupportedExtension = 'pdf' | 'docx' | 'xlsx' | 'jpg' | 'jpeg';

export interface BucketRecord {
  name: string;
  description: string;
  createdAt: string;
  isSystemDefault: boolean;
}

export interface FolderRecord {
  id: string;
  bucketName: string;
  name: string;
  parentPath: string; // '' for bucket root, or 'Data Mahasiswa' or 'Data Mahasiswa/2026'
  fullPath: string;   // e.g. 'Data Mahasiswa' or 'Data Mahasiswa/2026'
  createdAt: string;
}

export interface FileObjectRecord {
  id: string;
  bucketName: string;
  folderPath: string; // '' for bucket root, or 'Data Mahasiswa'
  name: string;
  extension: string;
  mimeType: string;
  size: number;
  checksumSha256: string;
  etag: string;
  objectKey: string; // e.g. 'bucket-akademik/Data Mahasiswa/file.pdf'
  diskRelativePath: string; // relative inside STORAGE_ROOT/objects
  uploadedAt: string;
  updatedAt: string;
}

export interface StorageMetadata {
  version: number;
  buckets: BucketRecord[];
  folders: FolderRecord[];
  files: FileObjectRecord[];
}

export interface BucketSummary extends BucketRecord {
  fileCount: number;
  folderCount: number;
  totalSize: number;
}

export interface StorageSummaryResponse {
  buckets: BucketSummary[];
  totalUsedBytes: number;
  quotaBytes: number;
  totalFiles: number;
  totalFolders: number;
}
