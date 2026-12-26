import { useState, type DragEvent, type MouseEvent } from 'react';
import { FolderOpen } from 'lucide-react';
import type { VfsNode } from '@/core/types/vfs.types';
import { formatBytes, formatDateTime } from '@/core/utils/formatters';
import { useLongPress } from '@/shell/shared/useLongPress';
import { FileNodeIcon } from './FileNodeIcon';
import { VFS_DRAG_MIME, type FileViewMode } from './types';

interface FileManagerViewProps {
  nodes: VfsNode[];
  viewMode: FileViewMode;
  selectedIds: string[];
  cutNodeIds: Set<string>;
  renamingId: string | null;
  isMobile: boolean;
  onItemClick: (node: VfsNode, index: number, e: MouseEvent) => void;
  onItemDoubleClick: (node: VfsNode) => void;
  onItemContextMenu: (node: VfsNode, x: number, y: number) => void;
  onEmptyContextMenu: (x: number, y: number) => void;
  onEmptyClick: () => void;
  onCommitRename: (nodeId: string, newName: string) => void;
  onCancelRename: () => void;
  onDropNodesToFolder: (nodeIds: string[], targetFolderId: string) => void;
}

interface ItemRowProps {
  node: VfsNode;
  index: number;
  viewMode: FileViewMode;
  isSelected: boolean;
  isCut: boolean;
  isRenaming: boolean;
  isDropTarget: boolean;
  isMobile: boolean;
  selectedIds: string[];
  onClick: (e: MouseEvent) => void;
  onDoubleClick: () => void;
  onContextMenu: (x: number, y: number) => void;
  onCommitRename: (newName: string) => void;
  onCancelRename: () => void;
  onSetDropTarget: (id: string | null) => void;
  onDropNodesToFolder: (nodeIds: string[], targetFolderId: string) => void;
}

