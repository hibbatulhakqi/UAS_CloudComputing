import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileWarning,
  Server,
  X,
} from 'lucide-react';
import type { FileInspectResponse, FileItem } from '../types';
import { formatBytes, formatDateTime } from '../utils/format';

interface CreateBucketModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (name: string, description: string) => Promise<void>;
}

export function CreateBucketModal({
  isOpen,
  onClose,
  onSubmit,
}: CreateBucketModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName('');
      setDescription('');
      setError('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSubmit(name, description);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat bucket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-bucket-title"
    >
      <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-lg">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2
            id="create-bucket-title"
            className="text-base font-semibold text-slate-900"
          >
            Buat Bucket Baru
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="bucket-name-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Nama Bucket
            </label>
            <input
              id="bucket-name-input"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value.toLowerCase())}
              placeholder="contoh: bucket-penelitian"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            <p className="mt-1.5 text-[11px] text-slate-500">
              Gunakan 3–63 karakter: huruf kecil (a-z), angka (0-9), dan tanda
              hubung (-).
            </p>
          </div>

          <div>
            <label
              htmlFor="bucket-desc-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Deskripsi Fungsi Bucket
            </label>
            <input
              id="bucket-desc-input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="contoh: Penyimpanan dokumen penelitian & skripsi"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Membuat...' : 'Simpan Bucket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CreateFolderModalProps {
  isOpen: boolean;
  bucketName: string;
  currentPath: string;
  onClose: () => void;
  onSubmit: (folderName: string) => Promise<void>;
}

