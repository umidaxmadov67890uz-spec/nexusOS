import { useState, type DragEvent } from 'react';
import {
  Download,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Monitor,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { VFS_ROOT_IDS } from '@/core/storage/seed';
import { VFS_DRAG_MIME } from './types';

interface FileManagerSidebarProps {
  currentFolderId: string;
  onSelectFolder: (folderId: string) => void;
  onDropNodesToFolder: (nodeIds: string[], targetFolderId: string) => void;
  onOpenRecycleBin: () => void;
  compact?: boolean;
}

const SIDEBAR_PLACES = [
  { id: VFS_ROOT_IDS.DESKTOP, label: 'Desktop', Icon: Monitor },
  { id: VFS_ROOT_IDS.DOCUMENTS, label: 'Documents', Icon: FileText },
  { id: VFS_ROOT_IDS.DOWNLOADS, label: 'Downloads', Icon: Download },
  { id: VFS_ROOT_IDS.MEDIA, label: 'Media', Icon: ImageIcon },
  { id: VFS_ROOT_IDS.NOTES, label: 'Notes', Icon: StickyNote },
] as const;

export function FileManagerSidebar({
  currentFolderId,
  onSelectFolder,
  onDropNodesToFolder,
  onOpenRecycleBin,
  compact = false,
}: FileManagerSidebarProps) {
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const handleDragOver = (e: DragEvent<HTMLButtonElement>, folderId: string): void => {
    if (!e.dataTransfer.types.includes(VFS_DRAG_MIME)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverId !== folderId) {
      setDragOverId(folderId);
    }
  };

  const handleDrop = (e: DragEvent<HTMLButtonElement>, folderId: string): void => {
    e.preventDefault();
    setDragOverId(null);
    const raw = e.dataTransfer.getData(VFS_DRAG_MIME);
    if (!raw) return;
    try {
      const ids = JSON.parse(raw) as unknown;
      if (Array.isArray(ids) && ids.every((id) => typeof id === 'string')) {
        onDropNodesToFolder(ids, folderId);
      }
    } catch {
      // Ignore malformed drag payload
    }
  };

  if (compact) {
    return (
      <div
        className="flex items-center gap-1.5 overflow-x-auto border-b px-3 py-2"
        style={{
          borderColor: 'var(--nx-border-subtle)',
          backgroundColor: 'var(--nx-bg-subtle)',
        }}
      >
        {SIDEBAR_PLACES.map(({ id, label, Icon }) => {
          const active = currentFolderId === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`fm-sidebar-${label.toLowerCase()}`}
              onClick={() => onSelectFolder(id)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? 'var(--nx-accent)' : 'var(--nx-bg-elevated)',
                color: active ? 'var(--nx-accent-contrast)' : 'var(--nx-text-primary)',
              }}
            >
              <Icon size={13} aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <aside
      aria-label="File Manager joylashuvlar"
      className="flex w-44 shrink-0 flex-col justify-between border-r p-2.5 select-none"
      style={{
        borderColor: 'var(--nx-border-subtle)',
        backgroundColor: 'var(--nx-bg-subtle)',
      }}
    >
      <div className="space-y-1">
        <div
          className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider"
          style={{ color: 'var(--nx-text-muted)' }}
        >
          Joylashuvlar
        </div>

        {SIDEBAR_PLACES.map(({ id, label, Icon }) => {
          const active = currentFolderId === id;
          const isDropTarget = dragOverId === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`fm-sidebar-${label.toLowerCase()}`}
              onClick={() => onSelectFolder(id)}
              onDragOver={(e) => handleDragOver(e, id)}
              onDragLeave={() => setDragOverId((prev) => (prev === id ? null : prev))}
              onDrop={(e) => handleDrop(e, id)}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: isDropTarget
                  ? 'var(--nx-accent-soft)'
                  : active
                    ? 'var(--nx-accent)'
                    : 'transparent',
                color: active && !isDropTarget ? 'var(--nx-accent-contrast)' : 'var(--nx-text-primary)',
                boxShadow: isDropTarget ? 'inset 0 0 0 1px var(--nx-accent)' : 'none',
              }}
            >
              <Icon
                size={14}
                aria-hidden="true"
                style={{
                  color: active && !isDropTarget ? 'var(--nx-accent-contrast)' : 'var(--nx-accent)',
                }}
              />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      <div className="border-t pt-2" style={{ borderColor: 'var(--nx-border-subtle)' }}>
        <button
          type="button"
          data-testid="fm-sidebar-recycle-bin"
          onClick={onOpenRecycleBin}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/10"
          style={{ color: 'var(--nx-text-secondary)' }}
        >
          <Trash2 size={14} aria-hidden="true" />
          <span className="truncate">Recycle Bin</span>
        </button>
        <div
          className="mt-1.5 flex items-center gap-1.5 px-2.5 text-[10px]"
          style={{ color: 'var(--nx-text-muted)' }}
        >
          <FolderOpen size={11} aria-hidden="true" />
          <span>Nexus VFS</span>
        </div>
      </div>
    </aside>
  );
}
