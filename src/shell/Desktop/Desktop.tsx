import { useEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { liveQuery } from 'dexie';
import { Upload } from 'lucide-react';
import type { VfsNode } from '@/core/types/vfs.types';
import { VFS_ROOT_IDS, seedDatabase } from '@/core/storage/seed';
import { vfsService, getPreviewKind } from '@/core/storage/vfsService';
import { normalizeNexusError } from '@/core/errors/nexusError';
import { useViewportMode } from '@/core/kernel/responsiveHook';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useWindowStore } from '@/stores/useWindowStore';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { useNotificationStore } from '@/stores/useNotificationStore';
import { getWallpaperBackground } from '@/shell/shared/wallpapers';
import { resolveEffectiveTheme } from '@/core/utils/formatters';
import { useLongPress } from '@/shell/shared/useLongPress';
import { DesktopIcon, type DesktopItemData } from './DesktopIcon';

const BUILTIN_SHORTCUTS: DesktopItemData[] = [
  { kind: 'shortcut', id: 'shortcut:file-manager', appId: 'file-manager', label: 'File Manager' },
  { kind: 'shortcut', id: 'shortcut:notes', appId: 'notes', label: 'Notes' },
  { kind: 'shortcut', id: 'shortcut:settings', appId: 'settings', label: 'Settings' },
  { kind: 'shortcut', id: 'shortcut:system-info', appId: 'system-info', label: 'System Info' },
];

function getDefaultPosition(index: number): { x: number; y: number } {
  const colHeight = 104;
  const colWidth = 96;
  const maxRows =
    typeof window === 'undefined' ? 5 : Math.max(3, Math.floor((window.innerHeight - 160) / colHeight));
  const col = Math.floor(index / maxRows);
  const row = index % maxRows;
  return { x: 20 + col * colWidth, y: 20 + row * colHeight };
}

