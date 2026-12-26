import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { File, FileAudio, FileImage, FileText, FileVideo, Folder } from 'lucide-react';
import type { AppId } from '@/core/types/app.types';
import type { VfsNode } from '@/core/types/vfs.types';
import type { DesktopIconSize } from '@/core/types/system.types';
import { getPreviewKind } from '@/core/storage/vfsService';
import { AppIcon } from '@/shell/shared/AppIcon';
import { useLongPress } from '@/shell/shared/useLongPress';

export type DesktopItemData =
  | { kind: 'shortcut'; id: string; appId: AppId; label: string }
  | { kind: 'vfs'; id: string; node: VfsNode; label: string };

interface DesktopIconProps {
  item: DesktopItemData;
  position: { x: number; y: number };
  iconSize?: DesktopIconSize;
  isSelected: boolean;
  isMobile: boolean;
  isRenaming: boolean;
  onSelect: (multi: boolean) => void;
  onOpen: () => void;
  onMovePosition: (pos: { x: number; y: number }) => void;
  onContextMenu: (clientX: number, clientY: number) => void;
  onCommitRename?: (newName: string) => void;
  onCancelRename?: () => void;
}

const VFS_BOX_SIZE: Record<DesktopIconSize, { box: string; icon: number }> = {
  sm: { box: 'h-9 w-9', icon: 18 },
  md: { box: 'h-11 w-11', icon: 22 },
  lg: { box: 'h-13 w-13', icon: 26 },
};

function VfsItemIcon({ node, iconSize = 'md' }: { node: VfsNode; iconSize?: DesktopIconSize }) {
  const dims = VFS_BOX_SIZE[iconSize];
  if (node.kind === 'folder') {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex ${dims.box} items-center justify-center rounded-xl shadow-sm`}
        style={{
          background: 'linear-gradient(155deg, #3b82f6, #2563eb)',
          color: '#ffffff',
        }}
      >
        <Folder size={dims.icon} />
      </span>
    );
  }

  const preview = getPreviewKind(node);
  const { Icon, color } = (() => {
    switch (preview) {
      case 'markdown':
      case 'text':
        return { Icon: FileText, color: '#d97706' };
      case 'image':
      case 'svg':
        return { Icon: FileImage, color: '#0284c7' };
      case 'audio':
        return { Icon: FileAudio, color: '#059669' };
      case 'video':
        return { Icon: FileVideo, color: '#7c3aed' };
      default:
        return { Icon: File, color: '#64748b' };
    }
  })();

  return (
    <span
      aria-hidden="true"
      className={`inline-flex ${dims.box} items-center justify-center rounded-xl border shadow-sm`}
      style={{
        backgroundColor: 'var(--nx-bg-elevated)',
        borderColor: 'var(--nx-border-subtle)',
        color,
      }}
    >
      <Icon size={dims.icon} />
    </span>
  );
}

export function DesktopIcon({
  item,
  position,
  iconSize = 'md',
  isSelected,
  isMobile,
  isRenaming,
  onSelect,
  onOpen,
  onMovePosition,
  onContextMenu,
  onCommitRename,
  onCancelRename,
}: DesktopIconProps) {
  const iconRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const [renameDraft, setRenameDraft] = useState(item.label);

  const longPressHandlers = useLongPress({
    onLongPress: (x, y) => onContextMenu(x, y),
  });

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    longPressHandlers.onPointerDown(e);
    if (isMobile || e.button !== 0 || isRenaming) return;
    e.stopPropagation();

    const multi = e.ctrlKey || e.metaKey || e.shiftKey;
    onSelect(multi);

    const startX = e.clientX;
    const startY = e.clientY;
    let dx = 0;
    let dy = 0;
    let moved = false;

    const onMove = (moveEvt: PointerEvent): void => {
      dx = moveEvt.clientX - startX;
      dy = moveEvt.clientY - startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        moved = true;
      }
      if (!moved) return;

      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null;
          if (iconRef.current) {
            iconRef.current.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
          }
        });
      }
    };

    const onUp = (): void => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);

      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (iconRef.current) {
        iconRef.current.style.transform = '';
      }

      if (moved) {
        const clampedX = Math.max(8, Math.min(position.x + dx, window.innerWidth - 92));
        const clampedY = Math.max(10, Math.min(position.y + dy, window.innerHeight - 180));
        onMovePosition({ x: clampedX, y: clampedY });
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  return (
    <div
      ref={iconRef}
      role="button"
      tabIndex={0}
      data-testid={`desktop-icon-${item.id}`}
      data-desktop-icon-id={item.id}
      data-selected={isSelected ? 'true' : 'false'}
      aria-label={item.label}
      aria-pressed={isSelected}
      onPointerDown={handlePointerDown}
      onPointerMove={longPressHandlers.onPointerMove}
      onPointerUp={longPressHandlers.onPointerUp}
      onPointerCancel={longPressHandlers.onPointerCancel}
      onClick={(e) => {
        e.stopPropagation();
        if (isMobile) {
          if (isSelected) {
            onOpen();
          } else {
            onSelect(false);
          }
        }
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (!isRenaming) onOpen();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !isRenaming) {
          e.preventDefault();
          onOpen();
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onSelect(false);
        onContextMenu(e.clientX, e.clientY);
      }}
      className={`absolute flex flex-col items-center gap-1.5 rounded-xl p-2 text-center select-none cursor-pointer transition-colors ${
        iconSize === 'sm' ? 'w-[74px]' : iconSize === 'lg' ? 'w-[98px]' : 'w-[86px]'
      }`}
      style={{
        left: position.x,
        top: position.y,
        backgroundColor: isSelected ? 'var(--nx-accent-soft)' : 'transparent',
        boxShadow: isSelected ? 'inset 0 0 0 1px var(--nx-accent)' : 'none',
      }}
    >
      {item.kind === 'shortcut' ? (
        <AppIcon appId={item.appId} size={iconSize} />
      ) : (
        <VfsItemIcon node={item.node} iconSize={iconSize} />
      )}

      {isRenaming ? (
        <input
          type="text"
          autoFocus
          value={renameDraft}
          onChange={(e) => setRenameDraft(e.target.value)}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onCommitRename?.(renameDraft);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              setRenameDraft(item.label);
              onCancelRename?.();
            }
          }}
          onBlur={() => onCommitRename?.(renameDraft)}
          className="w-full rounded px-1 py-0.5 text-center text-[11px]"
          style={{
            backgroundColor: 'var(--nx-bg-elevated)',
            color: 'var(--nx-text-primary)',
          }}
        />
      ) : (
        <span
          className="line-clamp-2 w-full break-words rounded px-1 text-[11px] font-medium leading-tight"
          style={{
            color: 'var(--nx-text-primary)',
            textShadow: '0 1px 2px rgba(0,0,0,0.18)',
          }}
        >
          {item.label}
        </span>
      )}
    </div>
  );
}
