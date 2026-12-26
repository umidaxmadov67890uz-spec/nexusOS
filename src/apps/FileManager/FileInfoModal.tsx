import { X } from 'lucide-react';
import type { VfsNode } from '@/core/types/vfs.types';
import { formatBytes, formatDateTime } from '@/core/utils/formatters';
import { FileNodeIcon } from './FileNodeIcon';

interface FileInfoModalProps {
  node: VfsNode;
  pathLabel: string;
  onClose: () => void;
}

export function FileInfoModal({ node, pathLabel, onClose }: FileInfoModalProps) {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'Turi', value: node.kind === 'folder' ? 'Papka' : node.extension ? `${node.extension.toUpperCase()} fayl` : 'Fayl' },
    { label: 'MIME turi', value: node.mimeType || '—' },
    { label: 'Hajmi', value: node.kind === 'folder' ? '—' : `${formatBytes(node.size)} (${node.size.toLocaleString()} bayt)` },
    { label: 'Joylashuv', value: pathLabel || '/' },
    { label: 'Yaratilgan', value: formatDateTime(node.createdAt) },
    { label: 'Yangilangan', value: formatDateTime(node.updatedAt) },
  ];

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${node.name} haqida ma'lumot`}
        data-testid="fm-info-modal"
        className="w-full max-w-sm rounded-2xl border p-4 shadow-xl"
        style={{
          backgroundColor: 'var(--nx-bg-elevated)',
          borderColor: 'var(--nx-border-subtle)',
          color: 'var(--nx-text-primary)',
        }}
      >
        <div className="flex items-start justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--nx-border-subtle)' }}>
          <div className="flex min-w-0 items-center gap-3">
            <FileNodeIcon node={node} size="md" />
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold">{node.name}</h3>
              <p className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
                Get Info
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Yopish"
            onClick={onClose}
            className="rounded-lg p-1 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
            style={{ color: 'var(--nx-text-secondary)' }}
          >
            <X size={15} />
          </button>
        </div>

        <dl className="mt-3 space-y-2 text-xs">
          {rows.map((row) => (
            <div key={row.label} className="flex items-start justify-between gap-3">
              <dt className="shrink-0" style={{ color: 'var(--nx-text-muted)' }}>
                {row.label}
              </dt>
              <dd className="min-w-0 break-all text-right font-medium">{row.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--nx-bg-subtle)', color: 'var(--nx-text-primary)' }}
          >
            Yopish
          </button>
        </div>
      </div>
    </div>
  );
}
