import { Database, FilePlus2, HardDrive, Plus, RotateCcw, X } from 'lucide-react';
import type { BucketSummary, StorageSummary } from '../types';
import { formatBytes } from '../utils/format';

interface BucketSidebarProps {
  summary: StorageSummary | null;
  activeBucket: string;
  onSelectBucket: (bucketName: string) => void;
  onOpenCreateBucket: () => void;
  onPopulateDummy: () => Promise<void>;
  onOpenResetSeed: () => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

export function BucketSidebar({
  summary,
  activeBucket,
  onSelectBucket,
  onOpenCreateBucket,
  onPopulateDummy,
  onOpenResetSeed,
  isOpenMobile,
  onCloseMobile,
}: BucketSidebarProps) {
  const buckets: BucketSummary[] = summary?.buckets ?? [];
  const totalUsed = summary?.totalUsedBytes ?? 0;
  const quotaBytes = summary?.quotaBytes ?? 524_288_000;
  const usagePercent = Math.min(
    100,
    Math.max(totalUsed > 0 ? 1.5 : 0, (totalUsed / quotaBytes) * 100)
  );

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-50 border-r border-slate-200 select-none">
      {/* Brand header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
            <HardDrive className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
            EduCloud Storage
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup panel bucket"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Bucket list header + Buat bucket CTA */}
      <div className="flex items-center justify-between px-4 pt-4 pb-2.5">
        <span className="text-xs font-semibold text-slate-500 tracking-wide">
          Daftar Bucket ({buckets.length})
        </span>
        <button
          type="button"
          onClick={onOpenCreateBucket}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Buat bucket
        </button>
      </div>

      {/* Bucket list */}
      <nav
        aria-label="Daftar bucket penyimpanan"
        className="flex-1 overflow-y-auto px-3 py-1 space-y-1"
      >
        {buckets.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-slate-500">
            Belum ada bucket. Klik &ldquo;Buat bucket&rdquo; untuk memulai.
          </div>
        ) : (
          buckets.map((bucket) => {
            const isActive = bucket.name === activeBucket;
            return (
              <button
                key={bucket.name}
                type="button"
                onClick={() => {
                  onSelectBucket(bucket.name);
                  onCloseMobile();
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer border ${
                  isActive
                    ? 'bg-white border-blue-200 shadow-xs text-slate-900'
                    : 'bg-transparent border-transparent hover:bg-slate-100/90 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Database
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isActive ? 'text-blue-600' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="font-mono text-[13px] font-semibold truncate">
                    {bucket.name}
                  </span>
                </div>
                <p className="mt-1 pl-5.5 text-xs text-slate-500 truncate">
                  {bucket.description}
                </p>
                <div className="mt-1.5 pl-5.5 flex items-center gap-1.5 text-[11px] text-slate-500 font-mono tabular-nums">
                  <span>{bucket.fileCount} file</span>
                  <span aria-hidden="true">·</span>
                  <span>{bucket.folderCount} folder</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-700 font-medium">
                    {formatBytes(bucket.totalSize)}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </nav>

      {/* Total terpakai capacity summary */}
      <div className="p-4 border-t border-slate-200 bg-white space-y-3">
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">
              Total terpakai
            </span>
            <span className="text-xs font-mono font-semibold text-slate-900 tabular-nums">
              {formatBytes(totalUsed)}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-200"
              style={{ width: `${usagePercent}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
            <span>
              {summary?.totalFiles ?? 0} objek · {summary?.totalFolders ?? 0} folder
            </span>
            <span>Kuota {formatBytes(quotaBytes)}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void onPopulateDummy()}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-blue-200 bg-blue-50/70 text-xs font-medium text-blue-700 hover:bg-blue-100/70 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FilePlus2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Isi dummy
          </button>

          <button
            type="button"
            onClick={onOpenResetSeed}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 bg-slate-50 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Reset awal
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-[280px] shrink-0 h-full">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[290px] max-w-[85vw] h-full bg-slate-50 shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
