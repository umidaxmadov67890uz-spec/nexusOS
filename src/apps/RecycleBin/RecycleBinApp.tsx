import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { liveQuery } from 'dexie';
import { LayoutGrid, List, RotateCcw, Search, Trash2, X } from 'lucide-react';
import type { VfsNode } from '@/core/types/vfs.types';
import { nexusDb } from '@/core/storage/db';
import { seedDatabase } from '@/core/storage/seed';
import { vfsService } from '@/core/storage/vfsService';
import { normalizeNexusError } from '@/core/errors/nexusError';
import { formatBytes, formatDateTime } from '@/core/utils/formatters';
import { useViewportMode } from '@/core/kernel/responsiveHook';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { useNotificationStore } from '@/stores/useNotificationStore';
import { useLongPress } from '@/shell/shared/useLongPress';
import { FileNodeIcon } from '@/apps/FileManager/FileNodeIcon';

interface TrashRowMeta {
  node: VfsNode;
  originalLocation: string;
  descendantCount: number;
  totalBytes: number;
}

export function RecycleBinApp() {
  const viewportMode = useViewportMode();
  const isMobile = viewportMode === 'mobile';

  const [rows, setRows] = useState<TrashRowMeta[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [anchorIndex, setAnchorIndex] = useState<number | null>(null);

  const openConfirmDialog = useDesktopStore((s) => s.openConfirmDialog);
  const openContextMenu = useDesktopStore((s) => s.openContextMenu);
  const pushNotification = useNotificationStore((s) => s.pushNotification);

  useEffect(() => {
    let cancelled = false;
    let sub: { unsubscribe: () => void } | null = null;

    void seedDatabase()
      .then(() => {
        if (cancelled) return;
        sub = liveQuery(async () => {
          const [trashRoots, allNodes] = await Promise.all([
            vfsService.listTrash(),
            nexusDb.vfsNodes.toArray(),
          ]);

          const nodeById = new Map(allNodes.map((n) => [n.id, n]));
          const byTrashRoot = new Map<string, VfsNode[]>();
          for (const n of allNodes) {
            if (n.isTrashed && n.trashRootId) {
              const arr = byTrashRoot.get(n.trashRootId) ?? [];
              arr.push(n);
              byTrashRoot.set(n.trashRootId, arr);
            }
          }

          const resolveLocation = (parentId: string | null): string => {
            if (!parentId) return '/';
            const parts: string[] = [];
            let cursor: string | null = parentId;
            const visited = new Set<string>();
            while (cursor && !visited.has(cursor)) {
              visited.add(cursor);
              const parent = nodeById.get(cursor);
              if (!parent) break;
              parts.unshift(parent.name);
              cursor = parent.parentId;
            }
            return parts.length > 0 ? `/${parts.join('/')}` : 'Asl papka o‘chirilgan';
          };

          return trashRoots.map((root): TrashRowMeta => {
            const batch = byTrashRoot.get(root.id) ?? [root];
            const totalBytes = batch.reduce((sum, n) => sum + (n.kind === 'file' ? n.size : 0), 0);
            return {
              node: root,
              originalLocation: resolveLocation(root.originalParentId),
              descendantCount: Math.max(0, batch.length - 1),
              totalBytes,
            };
          });
        }).subscribe({
          next: (items) => {
            setRows(items);
            setSelectedIds((prev) => prev.filter((id) => items.some((r) => r.node.id === id)));
          },
          error: (err) => {
            const norm = normalizeNexusError(err);
            pushNotification({ title: 'Recycle Bin xatoligi', body: norm.userMessage, level: 'error' });
          },
        });
      })
      .catch((err) => {
        if (cancelled) return;
        const norm = normalizeNexusError(err);
        pushNotification({ title: 'Bazani ochib bo‘lmadi', body: norm.userMessage, level: 'error' });
      });

    return () => {
      cancelled = true;
      sub?.unsubscribe();
    };
  }, [pushNotification]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.node.name.toLowerCase().includes(q) ||
        r.originalLocation.toLowerCase().includes(q)
    );
  }, [rows, searchQuery]);

  const totalTrashBytes = useMemo(
    () => rows.reduce((sum, r) => sum + r.totalBytes, 0),
    [rows]
  );

  const handleRestore = async (ids: string[]): Promise<void> => {
    if (ids.length === 0) return;
    try {
      const restored = await vfsService.restoreFromTrash(ids);
      setSelectedIds([]);
      pushNotification({
        title: 'Tiklandi',
        body: `${restored.length} ta element asl joyiga tiklandi.`,
        level: 'success',
      });
    } catch (err) {
      const norm = normalizeNexusError(err);
      pushNotification({ title: 'Tiklash xatoligi', body: norm.userMessage, level: 'error' });
    }
  };

  const handlePermanentDelete = (ids: string[]): void => {
    if (ids.length === 0) return;
    openConfirmDialog({
      title: 'Butunlay o‘chirish',
      message: `${ids.length} ta tanlangan element va ularning ichidagi barcha ma’lumotlar butunlay o‘chiriladi. Bu amalni qaytarib bo‘lmaydi.`,
      confirmLabel: 'Butunlay o‘chirish',
      destructive: true,
      onConfirm: async () => {
        try {
          const count = await vfsService.permanentlyDelete(ids);
          setSelectedIds([]);
          pushNotification({
            title: 'Butunlay o‘chirildi',
            body: `${count} ta element xotiradan o‘chirildi.`,
            level: 'info',
          });
        } catch (err) {
          const norm = normalizeNexusError(err);
          pushNotification({ title: 'O‘chirish xatoligi', body: norm.userMessage, level: 'error' });
        }
      },
    });
  };

  const handleEmptyTrash = (): void => {
    if (rows.length === 0) return;
    openConfirmDialog({
      title: 'Recycle Bin’ni bo‘shatish',
      message: `Savatdagi barcha (${rows.length} ta) element butunlay o‘chiriladi. Davom etasizmi?`,
      confirmLabel: 'Savatni bo‘shatish',
      destructive: true,
      onConfirm: async () => {
        try {
          const count = await vfsService.emptyTrash();
          setSelectedIds([]);
          pushNotification({
            title: 'Recycle Bin tozalandi',
            body: `${count} ta yozuv butunlay o‘chirildi.`,
            level: 'success',
          });
        } catch (err) {
          const norm = normalizeNexusError(err);
          pushNotification({ title: 'Tozalash xatoligi', body: norm.userMessage, level: 'error' });
        }
      },
    });
  };

  const handleItemClick = (id: string, index: number, e: MouseEvent): void => {
    if (e.shiftKey && anchorIndex !== null) {
      const start = Math.min(anchorIndex, index);
      const end = Math.max(anchorIndex, index);
      setSelectedIds(filteredRows.slice(start, end + 1).map((r) => r.node.id));
      return;
    }
    if (e.ctrlKey || e.metaKey) {
      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
      setAnchorIndex(index);
      return;
    }
    setSelectedIds([id]);
    setAnchorIndex(index);
  };

  const openItemMenu = (row: TrashRowMeta, x: number, y: number): void => {
    const activeSelection = selectedIds.includes(row.node.id) ? selectedIds : [row.node.id];
    if (!selectedIds.includes(row.node.id)) {
      setSelectedIds([row.node.id]);
    }
    openContextMenu({
      x,
      y,
      ariaLabel: `${row.node.name} Recycle Bin menyusi`,
      items: [
        {
          id: 'trash-restore',
          label: activeSelection.length > 1 ? `Tiklash (${activeSelection.length})` : 'Tiklash (Restore)',
          onSelect: () => void handleRestore(activeSelection),
        },
        {
          id: 'trash-delete-perm',
          label: 'Butunlay o‘chirish',
          destructive: true,
          dividerBefore: true,
          onSelect: () => handlePermanentDelete(activeSelection),
        },
      ],
    });
  };

  return (
    <div
      data-testid="recycle-bin-app"
      className="flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
    >
      {/* Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5"
        style={{
          borderColor: 'var(--nx-border-subtle)',
          backgroundColor: 'var(--nx-bg-window-header)',
        }}
      >
        <div className="flex min-w-[160px] flex-1 items-center gap-2">
          <div
            className="flex h-7 flex-1 max-w-xs items-center gap-1.5 rounded-lg border px-2"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              backgroundColor: 'var(--nx-bg-elevated)',
            }}
          >
            <Search size={13} style={{ color: 'var(--nx-text-muted)' }} aria-hidden="true" />
            <input
              type="text"
              data-testid="trash-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Savatdan qidirish..."
              aria-label="Savatdan qidirish"
              className="w-full bg-transparent text-xs outline-none"
              style={{ color: 'var(--nx-text-primary)' }}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Qidiruvni tozalash"
                onClick={() => setSearchQuery('')}
                className="cursor-pointer"
                style={{ color: 'var(--nx-text-muted)' }}
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {selectedIds.length > 0 && (
            <>
              <button
                type="button"
                data-testid="trash-restore-selected-btn"
                onClick={() => void handleRestore(selectedIds)}
                className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--nx-accent)', color: 'var(--nx-accent-contrast)' }}
              >
                <RotateCcw size={13} />
                <span>Tiklash ({selectedIds.length})</span>
              </button>
              <button
                type="button"
                data-testid="trash-delete-selected-btn"
                onClick={() => handlePermanentDelete(selectedIds)}
                className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-white cursor-pointer"
                style={{ backgroundColor: 'var(--nx-danger)' }}
              >
                <Trash2 size={13} />
                <span className="hidden sm:inline">Butunlay o‘chirish</span>
              </button>
            </>
          )}

          <button
            type="button"
            data-testid="trash-empty-btn"
            disabled={rows.length === 0}
            onClick={handleEmptyTrash}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              backgroundColor: 'var(--nx-bg-elevated)',
              color: 'var(--nx-danger)',
            }}
          >
            <Trash2 size={13} />
            <span>Savatni bo‘shatish</span>
          </button>

          <div
            role="group"
            aria-label="Ko‘rinish rejimi"
            className="flex items-center rounded-lg border p-0.5"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              backgroundColor: 'var(--nx-bg-elevated)',
            }}
          >
            <button
              type="button"
              data-testid="trash-view-grid"
              aria-label="Katak ko‘rinishi"
              onClick={() => setViewMode('grid')}
              className="flex h-6 w-6 items-center justify-center rounded-md cursor-pointer"
              style={{
                backgroundColor: viewMode === 'grid' ? 'var(--nx-accent)' : 'transparent',
                color: viewMode === 'grid' ? 'var(--nx-accent-contrast)' : 'var(--nx-text-secondary)',
              }}
            >
              <LayoutGrid size={13} />
            </button>
            <button
              type="button"
              data-testid="trash-view-list"
              aria-label="Ro‘yxat ko‘rinishi"
              onClick={() => setViewMode('list')}
              className="flex h-6 w-6 items-center justify-center rounded-md cursor-pointer"
              style={{
                backgroundColor: viewMode === 'list' ? 'var(--nx-accent)' : 'transparent',
                color: viewMode === 'list' ? 'var(--nx-accent-contrast)' : 'var(--nx-text-secondary)',
              }}
            >
              <List size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div
        className="flex-1 overflow-auto p-3"
        onClick={() => setSelectedIds([])}
      >
        {filteredRows.length === 0 ? (
          <div
            data-testid="trash-empty-state"
            className="flex h-full min-h-[220px] flex-col items-center justify-center gap-2 text-center"
          >
            <div
              className="flex h-12 w-12 items-center justify-center rounded-2xl"
              style={{ backgroundColor: 'var(--nx-bg-subtle)', color: 'var(--nx-text-muted)' }}
            >
              <Trash2 size={24} />
            </div>
            <p className="text-xs font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
              {rows.length === 0 ? 'Recycle Bin bo‘sh' : 'Qidiruv bo‘yicha element topilmadi'}
            </p>
          </div>
        ) : viewMode === 'list' ? (
          <div className="space-y-1">
            <div
              className="grid grid-cols-[minmax(0,1.4fr)_80px_80px_minmax(0,1fr)_120px_auto] gap-2 border-b px-2.5 pb-1.5 text-[11px] font-semibold"
              style={{ borderColor: 'var(--nx-border-subtle)', color: 'var(--nx-text-muted)' }}
            >
              <span>Nomi</span>
              <span className="hidden sm:inline">Turi</span>
              <span>Hajmi</span>
              <span className="hidden md:inline">Avvalgi joyi</span>
              <span className="hidden sm:inline">O‘chirilgan</span>
              <span className="text-right">Amal</span>
            </div>
            {filteredRows.map((row, idx) => (
              <TrashListRow
                key={row.node.id}
                row={row}
                isSelected={selectedIds.includes(row.node.id)}
                isMobile={isMobile}
                onClick={(e) => {
                  e.stopPropagation();
                  handleItemClick(row.node.id, idx, e);
                }}
                onContextMenu={(x, y) => openItemMenu(row, x, y)}
                onRestore={() => void handleRestore([row.node.id])}
                onPermanentDelete={() => handlePermanentDelete([row.node.id])}
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-2.5">
            {filteredRows.map((row, idx) => (
              <TrashGridCard
                key={row.node.id}
                row={row}
                isSelected={selectedIds.includes(row.node.id)}
                onClick={(e) => {
                  e.stopPropagation();
                  handleItemClick(row.node.id, idx, e);
                }}
                onContextMenu={(x, y) => openItemMenu(row, x, y)}
                onRestore={() => void handleRestore([row.node.id])}
                onPermanentDelete={() => handlePermanentDelete([row.node.id])}
              />
            ))}
          </div>
        )}
      </div>

      {/* Status Bar */}
      <footer
        data-testid="trash-status-bar"
        className="flex items-center justify-between border-t px-3 py-1.5 text-[11px]"
        style={{
          borderColor: 'var(--nx-border-subtle)',
          backgroundColor: 'var(--nx-bg-window-header)',
          color: 'var(--nx-text-muted)',
        }}
      >
        <span className="nx-tabular">
          {rows.length} ta element · {formatBytes(totalTrashBytes)}
        </span>
        {rows.length > 0 && (
          <button
            type="button"
            onClick={() => setSelectedIds(filteredRows.map((r) => r.node.id))}
            className="cursor-pointer font-medium hover:underline"
            style={{ color: 'var(--nx-accent)' }}
          >
            Barchasini tanlash
          </button>
        )}
      </footer>
    </div>
  );
}

