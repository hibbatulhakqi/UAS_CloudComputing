export interface BucketSummary {
  name: string;
  description: string;
  createdAt: string;
  isSystemDefault: boolean;
  fileCount: number;
  folderCount: number;
  totalSize: number;
}

export interface StorageSummary {
  buckets: BucketSummary[];
  totalUsedBytes: number;
  quotaBytes: number;
  totalFiles: number;
  totalFolders: number;
}

export interface FolderItem {
  id: string;
  bucketName: string;
  name: string;
  parentPath: string;
  fullPath: string;
  createdAt: string;
  itemCount?: number;
  totalSize?: number;
}

export interface FileItem {
  id: string;
  bucketName: string;
  folderPath: string;
  name: string;
  extension: string;
  mimeType: string;
  size: number;
  checksumSha256: string;
  etag: string;
  objectKey: string;
  diskRelativePath: string;
  uploadedAt: string;
  updatedAt: string;
}

export interface BucketItemsResponse {
  bucket: {
    name: string;
    description: string;
    createdAt: string;
    isSystemDefault: boolean;
  };
  currentPath: string;
  folders: FolderItem[];
  files: FileItem[];
}

export interface SearchResponse {
  query: string;
  scope: string;
  files: FileItem[];
  folders: FolderItem[];
}

export interface FileInspectResponse {
  file: FileItem;
  preview: {
    previewType: 'image' | 'pdf' | 'docx' | 'xlsx' | 'binary';
    paragraphs?: string[];
    sheetName?: string;
    tableRows?: string[][];
  };
}