function FileNodeRow({
  node,
  viewMode,
  isSelected,
  isCut,
  isRenaming,
  isDropTarget,
  isMobile,
  selectedIds,
  onClick,
  onDoubleClick,
  onContextMenu,
  onCommitRename,
  onCancelRename,
  onSetDropTarget,
  onDropNodesToFolder,
}: ItemRowProps) {
  const [draftName, setDraftName] = useState(node.name);
  const longPress = useLongPress({
    onLongPress: (x, y) => onContextMenu(x, y),
  });

  const handleDragStart = (e: DragEvent<HTMLElement>): void => {
    if (isRenaming || node.isSystem) {
      e.preventDefault();
      return;
    }
    const dragIds = selectedIds.includes(node.id) ? selectedIds : [node.id];
    e.dataTransfer.setData(VFS_DRAG_MIME, JSON.stringify(dragIds));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: DragEvent<HTMLElement>): void => {
    if (node.kind !== 'folder') return;
    if (!e.dataTransfer.types.includes(VFS_DRAG_MIME)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (!isDropTarget) onSetDropTarget(node.id);
  };

  const handleDrop = (e: DragEvent<HTMLElement>): void => {
    if (node.kind !== 'folder') return;
    if (!e.dataTransfer.types.includes(VFS_DRAG_MIME)) return;
    e.preventDefault();
    e.stopPropagation();
    onSetDropTarget(null);
    const raw = e.dataTransfer.getData(VFS_DRAG_MIME);
    if (!raw) return;
    try {
      const ids = JSON.parse(raw) as unknown;
      if (Array.isArray(ids) && ids.every((id) => typeof id === 'string') && !ids.includes(node.id)) {
        onDropNodesToFolder(ids, node.id);
      }
    } catch {
      // Ignore
    }
  };

  const renameInput = (
    <input
      type="text"
      autoFocus
      data-testid={`fm-rename-input-${node.id}`}
      value={draftName}
      onChange={(e) => setDraftName(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          onCommitRename(draftName);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          setDraftName(node.name);
          onCancelRename();
        }
      }}
      onBlur={() => onCommitRename(draftName)}
      className="w-full rounded border px-1.5 py-0.5 text-xs outline-none"
      style={{
        backgroundColor: 'var(--nx-bg-elevated)',
        borderColor: 'var(--nx-accent)',
        color: 'var(--nx-text-primary)',
      }}
    />
  );

  if (viewMode === 'list') {
    return (
      <div
        role="row"
        tabIndex={0}
        draggable={!isMobile && !isRenaming && !node.isSystem}
        data-testid={`fm-item-${node.id}`}
        data-node-name={node.name}
        data-node-kind={node.kind}
        data-selected={isSelected ? 'true' : 'false'}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragLeave={() => isDropTarget && onSetDropTarget(null)}
        onDrop={handleDrop}
        onClick={(e) => {
          e.stopPropagation();
          if (isMobile && isSelected && !isRenaming) {
            onDoubleClick();
          } else {
            onClick(e);
          }
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (!isRenaming) onDoubleClick();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onContextMenu(e.clientX, e.clientY);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !isRenaming) {
            e.preventDefault();
            onDoubleClick();
          }
        }}
        {...longPress}
        className="grid grid-cols-[minmax(0,1fr)_90px_90px_140px] items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs cursor-pointer select-none transition-colors"
        style={{
          opacity: isCut ? 0.55 : 1,
          backgroundColor: isDropTarget
            ? 'var(--nx-accent-soft)'
            : isSelected
              ? 'var(--nx-accent-soft)'
              : 'transparent',
          boxShadow: isDropTarget || isSelected ? 'inset 0 0 0 1px var(--nx-accent)' : 'none',
        }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <FileNodeIcon node={node} size="sm" />
          {isRenaming ? (
            renameInput
          ) : (
            <span className="truncate font-medium" style={{ color: 'var(--nx-text-primary)' }}>
              {node.name}
            </span>
          )}
        </div>
        <span className="truncate text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
          {node.kind === 'folder' ? 'Papka' : node.extension ? node.extension.toUpperCase() : 'Fayl'}
        </span>
        <span className="nx-tabular truncate text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
          {node.kind === 'folder' ? '—' : formatBytes(node.size)}
        </span>
        <span className="nx-tabular truncate text-[11px] hidden sm:inline" style={{ color: 'var(--nx-text-muted)' }}>
          {formatDateTime(node.updatedAt)}
        </span>
      </div>
    );
  }

  return (
    <div
      role="option"
      aria-selected={isSelected}
      tabIndex={0}
      draggable={!isMobile && !isRenaming && !node.isSystem}
      data-testid={`fm-item-${node.id}`}
      data-node-name={node.name}
      data-node-kind={node.kind}
      data-selected={isSelected ? 'true' : 'false'}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragLeave={() => isDropTarget && onSetDropTarget(null)}
      onDrop={handleDrop}
      onClick={(e) => {
        e.stopPropagation();
        if (isMobile && isSelected && !isRenaming) {
          onDoubleClick();
        } else {
          onClick(e);
        }
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (!isRenaming) onDoubleClick();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu(e.clientX, e.clientY);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !isRenaming) {
          e.preventDefault();
          onDoubleClick();
        }
      }}
      {...longPress}
      className="flex flex-col items-center gap-1.5 rounded-xl p-2.5 text-center cursor-pointer select-none transition-colors"
      style={{
        opacity: isCut ? 0.55 : 1,
        backgroundColor: isDropTarget
          ? 'var(--nx-accent-soft)'
          : isSelected
            ? 'var(--nx-accent-soft)'
            : 'transparent',
        boxShadow: isDropTarget || isSelected ? 'inset 0 0 0 1px var(--nx-accent)' : 'none',
      }}
    >
      <FileNodeIcon node={node} size="md" />
      {isRenaming ? (
        renameInput
      ) : (
        <span
          className="line-clamp-2 w-full break-words text-[11px] font-medium leading-tight"
          style={{ color: 'var(--nx-text-primary)' }}
        >
          {node.name}
        </span>
      )}
    </div>
  );
}