interface TrashItemProps {
  row: TrashRowMeta;
  isSelected: boolean;
  isMobile?: boolean;
  onClick: (e: MouseEvent) => void;
  onContextMenu: (x: number, y: number) => void;
  onRestore: () => void;
  onPermanentDelete: () => void;
}

function TrashListRow({
  row,
  isSelected,
  onClick,
  onContextMenu,
  onRestore,
  onPermanentDelete,
}: TrashItemProps) {
  const longPress = useLongPress({
    onLongPress: (x, y) => onContextMenu(x, y),
  });
  const { node, originalLocation, descendantCount, totalBytes } = row;

  return (
    <div
      data-testid={`trash-item-${node.id}`}
      data-node-name={node.name}
      data-selected={isSelected ? 'true' : 'false'}
      onClick={onClick}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu(e.clientX, e.clientY);
      }}
      {...longPress}
      className="grid grid-cols-[minmax(0,1.4fr)_80px_80px_minmax(0,1fr)_120px_auto] items-center gap-2 rounded-lg px-2.5 py-2 text-xs cursor-pointer select-none transition-colors"
      style={{
        backgroundColor: isSelected ? 'var(--nx-accent-soft)' : 'transparent',
        boxShadow: isSelected ? 'inset 0 0 0 1px var(--nx-accent)' : 'none',
      }}
    >
      <div className="flex min-w-0 items-center gap-2">
        <FileNodeIcon node={node} size="sm" />
        <div className="min-w-0">
          <div className="truncate font-medium">{node.name}</div>
          {node.kind === 'folder' && descendantCount > 0 && (
            <div className="text-[10px]" style={{ color: 'var(--nx-text-muted)' }}>
              {descendantCount} ta ichki element
            </div>
          )}
        </div>
      </div>

      <span className="hidden sm:inline truncate text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
        {node.kind === 'folder' ? 'Papka' : node.extension ? node.extension.toUpperCase() : 'Fayl'}
      </span>
      <span className="nx-tabular truncate text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
        {formatBytes(totalBytes)}
      </span>
      <span className="hidden md:inline truncate text-[11px]" title={originalLocation} style={{ color: 'var(--nx-text-secondary)' }}>
        {originalLocation}
      </span>
      <span className="hidden sm:inline nx-tabular truncate text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
        {formatDateTime(node.trashedAt)}
      </span>

      <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          title="Tiklash"
          aria-label={`${node.name} tiklash`}
          data-testid={`trash-restore-${node.id}`}
          onClick={onRestore}
          className="flex h-6 items-center gap-1 rounded px-2 text-[11px] font-medium cursor-pointer"
          style={{ backgroundColor: 'var(--nx-bg-subtle)', color: 'var(--nx-text-primary)' }}
        >
          <RotateCcw size={12} />
          <span className="hidden lg:inline">Tiklash</span>
        </button>
        <button
          type="button"
          title="Butunlay o‘chirish"
          aria-label={`${node.name} butunlay o‘chirish`}
          data-testid={`trash-delete-${node.id}`}
          onClick={onPermanentDelete}
          className="flex h-6 w-6 items-center justify-center rounded cursor-pointer"
          style={{ backgroundColor: 'var(--nx-bg-subtle)', color: 'var(--nx-danger)' }}
        >
          <Trash2 size={12} />
        </button>
      </div>
    </div>
  );
}

