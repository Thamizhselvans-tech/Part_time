import React from 'react';
import { Download } from 'lucide-react';

export const exportToCsv = (filename: string, rows: Array<Record<string, unknown>>) => {
  if (rows.length === 0) return;
  const keys = Object.keys(rows[0]).filter((k) => k !== 'passwordHash');
  const csv = [
    keys.join(','),
    ...rows.map((r) =>
      keys
        .map((k) => {
          const val = typeof r[k] === 'object' ? JSON.stringify(r[k] ?? '') : String(r[k] ?? '');
          return `"${val.replace(/"/g, '""')}"`;
        })
        .join(',')
    ),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

interface BulkBarProps {
  selectedCount: number;
  onClear: () => void;
  onExport: () => void;
  actions?: Array<{ label: string; onClick: () => void; variant?: 'primary' | 'danger' | 'neutral' }>;
}

export const BulkSelectionBar: React.FC<BulkBarProps> = ({
  selectedCount,
  onClear,
  onExport,
  actions = [],
}) => {
  if (selectedCount === 0) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/40 px-4 py-2.5 text-xs">
      <span className="font-bold text-[#142B5E] dark:text-blue-200">
        {selectedCount} record(s) selected
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {actions.map((a) => (
          <button
            key={a.label}
            onClick={a.onClick}
            className={`rounded-lg px-3 py-1.5 font-semibold text-white ${
              a.variant === 'danger'
                ? 'bg-[#DC2626]'
                : a.variant === 'neutral'
                ? 'bg-slate-600'
                : 'bg-[#2563EB]'
            }`}
          >
            {a.label}
          </button>
        ))}
        <button
          onClick={onExport}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-semibold"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
        <button
          onClick={onClear}
          className="rounded-lg px-2.5 py-1.5 font-semibold text-slate-600 dark:text-slate-300 hover:underline"
        >
          Clear
        </button>
      </div>
    </div>
  );
};