export function FileManagerView({
  nodes,
  viewMode,
  selectedIds,
  cutNodeIds,
  renamingId,
  isMobile,
  onItemClick,
  onItemDoubleClick,
  onItemContextMenu,
  onEmptyContextMenu,
  onEmptyClick,
  onCommitRename,
  onCancelRename,
  onDropNodesToFolder,
}: FileManagerViewProps) {
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const emptyLongPress = useLongPress({
    onLongPress: (x, y) => onEmptyContextMenu(x, y),
  });

  if (nodes.length === 0) {
    return (
      <div
        data-testid="fm-empty-area"
        onClick={onEmptyClick}
        onContextMenu={(e) => {
          e.preventDefault();
          onEmptyContextMenu(e.clientX, e.clientY);
        }}
        {...emptyLongPress}
        className="flex h-full min-h-[220px] flex-col items-center justify-center gap-2 p-6 text-center"
      >
        <div
          className="flex h-12 w-12 items-center justify-center rounded-2xl"
          style={{ backgroundColor: 'var(--nx-bg-subtle)', color: 'var(--nx-text-muted)' }}
        >
          <FolderOpen size={24} />
        </div>
        <p className="text-xs font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
          Bu papka hozircha bo‘sh
        </p>
        <p className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
          Yangi papka yarating yoki fayllarni shu yerga tashlang
        </p>
      </div>
    );
  }

  return (
    <div
      data-testid="fm-content-area"
      onClick={onEmptyClick}
      onContextMenu={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onEmptyContextMenu(e.clientX, e.clientY);
      }}
      {...emptyLongPress}
      className="h-full overflow-auto p-3"
    >
      {viewMode === 'list' ? (
        <div role="table" aria-label="Fayllar ro‘yxati" className="space-y-0.5">
          <div
            className="grid grid-cols-[minmax(0,1fr)_90px_90px_140px] gap-2 border-b px-2.5 pb-1.5 text-[11px] font-semibold"
            style={{ borderColor: 'var(--nx-border-subtle)', color: 'var(--nx-text-muted)' }}
          >
            <span>Nomi</span>
            <span>Turi</span>
            <span>Hajmi</span>
            <span className="hidden sm:inline">Yangilangan</span>
          </div>
          {nodes.map((node, index) => (
            <FileNodeRow
              key={`${node.id}-${renamingId === node.id ? 'renaming' : 'view'}`}
              node={node}
              index={index}
              viewMode={viewMode}
              isSelected={selectedIds.includes(node.id)}
              isCut={cutNodeIds.has(node.id)}
              isRenaming={renamingId === node.id}
              isDropTarget={dropTargetId === node.id}
              isMobile={isMobile}
              selectedIds={selectedIds}
              onClick={(e) => onItemClick(node, index, e)}
              onDoubleClick={() => onItemDoubleClick(node)}
              onContextMenu={(x, y) => onItemContextMenu(node, x, y)}
              onCommitRename={(newName) => onCommitRename(node.id, newName)}
              onCancelRename={onCancelRename}
              onSetDropTarget={setDropTargetId}
              onDropNodesToFolder={onDropNodesToFolder}
            />
          ))}
        </div>
      ) : (
        <div
          role="listbox"
          aria-label="Fayllar katak ko‘rinishi"
          aria-multiselectable="true"
          className="grid grid-cols-[repeat(auto-fill,minmax(98px,1fr))] gap-2"
        >
          {nodes.map((node, index) => (
            <FileNodeRow
              key={`${node.id}-${renamingId === node.id ? 'renaming' : 'view'}`}
              node={node}
              index={index}
              viewMode={viewMode}
              isSelected={selectedIds.includes(node.id)}
              isCut={cutNodeIds.has(node.id)}
              isRenaming={renamingId === node.id}
              isDropTarget={dropTargetId === node.id}
              isMobile={isMobile}
              selectedIds={selectedIds}
              onClick={(e) => onItemClick(node, index, e)}
              onDoubleClick={() => onItemDoubleClick(node)}
              onContextMenu={(x, y) => onItemContextMenu(node, x, y)}
              onCommitRename={(newName) => onCommitRename(node.id, newName)}
              onCancelRename={onCancelRename}
              onSetDropTarget={setDropTargetId}
              onDropNodesToFolder={onDropNodesToFolder}
            />
          ))}
        </div>
      )}
    </div>
  );
}