export function Desktop() {
  const [vfsItems, setVfsItems] = useState<VfsNode[]>([]);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [isDraggingExternal, setIsDraggingExternal] = useState(false);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const desktopRef = useRef<HTMLDivElement>(null);

  const viewportMode = useViewportMode();
  const isMobile = viewportMode === 'mobile';

  const theme = useSettingsStore((s) => s.theme);
  const wallpaperId = useSettingsStore((s) => s.wallpaperId);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);
  const showDesktopIcons = useSettingsStore((s) => s.showDesktopIcons ?? true);
  const desktopIconSize = useSettingsStore((s) => s.desktopIconSize ?? 'md');
  const desktopSortBy = useSettingsStore((s) => s.desktopSortBy ?? 'manual');

  const openWindow = useWindowStore((s) => s.openWindow);

  const selectedNodeIds = useDesktopStore((s) => s.selectedNodeIds);
  const iconPositions = useDesktopStore((s) => s.iconPositions);
  const setSelectedNodeIds = useDesktopStore((s) => s.setSelectedNodeIds);
  const toggleSelectedNode = useDesktopStore((s) => s.toggleSelectedNode);
  const setIconPosition = useDesktopStore((s) => s.setIconPosition);
  const autoArrangeIcons = useDesktopStore((s) => s.autoArrangeIcons);
  const openContextMenu = useDesktopStore((s) => s.openContextMenu);
  const openConfirmDialog = useDesktopStore((s) => s.openConfirmDialog);
  const setOpenMenuBarDropdown = useDesktopStore((s) => s.setOpenMenuBarDropdown);

  const pushNotification = useNotificationStore((s) => s.pushNotification);

  const resolvedTheme = resolveEffectiveTheme(theme);

  useEffect(() => {
    let cancelled = false;
    let sub: { unsubscribe: () => void } | null = null;
    void seedDatabase()
      .then(() => {
        if (cancelled) return;
        sub = liveQuery(() => vfsService.listFolder(VFS_ROOT_IDS.DESKTOP)).subscribe({
          next: (nodes) => setVfsItems(nodes),
          error: (err) => {
            const norm = normalizeNexusError(err);
            pushNotification({ title: 'Desktop xatoligi', body: norm.userMessage, level: 'error' });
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

  const items: DesktopItemData[] = useMemo(() => {
    const vfsMapped: DesktopItemData[] = vfsItems.map((node) => ({
      kind: 'vfs',
      id: node.id,
      node,
      label: node.name,
    }));
    const combined = [...BUILTIN_SHORTCUTS, ...vfsMapped];
    if (desktopSortBy === 'name') {
      return [...combined].sort((a, b) => a.label.localeCompare(b.label));
    }
    if (desktopSortBy === 'kind') {
      return [...combined].sort((a, b) => {
        const rankA = a.kind === 'shortcut' ? 0 : a.node.kind === 'folder' ? 1 : 2;
        const rankB = b.kind === 'shortcut' ? 0 : b.node.kind === 'folder' ? 1 : 2;
        if (rankA !== rankB) return rankA - rankB;
        return a.label.localeCompare(b.label);
      });
    }
    return combined;
  }, [vfsItems, desktopSortBy]);

  const resolvedPositions = useMemo(() => {
    const map: Record<string, { x: number; y: number }> = {};
    items.forEach((item, idx) => {
      map[item.id] =
        desktopSortBy === 'manual'
          ? iconPositions[item.id] ?? getDefaultPosition(idx)
          : getDefaultPosition(idx);
    });
    return map;
  }, [items, iconPositions, desktopSortBy]);

  const handleOpenItem = (item: DesktopItemData): void => {
    if (item.kind === 'shortcut') {
      openWindow(item.appId);
      return;
    }

    const { node } = item;
    if (node.kind === 'folder') {
      openWindow('file-manager', { folderId: node.id });
      return;
    }

    const preview = getPreviewKind(node);
    if (preview === 'markdown' || preview === 'text') {
      openWindow('notes', { nodeId: node.id });
    } else if (preview === 'audio' || preview === 'video') {
      openWindow('media-player', { nodeId: node.id });
    } else {
      openWindow('file-manager', { nodeId: node.id, folderId: VFS_ROOT_IDS.DESKTOP });
    }
  };

  const openEmptyDesktopMenu = (x: number, y: number): void => {
    openContextMenu({
      x,
      y,
      ariaLabel: 'Desktop menyusi',
      items: [
        {
          id: 'desktop-new-folder',
          label: 'Yangi papka',
          onSelect: async () => {
            try {
              const created = await vfsService.createFolder({
                parentId: VFS_ROOT_IDS.DESKTOP,
                name: 'Yangi papka',
                conflictStrategy: 'rename',
              });
              pushNotification({
                title: 'Papka yaratildi',
                body: `"${created.name}" Desktop’ga qo‘shildi.`,
                level: 'success',
                persist: false,
              });
            } catch (err) {
              const norm = normalizeNexusError(err);
              pushNotification({ title: 'Xatolik', body: norm.userMessage, level: 'error' });
            }
          },
        },
        {
          id: 'desktop-arrange',
          label: 'Ikonlarni tartiblash',
          onSelect: () => autoArrangeIcons(items.map((i) => i.id)),
        },
        {
          id: 'desktop-theme',
          label: resolvedTheme === 'dark' ? 'Light rejimga o‘tish' : 'Dark rejimga o‘tish',
          dividerBefore: true,
          onSelect: () => toggleTheme(),
        },
        {
          id: 'desktop-settings',
          label: 'Sozlamalar',
          onSelect: () => openWindow('settings'),
        },
        {
          id: 'desktop-info',
          label: 'Tizim haqida',
          onSelect: () => openWindow('system-info'),
        },
      ],
    });
  };

  const openItemMenu = (item: DesktopItemData, x: number, y: number): void => {
    if (item.kind === 'shortcut') {
      openContextMenu({
        x,
        y,
        ariaLabel: `${item.label} menyusi`,
        items: [
          {
            id: 'item-open',
            label: 'Ochish',
            onSelect: () => handleOpenItem(item),
          },
          {
            id: 'item-arrange',
            label: 'Ikonlarni tartiblash',
            dividerBefore: true,
            onSelect: () => autoArrangeIcons(items.map((i) => i.id)),
          },
        ],
      });
      return;
    }

    openContextMenu({
      x,
      y,
      ariaLabel: `${item.label} fayl menyusi`,
      items: [
        {
          id: 'vfs-open',
          label: 'Ochish',
          onSelect: () => handleOpenItem(item),
        },
        {
          id: 'vfs-rename',
          label: 'Qayta nomlash',
          onSelect: () => setRenamingId(item.id),
        },
        {
          id: 'vfs-trash',
          label: 'Recycle Bin’ga yuborish',
          destructive: true,
          dividerBefore: true,
          onSelect: () =>
            openConfirmDialog({
              title: 'Recycle Bin’ga yuborish',
              message: `"${item.label}" elementini Recycle Bin’ga yuborishni tasdiqlaysizmi?`,
              confirmLabel: 'Yuborish',
              destructive: true,
              onConfirm: async () => {
                try {
                  await vfsService.moveToTrash([item.id]);
                  setSelectedNodeIds([]);
                  pushNotification({
                    title: 'Recycle Bin’ga yuborildi',
                    body: `"${item.label}" o‘chirildi.`,
                    level: 'info',
                    persist: false,
                  });
                } catch (err) {
                  const norm = normalizeNexusError(err);
                  pushNotification({ title: 'Xatolik', body: norm.userMessage, level: 'error' });
                }
              },
            }),
        },
      ],
    });
  };

  const longPressDesktop = useLongPress({
    onLongPress: (x, y) => openEmptyDesktopMenu(x, y),
  });

  const handleDesktopPointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    longPressDesktop.onPointerDown(e);
    if (e.target !== e.currentTarget) return;

    setOpenMenuBarDropdown(null);
    setSelectedNodeIds([]);
    setRenamingId(null);

    if (isMobile || e.button !== 0) return;

    const containerRect = desktopRef.current?.getBoundingClientRect();
    if (!containerRect) return;

    const startX = e.clientX - containerRect.left;
    const startY = e.clientY - containerRect.top;

    const onMove = (moveEvt: PointerEvent): void => {
      const curX = moveEvt.clientX - containerRect.left;
      const curY = moveEvt.clientY - containerRect.top;
      const rect = {
        x: Math.min(startX, curX),
        y: Math.min(startY, curY),
        w: Math.abs(curX - startX),
        h: Math.abs(curY - startY),
      };
      if (rect.w > 6 || rect.h > 6) {
        setMarquee(rect);
        const hits = items
          .filter((item) => {
            const pos = resolvedPositions[item.id]!;
            const iconBox = { x: pos.x, y: pos.y, w: 86, h: 88 };
            return (
              rect.x < iconBox.x + iconBox.w &&
              rect.x + rect.w > iconBox.x &&
              rect.y < iconBox.y + iconBox.h &&
              rect.y + rect.h > iconBox.y
            );
          })
          .map((i) => i.id);
        setSelectedNodeIds(hits);
      }
    };

    const onUp = (): void => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      setMarquee(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>): void => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!isDraggingExternal) {
        setIsDraggingExternal(true);
      }
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>): void => {
    if (e.currentTarget === e.target) {
      setIsDraggingExternal(false);
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>): Promise<void> => {
    e.preventDefault();
    setIsDraggingExternal(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;

    try {
      const imported = await vfsService.importFiles(VFS_ROOT_IDS.DESKTOP, files);
      pushNotification({
        title: 'Fayllar import qilindi',
        body: `${imported.length} ta fayl Desktop’ga saqlandi.`,
        level: 'success',
      });
    } catch (err) {
      const norm = normalizeNexusError(err);
      pushNotification({ title: 'Import xatoligi', body: norm.userMessage, level: 'error' });
    }
  };

  return (
    <div
      ref={desktopRef}
      data-testid="nexus-desktop"
      onPointerDown={handleDesktopPointerDown}
      onPointerMove={longPressDesktop.onPointerMove}
      onPointerUp={longPressDesktop.onPointerUp}
      onPointerCancel={longPressDesktop.onPointerCancel}
      onContextMenu={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        openEmptyDesktopMenu(e.clientX, e.clientY);
      }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={(e) => void handleDrop(e)}
      className="relative h-full w-full overflow-hidden pt-8 pb-20 transition-colors duration-300"
      style={{
        background: getWallpaperBackground(wallpaperId, resolvedTheme),
      }}
    >
      {/* Desktop Icons */}
      {showDesktopIcons &&
        items.map((item) => (
          <DesktopIcon
            key={item.id}
            item={item}
            position={resolvedPositions[item.id]!}
            iconSize={desktopIconSize}
            isSelected={selectedNodeIds.includes(item.id)}
            isMobile={isMobile}
            isRenaming={renamingId === item.id}
            onSelect={(multi) => {
              if (multi) {
                toggleSelectedNode(item.id);
              } else {
                setSelectedNodeIds([item.id]);
              }
            }}
            onOpen={() => handleOpenItem(item)}
            onMovePosition={(pos) => setIconPosition(item.id, pos)}
            onContextMenu={(x, y) => openItemMenu(item, x, y)}
            onCommitRename={
              item.kind === 'vfs'
                ? async (newName) => {
                    setRenamingId(null);
                    const trimmed = newName.trim();
                    if (!trimmed || trimmed === item.label) return;
                    try {
                      await vfsService.renameNode(item.id, trimmed);
                    } catch (err) {
                      const norm = normalizeNexusError(err);
                      pushNotification({ title: 'Nomlash xatoligi', body: norm.userMessage, level: 'error' });
                    }
                  }
                : undefined
            }
            onCancelRename={() => setRenamingId(null)}
          />
        ))}

      {/* Marquee Selection Rectangle */}
      {marquee && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-30 rounded border"
          style={{
            left: marquee.x,
            top: marquee.y,
            width: marquee.w,
            height: marquee.h,
            backgroundColor: 'var(--nx-accent-soft)',
            borderColor: 'var(--nx-accent)',
          }}
        />
      )}

      {/* External File Drop Overlay */}
      {isDraggingExternal && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-4 z-40 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed"
          style={{
            backgroundColor: 'var(--nx-bg-shell)',
            borderColor: 'var(--nx-accent)',
            color: 'var(--nx-text-primary)',
          }}
        >
          <Upload size={28} style={{ color: 'var(--nx-accent)' }} />
          <span className="text-sm font-semibold">Fayllarni Desktop’ga tashlang</span>
        </div>
      )}
    </div>
  );
}