function TrashGridCard({
  row,
  isSelected,
  onClick,
  onContextMenu,
  onRestore,
  onPermanentDelete,
}: TrashItemProps) {
  const longPress = useLongPress({
    onLongPress: (x, y) => onContextMenu(x, y),
  });
  const { node, originalLocation, totalBytes } = row;

  return (
    <div
      data-testid={`trash-item-${node.id}`}
      data-node-name={node.name}
      data-selected={isSelected ? 'true' : 'false'}
      onClick={onClick}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu(e.clientX, e.clientY);
      }}
      {...longPress}
      className="flex flex-col items-center gap-2 rounded-xl border p-3 text-center cursor-pointer select-none transition-colors"
      style={{
        borderColor: isSelected ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
        backgroundColor: isSelected ? 'var(--nx-accent-soft)' : 'var(--nx-bg-subtle)',
      }}
    >
      <FileNodeIcon node={node} size="md" />
      <div className="w-full min-w-0">
        <div className="truncate text-xs font-medium">{node.name}</div>
        <div className="truncate text-[10px]" style={{ color: 'var(--nx-text-muted)' }}>
          {originalLocation} · {formatBytes(totalBytes)}
        </div>
      </div>
      <div className="flex w-full items-center justify-center gap-1 pt-1" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={onRestore}
          className="flex-1 rounded-md py-1 text-[11px] font-medium cursor-pointer"
          style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
        >
          Tiklash
        </button>
        <button
          type="button"
          aria-label="Butunlay o‘chirish"
          onClick={onPermanentDelete}
          className="rounded-md p-1.5 cursor-pointer"
          style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-danger)' }}
        >
          <Trash2 size={12} />
        </button>
      </div>
    </div>
  );
}
