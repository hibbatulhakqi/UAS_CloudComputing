import {
  File,
  FileSpreadsheet,
  FileText,
  Folder,
  Image as ImageIcon,
} from 'lucide-react';

interface FileTypeIconProps {
  kind: 'folder' | string;
  className?: string;
}

export function FileTypeIcon({ kind, className = '' }: FileTypeIconProps) {
  const normalized = kind.toLowerCase();

  if (normalized === 'folder') {
    return (
      <span
        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-600 border border-blue-100 ${className}`}
      >
        <Folder className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  }

  if (normalized === 'pdf') {
    return (
      <span
        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-red-50 text-red-600 border border-red-100 ${className}`}
      >
        <FileText className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  }

  if (normalized === 'docx' || normalized === 'doc') {
    return (
      <span
        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-sky-50 text-sky-600 border border-sky-100 ${className}`}
      >
        <FileText className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  }

  if (normalized === 'xlsx' || normalized === 'xls' || normalized === 'csv') {
    return (
      <span
        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-emerald-600 border border-emerald-100 ${className}`}
      >
        <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  }

  if (normalized === 'jpg' || normalized === 'jpeg' || normalized === 'png') {
    return (
      <span
        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-amber-50 text-amber-600 border border-amber-100 ${className}`}
      >
        <ImageIcon className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600 border border-slate-200 ${className}`}
    >
      <File className="h-4 w-4" aria-hidden="true" />
    </span>
  );
}
