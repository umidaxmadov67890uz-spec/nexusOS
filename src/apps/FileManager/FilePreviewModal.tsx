import { useEffect, useMemo, useState } from 'react';
import { Download, Maximize2, ShieldAlert, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { VfsNode } from '@/core/types/vfs.types';
import { getPreviewKind, vfsService } from '@/core/storage/vfsService';
import { formatBytes, formatDateTime, triggerBlobDownload } from '@/core/utils/formatters';
import { normalizeNexusError } from '@/core/errors/nexusError';
import { FileNodeIcon } from './FileNodeIcon';

interface FilePreviewModalProps {
  node: VfsNode;
  onClose: () => void;
}

function parseCsvRows(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .slice(0, 200)
    .map((line) => {
      const cells: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i += 1;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === ',' && !inQuotes) {
          cells.push(current.trim());
          current = '';
        } else {
          current += ch;
        }
      }
      cells.push(current.trim());
      return cells;
    });
}

export function FilePreviewModal({ node, onClose }: FilePreviewModalProps) {
  const previewKind = getPreviewKind(node);
  const ext = node.extension.toLowerCase();
  const isHtmlFile = ext === 'html' || ext === 'htm' || node.mimeType.toLowerCase() === 'text/html';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string>('');
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [fitScreen, setFitScreen] = useState<boolean>(true);
  const [rawTextMode, setRawTextMode] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setError(null);
    setZoom(1);
    setFitScreen(true);
    setRawTextMode(false);

    const load = async (): Promise<void> => {
      try {
        if (
          previewKind === 'image' ||
          previewKind === 'svg' ||
          previewKind === 'audio' ||
          previewKind === 'video'
        ) {
          const blob = await vfsService.readFileBlob(node.id);
          if (!active) return;
          createdUrl = URL.createObjectURL(blob);
          setObjectUrl(createdUrl);
        } else if (previewKind === 'text' || previewKind === 'markdown') {
          const txt = await vfsService.readFileText(node.id);
          if (!active) return;
          setTextContent(txt);
        }
      } catch (err) {
        if (!active) return;
        setError(normalizeNexusError(err, 'Faylni oldindan ko‘rib bo‘lmadi.').userMessage);
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [node.id, previewKind]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleDownload = async (): Promise<void> => {
    try {
      const exported = await vfsService.exportFile(node.id);
      triggerBlobDownload(exported.blob, exported.filename);
    } catch (err) {
      setError(normalizeNexusError(err).userMessage);
    }
  };

  const formattedJson = useMemo(() => {
    if (ext !== 'json' || !textContent) return null;
    try {
      return JSON.stringify(JSON.parse(textContent), null, 2);
    } catch {
      return null;
    }
  }, [ext, textContent]);

  const csvRows = useMemo(() => {
    if (ext !== 'csv' || !textContent) return null;
    const rows = parseCsvRows(textContent);
    return rows.length > 0 ? rows : null;
  }, [ext, textContent]);

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-3 sm:p-5 backdrop-blur-[2px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${node.name} preview`}
        data-testid="fm-preview-modal"
        className="flex h-full max-h-[520px] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--nx-bg-elevated)',
          borderColor: 'var(--nx-border-subtle)',
          color: 'var(--nx-text-primary)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 border-b px-4 py-2.5"
          style={{
            borderColor: 'var(--nx-border-subtle)',
            backgroundColor: 'var(--nx-bg-window-header)',
          }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <FileNodeIcon node={node} size="sm" />
            <div className="min-w-0">
              <h3 className="truncate text-xs font-semibold">{node.name}</h3>
              <p className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
                {node.mimeType} · {formatBytes(node.size)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(previewKind === 'image' || previewKind === 'svg') && (
              <>
                <button
                  type="button"
                  aria-label="Kichiklashtirish"
                  onClick={() => {
                    setFitScreen(false);
                    setZoom((z) => Math.max(0.25, Number((z - 0.25).toFixed(2))));
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <ZoomOut size={14} />
                </button>
                <span className="nx-tabular min-w-[40px] text-center text-[11px]">
                  {fitScreen ? 'Fit' : `${Math.round(zoom * 100)}%`}
                </span>
                <button
                  type="button"
                  aria-label="Kattalashtirish"
                  onClick={() => {
                    setFitScreen(false);
                    setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))));
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <ZoomIn size={14} />
                </button>
                <button
                  type="button"
                  aria-label="Ekranga moslashtirish"
                  title="Ekranga moslashtirish"
                  onClick={() => {
                    setFitScreen(true);
                    setZoom(1);
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <Maximize2 size={13} />
                </button>
              </>
            )}

            {(formattedJson || csvRows) && (
              <button
                type="button"
                onClick={() => setRawTextMode((v) => !v)}
                className="rounded-lg border px-2 py-1 text-[11px] font-medium cursor-pointer"
                style={{
                  borderColor: 'var(--nx-border-subtle)',
                  backgroundColor: 'var(--nx-bg-window)',
                }}
              >
                {rawTextMode ? 'Formatlangan' : 'Xom matn'}
              </button>
            )}

            <button
              type="button"
              data-testid="fm-preview-download-btn"
              onClick={() => void handleDownload()}
              className="inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--nx-accent)',
                color: 'var(--nx-accent-contrast)',
              }}
            >
              <Download size={13} />
              <span className="hidden sm:inline">Yuklab olish</span>
            </button>

            <button
              type="button"
              aria-label="Ko‘rish oynasini yopish"
              data-testid="fm-preview-close-btn"
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
              style={{ color: 'var(--nx-text-secondary)' }}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="relative flex-1 overflow-auto p-4">
          {loading ? (
            <div className="flex h-full items-center justify-center text-xs" style={{ color: 'var(--nx-text-muted)' }}>
              Yuklanmoqda...
            </div>
          ) : error ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-xs" style={{ color: 'var(--nx-danger)' }}>
              <p>{error}</p>
            </div>
          ) : (previewKind === 'image' || previewKind === 'svg') && objectUrl ? (
            <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-2">
              {previewKind === 'svg' && (
                <div
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px]"
                  style={{ backgroundColor: 'var(--nx-bg-subtle)', color: 'var(--nx-text-secondary)' }}
                >
                  <ShieldAlert size={12} />
                  <span>SVG xavfsiz izolyatsiyalangan rasm rejimida ko‘rsatilmoqda</span>
                </div>
              )}
              <div className="flex flex-1 w-full items-center justify-center overflow-auto rounded-xl p-2" style={{ backgroundColor: 'var(--nx-bg-subtle)' }}>
                {/* Rendered strictly as <img> so SVG scripts never execute in DOM */}
                <img
                  src={objectUrl}
                  alt={node.name}
                  data-testid="fm-preview-image"
                  className={fitScreen ? 'max-h-full max-w-full object-contain' : 'max-w-none'}
                  style={fitScreen ? undefined : { transform: `scale(${zoom})`, transformOrigin: 'center' }}
                />
              </div>
            </div>
          ) : previewKind === 'audio' && objectUrl ? (
            <div className="flex h-full flex-col items-center justify-center gap-4">
              <FileNodeIcon node={node} size="lg" />
              <audio controls src={objectUrl} className="w-full max-w-md" />
            </div>
          ) : previewKind === 'video' && objectUrl ? (
            <div className="flex h-full items-center justify-center">
              <video controls src={objectUrl} className="max-h-full max-w-full rounded-xl" />
            </div>
          ) : previewKind === 'text' || previewKind === 'markdown' ? (
            <div className="space-y-2.5">
              {isHtmlFile && (
                <div
                  data-testid="fm-preview-xss-safe-banner"
                  className="flex items-center gap-2 rounded-lg border px-3 py-2 text-xs"
                  style={{
                    borderColor: 'var(--nx-border-subtle)',
                    backgroundColor: 'var(--nx-bg-subtle)',
                    color: 'var(--nx-text-secondary)',
                  }}
                >
                  <ShieldAlert size={14} style={{ color: 'var(--nx-warning)' }} />
                  <span>HTML fayl xavfsiz matn ko‘rinishida ochilgan — skriptlar bajarilmaydi.</span>
                </div>
              )}

              {!rawTextMode && csvRows ? (
                <div className="overflow-auto rounded-xl border" style={{ borderColor: 'var(--nx-border-subtle)' }}>
                  <table className="w-full border-collapse text-left text-xs">
                    <tbody>
                      {csvRows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className="border-b last:border-b-0"
                          style={{
                            borderColor: 'var(--nx-border-subtle)',
                            backgroundColor: rIdx === 0 ? 'var(--nx-bg-subtle)' : 'transparent',
                          }}
                        >
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`border-r last:border-r-0 px-2.5 py-1.5 ${rIdx === 0 ? 'font-semibold' : ''}`}
                              style={{ borderColor: 'var(--nx-border-subtle)' }}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <pre
                  data-testid="fm-preview-text"
                  className="whitespace-pre-wrap break-words rounded-xl border p-3.5 text-xs leading-relaxed font-mono"
                  style={{
                    borderColor: 'var(--nx-border-subtle)',
                    backgroundColor: 'var(--nx-bg-subtle)',
                    color: 'var(--nx-text-primary)',
                  }}
                >
                  {!rawTextMode && formattedJson ? formattedJson : textContent || '(Bo‘sh fayl)'}
                </pre>
              )}
            </div>
          ) : (
            <div
              data-testid="fm-preview-binary"
              className="flex h-full flex-col items-center justify-center gap-3 text-center p-6"
            >
              <FileNodeIcon node={node} size="lg" />
              <div className="space-y-1">
                <h4 className="text-sm font-semibold">{node.name}</h4>
                <p className="text-xs" style={{ color: 'var(--nx-text-secondary)' }}>
                  Ushbu fayl formatini to‘g‘ridan-to‘g‘ri ko‘rib bo‘lmaydi.
                </p>
                <p className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
                  Turi: {node.mimeType} · Hajmi: {formatBytes(node.size)} · Yangilangan: {formatDateTime(node.updatedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleDownload()}
                className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: 'var(--nx-accent)',
                  color: 'var(--nx-accent-contrast)',
                }}
              >
                <Download size={14} />
                Faylni yuklab olish
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
