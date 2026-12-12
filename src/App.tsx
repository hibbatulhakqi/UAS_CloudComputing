import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  Download,
  Eye,
  FolderPlus,
  HardDrive,
  Info,
  Menu,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BucketSidebar } from './components/BucketSidebar';
import { FileTypeIcon } from './components/FileTypeIcon';
import {
  ArchitectureInfoModal,
  ConfirmModal,
  CreateBucketModal,
  CreateFolderModal,
  FileInspectModal,
} from './components/Modals';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import type {
  BucketItemsResponse,
  FileItem,
  FolderItem,
  SearchResponse,
  StorageSummary,
} from './types';
import { formatBytes, formatDateTime, getExtensionLabel } from './utils/format';

const STANDARD_EXTENSIONS = new Set(['pdf', 'docx', 'xlsx', 'jpg', 'jpeg']);

type FormatFilter = 'ALL' | 'pdf' | 'docx' | 'xlsx' | 'jpg';
type SearchScope = 'ACTIVE' | 'ALL';

interface ToastBanner {
  id: number;
  tone: 'success' | 'error';
  text: string;
}

export default function App() {
  const [summary, setSummary] = useState<StorageSummary | null>(null);
  const [activeBucket, setActiveBucket] = useState<string>('bucket-akademik');
  const [currentPath, setCurrentPath] = useState<string>('');
  const [itemsData, setItemsData] = useState<BucketItemsResponse | null>(null);
  const [loadingBucket, setLoadingBucket] = useState<boolean>(true);
  const [bucketError, setBucketError] = useState<string>('');

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchScope, setSearchScope] = useState<SearchScope>('ACTIVE');
  const [formatFilter, setFormatFilter] = useState<FormatFilter>('ALL');
  const [searchResult, setSearchResult] = useState<SearchResponse | null>(null);
  const [searching, setSearching] = useState<boolean>(false);

  // Upload & Drag-and-drop
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [allowOtherFormats, setAllowOtherFormats] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Modals & Mobile Drawer
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [createBucketOpen, setCreateBucketOpen] = useState<boolean>(false);
  const [createFolderOpen, setCreateFolderOpen] = useState<boolean>(false);
  const [archModalOpen, setArchModalOpen] = useState<boolean>(false);
  const [inspectFile, setInspectFile] = useState<FileItem | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    tone: 'danger' | 'primary';
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Notification banner
  const [toast, setToast] = useState<ToastBanner | null>(null);

  const showToast = useCallback((tone: 'success' | 'error', text: string) => {
    const id = Date.now();
    setToast({ id, tone, text });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  const fetchSummary = useCallback(async () => {
    const res = await fetch('/api/storage/summary');
    if (!res.ok) throw new Error('Gagal memuat ringkasan bucket.');
    const data = (await res.json()) as StorageSummary;
    setSummary(data);
    return data;
  }, []);

  const fetchBucketItems = useCallback(
    async (bucketName: string, folderPath: string) => {
      if (!bucketName) {
        setItemsData(null);
        setLoadingBucket(false);
        return;
      }
      setLoadingBucket(true);
      setBucketError('');
      try {
        const params = new URLSearchParams();
        if (folderPath) params.set('path', folderPath);
        const res = await fetch(
          `/api/buckets/${encodeURIComponent(bucketName)}/items?${params.toString()}`
        );
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(errBody.error || 'Gagal memuat isi bucket.');
        }
        const data = (await res.json()) as BucketItemsResponse;
        setItemsData(data);
      } catch (err) {
        setBucketError(
          err instanceof Error ? err.message : 'Gagal memuat isi bucket.'
        );
        setItemsData(null);
      } finally {
        setLoadingBucket(false);
      }
    },
    []
  );

  // Initial load
  useEffect(() => {
    fetchSummary()
      .then((data) => {
        const first = data.buckets[0]?.name || '';
        setActiveBucket((prev) =>
          data.buckets.some((b) => b.name === prev) ? prev : first
        );
      })
      .catch((err) => {
        setBucketError(
          err instanceof Error ? err.message : 'Gagal terhubung ke server.'
        );
        setLoadingBucket(false);
      });
  }, [fetchSummary]);

  // Reload active bucket items when bucket or folder path changes
  useEffect(() => {
    if (activeBucket) {
      fetchBucketItems(activeBucket, currentPath);
    } else {
      setItemsData(null);
      setLoadingBucket(false);
    }
  }, [activeBucket, currentPath, fetchBucketItems]);

  // Live search effect
  const isSearchActive = searchQuery.trim().length > 0;

  const runSearch = useCallback(async () => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResult(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    try {
      const params = new URLSearchParams();
      params.set('q', q);
      params.set('bucket', searchScope === 'ACTIVE' && activeBucket ? activeBucket : 'ALL');
      const res = await fetch(`/api/search?${params.toString()}`);
      if (!res.ok) throw new Error('Pencarian gagal.');
      const data = (await res.json()) as SearchResponse;
      setSearchResult(data);
    } catch {
      setSearchResult(null);
    } finally {
      setSearching(false);
    }
  }, [searchQuery, searchScope, activeBucket]);

  useEffect(() => {
    if (!isSearchActive) {
      setSearchResult(null);
      return;
    }
    const timer = setTimeout(() => {
      void runSearch();
    }, 150);
    return () => clearTimeout(timer);
  }, [isSearchActive, runSearch]);

  const activeBucketMeta = useMemo(
    () => summary?.buckets.find((b) => b.name === activeBucket) ?? null,
    [summary, activeBucket]
  );

  const breadcrumbs = useMemo(() => {
    if (!currentPath) return [];
    const parts = currentPath.split('/').filter(Boolean);
    return parts.map((label, idx) => ({
      label,
      path: parts.slice(0, idx + 1).join('/'),
    }));
  }, [currentPath]);

  const handleSelectBucket = (name: string) => {
    setActiveBucket(name);
    setCurrentPath('');
    setFormatFilter('ALL');
  };

  const handleCreateBucket = async (name: string, description: string) => {
    const res = await fetch('/api/buckets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description }),
    });
    const body = (await res.json()) as {
      error?: string;
      bucket?: { name: string };
      summary?: StorageSummary;
    };
    if (!res.ok) {
      throw new Error(body.error || 'Gagal membuat bucket.');
    }
    if (body.summary) setSummary(body.summary);
    if (body.bucket?.name) {
      setActiveBucket(body.bucket.name);
      setCurrentPath('');
      showToast('success', `Bucket "${body.bucket.name}" berhasil dibuat.`);
    }
  };

  const handleDeleteBucket = () => {
    if (!activeBucket) return;
    const target = activeBucket;
    setConfirmState({
      title: `Hapus bucket "${target}"?`,
      message:
        'Seluruh folder dan berkas di dalam bucket ini akan dihapus permanen dari penyimpanan server.',
      confirmLabel: 'Hapus bucket',
      tone: 'danger',
      onConfirm: async () => {
        const res = await fetch(`/api/buckets/${encodeURIComponent(target)}`, {
          method: 'DELETE',
        });
        const body = (await res.json()) as {
          error?: string;
          summary?: StorageSummary;
        };
        if (!res.ok) {
          showToast('error', body.error || 'Gagal menghapus bucket.');
          return;
        }
        const nextSummary = body.summary ?? (await fetchSummary());
        setSummary(nextSummary);
        const nextBucket = nextSummary.buckets[0]?.name || '';
        setActiveBucket(nextBucket);
        setCurrentPath('');
        showToast('success', `Bucket "${target}" telah dihapus.`);
      },
    });
  };

  const handleCreateFolder = async (folderName: string) => {
    if (!activeBucket) return;
    const res = await fetch(
      `/api/buckets/${encodeURIComponent(activeBucket)}/folders`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parentPath: currentPath, name: folderName }),
      }
    );
    const body = (await res.json()) as {
      error?: string;
      summary?: StorageSummary;
    };
    if (!res.ok) {
      throw new Error(body.error || 'Gagal membuat folder.');
    }
    if (body.summary) setSummary(body.summary);
    await fetchBucketItems(activeBucket, currentPath);
    showToast('success', `Folder "${folderName}" berhasil dibuat.`);
  };

  const handleDeleteFolder = (folder: FolderItem) => {
    setConfirmState({
      title: `Hapus folder "${folder.name}"?`,
      message:
        'Folder beserta seluruh sub-folder dan berkas di dalamnya akan dihapus permanen.',
      confirmLabel: 'Hapus folder',
      tone: 'danger',
      onConfirm: async () => {
        const params = new URLSearchParams({ path: folder.fullPath });
        const res = await fetch(
          `/api/buckets/${encodeURIComponent(folder.bucketName)}/folders?${params.toString()}`,
          { method: 'DELETE' }
        );
        const body = (await res.json()) as {
          error?: string;
          summary?: StorageSummary;
        };
        if (!res.ok) {
          showToast('error', body.error || 'Gagal menghapus folder.');
          return;
        }
        if (body.summary) setSummary(body.summary);
        await fetchBucketItems(activeBucket, currentPath);
        if (isSearchActive) await runSearch();
        showToast('success', `Folder "${folder.name}" berhasil dihapus.`);
      },
    });
  };

  const handleDeleteFile = (file: FileItem) => {
    setConfirmState({
      title: `Hapus file "${file.name}"?`,
      message: `Berkas ini akan dihapus permanen dari ${file.bucketName}${
        file.folderPath ? `/${file.folderPath}` : ''
      }.`,
      confirmLabel: 'Hapus berkas',
      tone: 'danger',
      onConfirm: async () => {
        const res = await fetch(`/api/objects/${encodeURIComponent(file.id)}`, {
          method: 'DELETE',
        });
        const body = (await res.json()) as {
          error?: string;
          summary?: StorageSummary;
        };
        if (!res.ok) {
          showToast('error', body.error || 'Gagal menghapus berkas.');
          return;
        }
        if (body.summary) setSummary(body.summary);
        await fetchBucketItems(activeBucket, currentPath);
        if (isSearchActive) await runSearch();
        showToast('success', `File "${file.name}" berhasil dihapus.`);
      },
    });
  };

  const handlePopulateDummy = async () => {
    try {
      const res = await fetch('/api/storage/populate-dummy', { method: 'POST' });
      const body = (await res.json()) as {
        error?: string;
        message?: string;
        addedFiles?: number;
        summary?: StorageSummary;
      };
      if (!res.ok) {
        showToast('error', body.error || 'Gagal mengisi data dummy.');
        return;
      }
      if (body.summary) setSummary(body.summary);
      if (activeBucket) await fetchBucketItems(activeBucket, currentPath);
      if (isSearchActive) await runSearch();
      showToast(
        'success',
        body.addedFiles && body.addedFiles > 0
          ? `${body.addedFiles} file dummy berhasil ditambahkan ke folder yang tersedia.`
          : 'Semua folder yang ada sudah terisi lengkap (minimal 3 file per folder).'
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Gagal mengisi data dummy.'
      );
    }
  };

  const handleResetSeed = () => {
    setConfirmState({
      title: 'Pulihkan data bawaan (5 bucket & file contoh)?',
      message:
        'Tindakan ini akan mengatur ulang seluruh bucket, folder, dan 48 file contoh valid sesuai konfigurasi awal.',
      confirmLabel: 'Pulihkan sekarang',
      tone: 'primary',
      onConfirm: async () => {
        const res = await fetch('/api/storage/reset-seed', { method: 'POST' });
        const body = (await res.json()) as {
          error?: string;
          summary?: StorageSummary;
        };
        if (!res.ok) {
          showToast('error', body.error || 'Gagal memulihkan data bawaan.');
          return;
        }
        if (body.summary) setSummary(body.summary);
        setActiveBucket('bucket-akademik');
        setCurrentPath('');
        setSearchQuery('');
        await fetchBucketItems('bucket-akademik', '');
        showToast('success', '5 bucket bawaan dan seluruh file contoh berhasil dipulihkan.');
      },
    });
  };

  const uploadFiles = async (fileList: FileList | File[]) => {
    if (!activeBucket) {
      showToast('error', 'Pilih atau buat bucket terlebih dahulu.');
      return;
    }

    const filesArray = Array.from(fileList);
    if (filesArray.length === 0) return;

    const validFiles: File[] = [];
    const rejectedNames: string[] = [];

    for (const file of filesArray) {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      if (!allowOtherFormats && !STANDARD_EXTENSIONS.has(ext)) {
        rejectedNames.push(file.name);
      } else {
        validFiles.push(file);
      }
    }

    if (rejectedNames.length > 0 && validFiles.length === 0) {
      showToast(
        'error',
        `Format ditolak untuk: ${rejectedNames.join(', ')}. Hanya mendukung PDF, DOCX, XLSX, dan JPG (aktifkan Mode Uji jika ingin menguji format lain).`
      );
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.set('folderPath', currentPath);
      formData.set('allowOtherFormats', allowOtherFormats ? 'true' : 'false');
      for (const file of validFiles) {
        formData.append('files', file);
      }

      const res = await fetch(
        `/api/buckets/${encodeURIComponent(activeBucket)}/upload`,
        {
          method: 'POST',
          body: formData,
        }
      );

      const body = (await res.json()) as {
        error?: string;
        errors?: string[];
        uploaded?: FileItem[];
        summary?: StorageSummary;
      };

      if (!res.ok) {
        throw new Error(body.error || 'Gagal mengunggah file.');
      }

      if (body.summary) setSummary(body.summary);
      await fetchBucketItems(activeBucket, currentPath);
      if (isSearchActive) await runSearch();

      const count = body.uploaded?.length ?? validFiles.length;
      if (rejectedNames.length > 0) {
        showToast(
          'success',
          `${count} file berhasil diunggah. ${rejectedNames.length} file ditolak karena format tidak didukung.`
        );
      } else {
        showToast(
          'success',
          `${count} file berhasil diunggah ke ${activeBucket}${
            currentPath ? `/${currentPath}` : ''
          }.`
        );
      }
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Gagal mengunggah berkas.'
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Determine displayed rows (either search results or current directory contents)
  const displayedFolders: FolderItem[] = useMemo(() => {
    if (isSearchActive) {
      return searchResult?.folders ?? [];
    }
    return itemsData?.folders ?? [];
  }, [isSearchActive, searchResult, itemsData]);

  const displayedFiles: FileItem[] = useMemo(() => {
    const rawFiles = isSearchActive
      ? searchResult?.files ?? []
      : itemsData?.files ?? [];

    if (formatFilter === 'ALL') return rawFiles;
    return rawFiles.filter(
      (f) => f.extension.toLowerCase() === formatFilter.toLowerCase()
    );
  }, [isSearchActive, searchResult, itemsData, formatFilter]);

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget === e.target) {
      setIsDragging(false);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void uploadFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-white text-slate-900">
      {/* Left Sidebar: Daftar Bucket & Total Terpakai */}
      <BucketSidebar
        summary={summary}
        activeBucket={activeBucket}
        onSelectBucket={handleSelectBucket}
        onOpenCreateBucket={() => setCreateBucketOpen(true)}
        onPopulateDummy={handlePopulateDummy}
        onOpenResetSeed={handleResetSeed}
        isOpenMobile={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Right Workspace */}
      <div className="flex flex-1 flex-col min-w-0 h-full bg-white">
        {/* Top Workspace Header */}
        <header className="shrink-0 border-b border-slate-200 bg-white px-4 sm:px-6 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Buka daftar bucket"
                className="lg:hidden p-2 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <h1 className="font-mono text-base sm:text-lg font-bold text-slate-900 truncate">
                    {activeBucket || 'Tidak ada bucket'}
                  </h1>
                  {activeBucketMeta && (
                    <span className="hidden sm:inline text-xs text-slate-500 truncate">
                      — {activeBucketMeta.description}
                    </span>
                  )}
                </div>

                {/* Breadcrumb trail */}
                <nav
                  aria-label="Breadcrumb lokasi folder"
                  className="mt-1 flex items-center flex-wrap gap-1 text-xs text-slate-500"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentPath('');
                      setSearchQuery('');
                    }}
                    className={`font-mono hover:text-blue-600 transition-colors cursor-pointer ${
                      !currentPath && !isSearchActive
                        ? 'text-slate-900 font-medium'
                        : 'text-slate-500'
                    }`}
                  >
                    {activeBucket || 'root'}
                  </button>
                  {breadcrumbs.map((crumb, idx) => {
                    const isLast = idx === breadcrumbs.length - 1;
                    return (
                      <span key={crumb.path} className="inline-flex items-center gap-1">
                        <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        <button
                          type="button"
                          onClick={() => {
                            setCurrentPath(crumb.path);
                            setSearchQuery('');
                          }}
                          className={`font-mono hover:text-blue-600 transition-colors cursor-pointer ${
                            isLast
                              ? 'text-slate-900 font-medium'
                              : 'text-slate-500'
                          }`}
                        >
                          {crumb.label}
                        </button>
                      </span>
                    );
                  })}
                </nav>
              </div>
            </div>

            {/* Action toolbar */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setCreateFolderOpen(true)}
                disabled={!activeBucket}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FolderPlus className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                Folder baru
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={!activeBucket || uploading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {uploading ? 'Mengunggah...' : 'Unggah file'}
              </button>

              <button
                type="button"
                onClick={handleDeleteBucket}
                disabled={!activeBucket}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 bg-white text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Hapus bucket
              </button>

              <PWAInstallButton />

              <button
                type="button"
                onClick={() => setArchModalOpen(true)}
                aria-label="Informasi Arsitektur & Endpoint"
                title="Arsitektur & Endpoint API"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Info className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden xl:inline">Info API</span>
              </button>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={allowOtherFormats ? undefined : '.pdf,.docx,.xlsx,.jpg,.jpeg'}
            className="hidden"
            onChange={(e) => {
              if (e.target.files) {
                void uploadFiles(e.target.files);
              }
            }}
          />
        </header>

        {/* Main Scrollable Content */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 pt-5 pb-20 sm:pb-5 space-y-5 bg-slate-50/40">
          {/* Toast notification */}
          {toast && (
            <div
              role="status"
              className={`flex items-center justify-between gap-3 px-4 py-3 rounded-lg border text-xs font-medium ${
                toast.tone === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Tutup notifikasi"
                className="p-0.5 rounded hover:bg-black/5 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Search & Filter Row */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-1 items-center gap-2 max-w-xl">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama..."
                  aria-label="Cari nama file atau folder"
                  className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Bersihkan pencarian"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Search Scope Segmented Control */}
              <div
                className="inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200 shrink-0"
                role="group"
                aria-label="Cakupan pencarian"
              >
                <button
                  type="button"
                  onClick={() => setSearchScope('ACTIVE')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    searchScope === 'ACTIVE'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Bucket aktif
                </button>
                <button
                  type="button"
                  onClick={() => setSearchScope('ALL')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    searchScope === 'ALL'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Semua bucket
                </button>
              </div>
            </div>

            {/* Format Filter Controls */}
            <div
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200 self-start md:self-auto"
              role="group"
              aria-label="Filter format file"
            >
              {(
                [
                  { id: 'ALL', label: 'Semua' },
                  { id: 'pdf', label: 'PDF' },
                  { id: 'docx', label: 'DOCX' },
                  { id: 'xlsx', label: 'XLSX' },
                  { id: 'jpg', label: 'JPG' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFormatFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    formatFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Drag-and-Drop Upload Area */}
          {!isSearchActive && activeBucket && (
            <div
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              className={`rounded-xl border-2 border-dashed px-5 py-4 transition-colors ${
                isDragging
                  ? 'border-blue-500 bg-blue-50/70'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                      isDragging
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Upload className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800">
                      Seret &amp; lepas file di sini atau{' '}
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="text-blue-600 hover:underline font-semibold cursor-pointer"
                      >
                        pilih berkas dari komputer
                      </button>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Target:{' '}
                      <span className="font-mono text-slate-700">
                        {activeBucket}
                        {currentPath ? `/${currentPath}` : '/'}
                      </span>{' '}
                      · Format standar: PDF, DOCX, XLSX, JPG (maks. 25 MB)
                    </p>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-slate-600 shrink-0 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={allowOtherFormats}
                    onChange={(e) => setAllowOtherFormats(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Mode uji: izinkan format lain</span>
                </label>
              </div>
            </div>
          )}

          {/* Search Info Strip */}
          {isSearchActive && (
            <div className="flex items-center justify-between text-xs text-slate-600 px-1">
              <span>
                {searching
                  ? 'Mencari dokumen...'
                  : `Hasil pencarian "${searchQuery.trim()}" pada ${
                      searchScope === 'ALL' ? 'semua bucket' : activeBucket
                    }: ${displayedFiles.length} file, ${displayedFolders.length} folder`}
              </span>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-blue-600 hover:underline font-medium cursor-pointer"
              >
                Kembali ke tampilan folder
              </button>
            </div>
          )}

          {/* Object & Folder Data Table */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            {bucketError ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-medium text-red-700">{bucketError}</p>
                <button
                  type="button"
                  onClick={() => fetchBucketItems(activeBucket, currentPath)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Coba muat ulang
                </button>
              </div>
            ) : loadingBucket && !isSearchActive ? (
              <div className="divide-y divide-slate-100">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="flex items-center justify-between px-4 py-3 animate-pulse"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-md bg-slate-100" />
                      <div className="h-3.5 w-48 rounded bg-slate-100" />
                    </div>
                    <div className="h-3.5 w-20 rounded bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : !activeBucket && !isSearchActive ? (
              <div className="p-12 text-center space-y-3">
                <HardDrive className="h-9 w-9 mx-auto text-slate-300" />
                <div className="text-sm font-medium text-slate-700">
                  Belum ada bucket yang dipilih
                </div>
                <p className="text-xs text-slate-500">
                  Buat bucket baru di panel kiri untuk mulai mengelola dokumen.
                </p>
              </div>
            ) : displayedFolders.length === 0 && displayedFiles.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <Search className="h-8 w-8 mx-auto text-slate-300" />
                <div className="text-sm font-semibold text-slate-800">
                  {isSearchActive
                    ? `Tidak ada berkas yang cocok dengan "${searchQuery.trim()}"`
                    : formatFilter !== 'ALL'
                      ? `Tidak ada berkas berformat ${formatFilter.toUpperCase()} di lokasi ini`
                      : 'Folder ini masih kosong'}
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  {isSearchActive
                    ? 'Coba kata kunci lain atau ubah cakupan pencarian ke "Semua bucket".'
                    : 'Buat sub-folder baru atau unggah dokumen PDF, DOCX, XLSX, atau JPG ke lokasi ini.'}
                </p>
                <div className="pt-1 flex items-center justify-center gap-2">
                  {isSearchActive ? (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Reset pencarian
                    </button>
                  ) : formatFilter !== 'ALL' ? (
                    <button
                      type="button"
                      onClick={() => setFormatFilter('ALL')}
                      className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Tampilkan semua format
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 cursor-pointer"
                    >
                      Unggah file pertama
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
                      <th className="py-2.5 pl-4 pr-3">Nama</th>
                      <th className="py-2.5 px-3">
                        {isSearchActive ? 'Lokasi (Bucket / Folder)' : 'Tipe / Format'}
                      </th>
                      <th className="py-2.5 px-3 text-right">Ukuran</th>
                      <th className="py-2.5 px-3 hidden sm:table-cell">Diubah</th>
                      <th className="py-2.5 pl-3 pr-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {/* Folder Rows */}
                    {displayedFolders.map((folder) => (
                      <tr
                        key={folder.id}
                        className="group hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-2.5 pl-4 pr-3">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveBucket(folder.bucketName);
                              setCurrentPath(folder.fullPath);
                              setSearchQuery('');
                            }}
                            className="flex items-center gap-3 min-w-0 text-left cursor-pointer group/btn"
                          >
                            <FileTypeIcon kind="folder" />
                            <span className="font-medium text-slate-900 group-hover/btn:text-blue-600 truncate">
                              {folder.name}
                            </span>
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-500">
                          {isSearchActive ? (
                            <span className="font-mono text-slate-600">
                              {folder.bucketName} / {folder.parentPath || 'root'}
                            </span>
                          ) : (
                            <span>
                              Folder · {folder.itemCount ?? 0} item
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {folder.totalSize !== undefined
                            ? formatBytes(folder.totalSize)
                            : '—'}
                        </td>
                        <td className="py-2.5 px-3 hidden sm:table-cell font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateTime(folder.createdAt)}
                        </td>
                        <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleDeleteFolder(folder)}
                            aria-label={`Hapus folder ${folder.name}`}
                            title="Hapus folder"
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}

                    {/* File Rows */}
                    {displayedFiles.map((file) => (
                      <tr
                        key={file.id}
                        className="group hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-2.5 pl-4 pr-3">
                          <button
                            type="button"
                            onClick={() => setInspectFile(file)}
                            className="flex items-center gap-3 min-w-0 text-left cursor-pointer group/btn"
                          >
                            <FileTypeIcon kind={file.extension} />
                            <span className="font-medium text-slate-900 group-hover/btn:text-blue-600 truncate max-w-[240px] sm:max-w-[360px] lg:max-w-[440px]">
                              {file.name}
                            </span>
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-500">
                          {isSearchActive ? (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveBucket(file.bucketName);
                                setCurrentPath(file.folderPath);
                                setSearchQuery('');
                              }}
                              className="font-mono text-slate-600 hover:text-blue-600 hover:underline text-left cursor-pointer"
                            >
                              {file.bucketName} / {file.folderPath || 'root'}
                            </button>
                          ) : (
                            <span className="font-mono text-slate-600">
                              {getExtensionLabel(file.extension)}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {formatBytes(file.size)}
                        </td>
                        <td className="py-2.5 px-3 hidden sm:table-cell font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateTime(file.updatedAt)}
                        </td>
                        <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setInspectFile(file)}
                              aria-label={`Lihat detail ${file.name}`}
                              title="Pratinjau & Detail"
                              className="p-1.5 rounded-md text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <a
                              href={`/api/objects/${encodeURIComponent(file.id)}/download`}
                              aria-label={`Unduh ${file.name}`}
                              title="Unduh berkas"
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteFile(file)}
                              aria-label={`Hapus ${file.name}`}
                              title="Hapus berkas"
                              className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>

        {/* Mobile Bottom Thumb Navigation Bar */}
        <nav
          aria-label="Navigasi cepat mobile"
          className="sm:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center px-1"
        >
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="flex flex-col items-center justify-center min-h-[44px] text-slate-600 hover:text-blue-600 active:text-blue-700 cursor-pointer"
          >
            <HardDrive className="h-4.5 w-4.5" aria-hidden="true" />
            <span className="mt-0.5 text-[10px] font-medium">Bucket</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateFolderOpen(true)}
            disabled={!activeBucket}
            className="flex flex-col items-center justify-center min-h-[44px] text-slate-600 hover:text-blue-600 disabled:opacity-40 cursor-pointer"
          >
            <FolderPlus className="h-4.5 w-4.5" aria-hidden="true" />
            <span className="mt-0.5 text-[10px] font-medium">Folder+</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={!activeBucket || uploading}
            className="flex flex-col items-center justify-center min-h-[44px] text-blue-600 font-semibold disabled:opacity-40 cursor-pointer"
          >
            <Upload className="h-4.5 w-4.5" aria-hidden="true" />
            <span className="mt-0.5 text-[10px]">Unggah</span>
          </button>
          <button
            type="button"
            onClick={() => searchInputRef.current?.focus()}
            className="flex flex-col items-center justify-center min-h-[44px] text-slate-600 hover:text-blue-600 cursor-pointer"
          >
            <Search className="h-4.5 w-4.5" aria-hidden="true" />
            <span className="mt-0.5 text-[10px] font-medium">Cari</span>
          </button>
        </nav>
      </div>

      <OfflineIndicator />

      {/* Modals */}
      <CreateBucketModal
        isOpen={createBucketOpen}
        onClose={() => setCreateBucketOpen(false)}
        onSubmit={handleCreateBucket}
      />

      <CreateFolderModal
        isOpen={createFolderOpen}
        bucketName={activeBucket}
        currentPath={currentPath}
        onClose={() => setCreateFolderOpen(false)}
        onSubmit={handleCreateFolder}
      />

      <FileInspectModal
        file={inspectFile}
        onClose={() => setInspectFile(null)}
      />

      <ArchitectureInfoModal
        isOpen={archModalOpen}
        onClose={() => setArchModalOpen(false)}
      />

      {confirmState && (
        <ConfirmModal
          isOpen={true}
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          tone={confirmState.tone}
          onClose={() => setConfirmState(null)}
          onConfirm={confirmState.onConfirm}
        />
      )}
    </div>
  );
}