export function CreateFolderModal({
  isOpen,
  bucketName,
  currentPath,
  onClose,
  onSubmit,
}: CreateFolderModalProps) {
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName('');
      setError('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSubmit(name);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat folder.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-folder-title"
    >
      <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-lg">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2
            id="create-folder-title"
            className="text-base font-semibold text-slate-900"
          >
            Folder Baru
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 font-mono truncate">
            Lokasi: {bucketName}
            {currentPath ? `/${currentPath}` : '/'}
          </div>

          <div>
            <label
              htmlFor="folder-name-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Nama Folder
            </label>
            <input
              id="folder-name-input"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="contoh: Semester_Genap_2026"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Membuat...' : 'Buat Folder'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel,
  tone = 'danger',
  onClose,
  onConfirm,
}: ConfirmModalProps) {
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    setLoading(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-lg p-5 space-y-4">
        <div className="flex items-start gap-3">
          <span
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              tone === 'danger'
                ? 'bg-red-50 text-red-600'
                : 'bg-blue-50 text-blue-600'
            }`}
          >
            <AlertTriangle className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2
              id="confirm-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              {title}
            </h2>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">
              {message}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={loading}
            className={`px-4 py-2 rounded-lg text-white text-xs font-medium cursor-pointer disabled:opacity-50 ${
              tone === 'danger'
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {loading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface FileInspectModalProps {
  file: FileItem | null;
  onClose: () => void;
}

export function FileInspectModal({ file, onClose }: FileInspectModalProps) {
  const [inspectData, setInspectData] = useState<FileInspectResponse | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!file) {
      setInspectData(null);
      setImgError(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setImgError(false);

    fetch(`/api/objects/${encodeURIComponent(file.id)}/inspect`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Gagal memuat detail'))))
      .then((data: FileInspectResponse) => {
        if (!cancelled) setInspectData(data);
      })
      .catch(() => {
        if (!cancelled) setInspectData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [file]);

  if (!file) return null;

  const publicDownloadUrl = `${window.location.origin}/api/objects/${file.id}/download`;
  const previewUrl = `/api/objects/${file.id}/preview`;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicDownloadUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspect-file-title"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
          <div className="min-w-0">
            <h2
              id="inspect-file-title"
              className="text-base font-semibold text-slate-900 truncate"
            >
              {file.name}
            </h2>
            <p className="mt-0.5 text-xs font-mono text-slate-500 truncate">
              {file.objectKey}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`/api/objects/${file.id}/download`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Unduh berkas
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau"
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {/* Preview Pane */}
          <div className="lg:col-span-3 p-5 bg-slate-50 flex flex-col min-h-[300px]">
            <div className="text-xs font-semibold text-slate-600 mb-3">
              Pratinjau Dokumen
            </div>

            {loading ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
                Memuat pratinjau berkas...
              </div>
            ) : inspectData?.preview.previewType === 'image' ? (
              <div className="flex-1 flex items-center justify-center rounded-lg border border-slate-200 bg-white p-3 overflow-hidden">
                {!imgError ? (
                  <img
                    src={previewUrl}
                    alt={file.name}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="max-h-[420px] w-auto object-contain rounded"
                  />
                ) : (
                  <div className="text-center p-6 text-xs text-slate-500 space-y-2">
                    <FileWarning className="h-8 w-8 mx-auto text-slate-400" />
                    <p>Gambar tidak dapat ditampilkan. Silakan unduh berkas.</p>
                  </div>
                )}
              </div>
            ) : inspectData?.preview.previewType === 'pdf' ? (
              <div className="flex-1 flex flex-col rounded-lg border border-slate-200 bg-white overflow-hidden">
                <iframe
                  title={`Pratinjau ${file.name}`}
                  src={previewUrl}
                  className="w-full h-[420px] border-0"
                />
                <div className="px-3 py-2 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-[11px] text-slate-500">
                  <span>PDF Viewer Embedded</span>
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"
                  >
                    Buka di tab baru
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ) : inspectData?.preview.previewType === 'docx' ? (
              <div className="flex-1 rounded-lg border border-slate-200 bg-white p-5 space-y-3 overflow-y-auto max-h-[420px]">
                {inspectData.preview.paragraphs &&
                inspectData.preview.paragraphs.length > 0 ? (
                  inspectData.preview.paragraphs.map((para, idx) => (
                    <p
                      key={idx}
                      className={`text-sm leading-relaxed ${
                        idx === 0
                          ? 'font-semibold text-slate-900 text-base'
                          : idx === 1
                            ? 'text-slate-500 italic'
                            : 'text-slate-700'
                      }`}
                    >
                      {para}
                    </p>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">
                    Dokumen DOCX valid. Unduh untuk melihat tata letak lengkap.
                  </p>
                )}
              </div>
            ) : inspectData?.preview.previewType === 'xlsx' ? (
              <div className="flex-1 rounded-lg border border-slate-200 bg-white overflow-auto max-h-[420px]">
                <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-700">
                  Lembar Kerja: {inspectData.preview.sheetName || 'Sheet1'}
                </div>
                {inspectData.preview.tableRows &&
                inspectData.preview.tableRows.length > 0 ? (
                  <table className="w-full text-left border-collapse text-xs">
                    <tbody>
                      {inspectData.preview.tableRows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className={
                            rIdx === 0
                              ? 'bg-slate-50 font-semibold text-slate-800 border-b border-slate-200'
                              : 'border-b border-slate-100 text-slate-700'
                          }
                        >
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className="px-3 py-2 whitespace-nowrap font-mono tabular-nums"
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="p-4 text-xs text-slate-500">
                    Spreadsheet XLSX valid. Unduh untuk membuka di Excel.
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white p-6 text-center">
                <p className="text-xs text-slate-600">
                  Pratinjau langsung tidak tersedia untuk format .{file.extension}.
                </p>
                <a
                  href={`/api/objects/${file.id}/download`}
                  className="mt-3 text-xs font-medium text-blue-600 hover:underline"
                >
                  Unduh berkas untuk membuka secara lokal
                </a>
              </div>
            )}
          </div>

          {/* Metadata Pane */}
          <div className="lg:col-span-2 p-5 space-y-4 bg-white">
            <div className="text-xs font-semibold text-slate-600">
              Metadata Object Storage
            </div>

            <dl className="space-y-3 text-xs">
              <div>
                <dt className="text-slate-500">Bucket</dt>
                <dd className="mt-0.5 font-mono font-medium text-slate-900">
                  {file.bucketName}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Folder Path</dt>
                <dd className="mt-0.5 font-mono text-slate-800">
                  {file.folderPath || '/ (Root Bucket)'}
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-slate-500">Ukuran</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                    {formatBytes(file.size)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Format</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900 uppercase">
                    {file.extension}
                  </dd>
                </div>
              </div>
              <div>
                <dt className="text-slate-500">MIME Type</dt>
                <dd className="mt-0.5 font-mono text-[11px] text-slate-700 break-all">
                  {file.mimeType}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Waktu Unggah</dt>
                <dd className="mt-0.5 font-mono text-slate-800 tabular-nums">
                  {formatDateTime(file.uploadedAt)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">ETag</dt>
                <dd className="mt-0.5 font-mono text-[11px] text-slate-700">
                  {file.etag}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">SHA-256 Checksum</dt>
                <dd className="mt-0.5 font-mono text-[11px] text-slate-700 break-all">
                  {file.checksumSha256}
                </dd>
              </div>
            </dl>

            <div className="pt-3 border-t border-slate-200">
              <div className="text-xs font-medium text-slate-700 mb-1.5">
                Endpoint Publik Unduhan
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={publicDownloadUrl}
                  aria-label="Endpoint publik unduhan"
                  className="flex-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-600"
                />
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Salin
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Salin
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ArchitectureInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ArchitectureInfoModal({
  isOpen,
  onClose,
}: ArchitectureInfoModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="arch-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <h2
              id="arch-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              Ringkasan Infrastruktur & Endpoint Cloud Storage
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup informasi sistem"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700 leading-relaxed">
          <p>
            Aplikasi ini mensimulasikan layanan <strong>Object / Bucket Storage</strong>{' '}
            untuk lingkungan akademik menggunakan backend Express REST API dan
            penyimpanan objek terisolasi per bucket pada direktori server{' '}
            <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-slate-900">
              STORAGE_ROOT
            </code>
            .
          </p>

          <div className="rounded-lg border border-slate-200 overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-3 py-2 font-semibold">Operasi</th>
                  <th className="px-3 py-2 font-semibold">Endpoint REST API</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                <tr>
                  <td className="px-3 py-2 font-sans text-slate-700">
                    Daftar Bucket & Total Terpakai
                  </td>
                  <td className="px-3 py-2 text-slate-900">GET /api/storage/summary</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-sans text-slate-700">
                    Buat / Hapus Bucket
                  </td>
                  <td className="px-3 py-2 text-slate-900">
                    POST /api/buckets · DELETE /api/buckets/:name
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-sans text-slate-700">
                    Isi Folder & Buat Sub-folder
                  </td>
                  <td className="px-3 py-2 text-slate-900">
                    GET /api/buckets/:name/items · POST /folders
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-sans text-slate-700">
                    Unggah File (PDF/DOCX/XLSX/JPG)
                  </td>
                  <td className="px-3 py-2 text-slate-900">
                    POST /api/buckets/:name/upload
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-sans text-slate-700">
                    Pencarian Lintas Bucket / Folder
                  </td>
                  <td className="px-3 py-2 text-slate-900">
                    GET /api/search?q=...&amp;bucket=...
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-sans text-slate-700">
                    Pratinjau & Unduh Objek
                  </td>
                  <td className="px-3 py-2 text-slate-900">
                    GET /api/objects/:id/preview · /download
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="font-semibold text-slate-900">
              Dokumen Pengumpulan UAS Tersedia di Root Proyek
            </div>
            <p className="text-slate-600">
              Gunakan berkas{' '}
              <code className="font-mono text-slate-900">DEPLOY_GUIDE.md</code>{' '}
              dan{' '}
              <code className="font-mono text-slate-900">LAPORAN_PRAKTIKUM.md</code>{' '}
              (beserta <code className="font-mono text-slate-900">Dockerfile</code>,{' '}
              <code className="font-mono text-slate-900">render.yaml</code>, dan{' '}
              <code className="font-mono text-slate-900">railway.json</code>) untuk
              proses deployment ke cloud server publik serta konversi laporan PDF.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
