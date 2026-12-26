import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import { motion } from 'framer-motion';
import { Layers } from 'lucide-react';
import type { AppId } from '@/core/types/app.types';
import { getAppManifest } from '@/core/registry/appRegistry';
import { vfsService } from '@/core/storage/vfsService';
import { seedDatabase } from '@/core/storage/seed';
import { useViewportMode } from '@/core/kernel/responsiveHook';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useWindowStore } from '@/stores/useWindowStore';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { AppIcon } from '@/shell/shared/AppIcon';
import { useLongPress } from '@/shell/shared/useLongPress';

interface DockItemProps {
  appId: AppId;
  isPinned: boolean;
  isMobile: boolean;
  dockSize: 'sm' | 'md' | 'lg';
  dockPosition: 'bottom' | 'left' | 'right';
  enableMagnification: boolean;
  enableAnimation: boolean;
  trashCount?: number;
}

function DockItem({
  appId,
  isPinned,
  isMobile,
  dockSize,
  dockPosition,
  enableMagnification,
  enableAnimation,
  trashCount = 0,
}: DockItemProps) {
  const manifest = getAppManifest(appId);
  const windows = useWindowStore((s) => s.windows);
  const zOrder = useWindowStore((s) => s.zOrder);
  const activeWindowId = useWindowStore((s) => s.activeWindowId);
  const openWindow = useWindowStore((s) => s.openWindow);
  const focusWindow = useWindowStore((s) => s.focusWindow);
  const minimizeWindow = useWindowStore((s) => s.minimizeWindow);
  const closeWindow = useWindowStore((s) => s.closeWindow);

  const togglePinnedApp = useSettingsStore((s) => s.togglePinnedApp);
  const movePinnedApp = useSettingsStore((s) => s.movePinnedApp);
  const pinnedApps = useSettingsStore((s) => s.pinnedApps);
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);
  const openContextMenu = useDesktopStore((s) => s.openContextMenu);

  const appWindows = zOrder
    .map((id) => windows[id])
    .filter((w): w is NonNullable<typeof w> => Boolean(w && w.appId === appId));

  const isRunning = appWindows.length > 0;
  const hasMinimized = appWindows.some((w) => w.isMinimized);
  const activeWin = appWindows.find((w) => w.id === activeWindowId && !w.isMinimized);
  const isVertical = !isMobile && dockPosition !== 'bottom';
  const isTrash = appId === 'recycle-bin';
  const trashHasItems = isTrash && trashCount > 0;

  const handleClick = (): void => {
    if (!isRunning) {
      openWindow(appId);
      return;
    }
    const minimizedWin = appWindows.find((w) => w.isMinimized);
    if (minimizedWin) {
      focusWindow(minimizedWin.id);
      return;
    }
    if (activeWin) {
      minimizeWindow(activeWin.id);
      return;
    }
    const topAppWin = appWindows[appWindows.length - 1];
    if (topAppWin) {
      focusWindow(topAppWin.id);
    }
  };

  const showDockMenu = (x: number, y: number): void => {
    const pinnedIndex = pinnedApps.indexOf(appId);
    openContextMenu({
      x,
      y,
      ariaLabel: `${manifest.title} Dock menyusi`,
      items: [
        {
          id: 'dock-open',
          label: isRunning && !manifest.singleton ? 'Yangi oyna ochish' : 'Ochish',
          onSelect: () => openWindow(appId),
        },
        ...appWindows.map((w, idx) => ({
          id: `dock-focus-${w.id}`,
          label:
            appWindows.length > 1
              ? `${w.title} #${idx + 1} ${w.isMinimized ? '(Minimallashtirilgan)' : ''}`
              : w.isMinimized
                ? 'Oynani tiklash'
                : 'Oldinga chiqarish',
          onSelect: () => focusWindow(w.id),
        })),
        ...(isPinned && appId !== 'recycle-bin'
          ? [
              {
                id: 'dock-move-left',
                label: isVertical ? 'Yuqoriga surish' : 'Chapga surish',
                dividerBefore: true,
                disabled: pinnedIndex <= 0,
                onSelect: () => movePinnedApp(appId, -1),
              },
              {
                id: 'dock-move-right',
                label: isVertical ? 'Pastga surish' : 'O‘ngga surish',
                disabled: pinnedIndex === -1 || pinnedIndex >= pinnedApps.length - 1,
                onSelect: () => movePinnedApp(appId, 1),
              },
            ]
          : []),
        ...(appId !== 'recycle-bin'
          ? [
              {
                id: 'dock-toggle-pin',
                label: isPinned ? 'Dock’dan olib tashlash' : 'Dock’ga mahkamlash',
                dividerBefore: !isPinned,
                onSelect: () => togglePinnedApp(appId),
              },
            ]
          : []),
        ...(isRunning
          ? [
              {
                id: 'dock-close-all',
                label: 'Yopish',
                destructive: true,
                dividerBefore: true,
                onSelect: () => {
                  for (const w of appWindows) {
                    closeWindow(w.id);
                  }
                },
              },
            ]
          : []),
      ],
    });
  };

  const longPressHandlers = useLongPress({
    onLongPress: (x, y) => showDockMenu(x, y),
  });

  const allowHoverMotion = !isMobile && !reduceMotion && enableAnimation && enableMagnification;
  const hoverMotion = allowHoverMotion
    ? dockPosition === 'left'
      ? { x: 5, scale: 1.12 }
      : dockPosition === 'right'
        ? { x: -5, scale: 1.12 }
        : { y: -5, scale: 1.12 }
    : undefined;

  return (
    <motion.button
      type="button"
      data-testid={`dock-item-${appId}`}
      data-trash-empty={isTrash ? (trashHasItems ? 'false' : 'true') : undefined}
      data-trash-count={isTrash ? trashCount : undefined}
      aria-label={`${manifest.title}${isTrash ? (trashHasItems ? ` (${trashCount} ta element)` : ' (bo‘sh)') : ''}${
        isRunning ? (hasMinimized ? ' (minimallashtirilgan)' : ' (ochiq)') : ''
      }`}
      title={isTrash && trashHasItems ? `${manifest.title} (${trashCount})` : manifest.title}
      onClick={handleClick}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        showDockMenu(e.clientX, e.clientY - 120);
      }}
      {...longPressHandlers}
      whileHover={hoverMotion}
      whileTap={reduceMotion || !enableAnimation ? undefined : { scale: 0.94 }}
      transition={enableAnimation && !reduceMotion ? { type: 'spring', stiffness: 420, damping: 26 } : { duration: 0 }}
      className={`relative flex items-center justify-center rounded-xl p-1 cursor-pointer focus-visible:outline-none ${
        isVertical ? 'flex-row gap-1' : 'flex-col'
      }`}
    >
      <div className="relative">
        <AppIcon appId={appId} size={isMobile ? 'sm' : dockSize} />
        {hasMinimized && (
          <span
            aria-hidden="true"
            title="Minimallashtirilgan oyna"
            className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full border border-white/80 bg-[#f59e0b]"
          />
        )}
        {trashHasItems && (
          <span
            data-testid="dock-trash-badge"
            aria-hidden="true"
            className="absolute -top-1 -right-1 flex min-w-4 h-4 items-center justify-center rounded-full px-1 text-[9px] font-bold text-white shadow"
            style={{ backgroundColor: 'var(--nx-accent)' }}
          >
            {trashCount > 99 ? '99+' : trashCount}
          </span>
        )}
      </div>
      <span
        aria-hidden="true"
        className={`h-1 w-1 rounded-full transition-opacity ${isVertical ? '' : 'mt-1'}`}
        style={{
          opacity: isRunning ? 1 : 0,
          backgroundColor: activeWin ? 'var(--nx-accent)' : 'var(--nx-text-secondary)',
        }}
      />
    </motion.button>
  );
}

export function Dock() {
  const viewportMode = useViewportMode();
  const isMobile = viewportMode === 'mobile';

  const pinnedApps = useSettingsStore((s) => s.pinnedApps);
  const dockSize = useSettingsStore((s) => s.dockSize);
  const dockPosition = useSettingsStore((s) => s.dockPosition ?? 'bottom');
  const dockAutoHide = useSettingsStore((s) => s.dockAutoHide);
  const dockMagnification = useSettingsStore((s) => s.dockMagnification ?? true);
  const dockAnimation = useSettingsStore((s) => s.dockAnimation ?? true);

  const windows = useWindowStore((s) => s.windows);
  const openCount = useWindowStore((s) => s.zOrder.length);
  const setMobileSwitcherOpen = useWindowStore((s) => s.setMobileSwitcherOpen);

  const [trashCount, setTrashCount] = useState(0);
  const [dockHovered, setDockHovered] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let sub: { unsubscribe: () => void } | null = null;
    void seedDatabase()
      .then(() => {
        if (cancelled) return;
        sub = liveQuery(() => vfsService.listTrash()).subscribe({
          next: (items) => setTrashCount(items.length),
          error: () => {
            // Non-fatal
          },
        });
      })
      .catch(() => {
        // Non-fatal
      });

    return () => {
      cancelled = true;
      sub?.unsubscribe();
    };
  }, []);

  const effectivePosition: 'bottom' | 'left' | 'right' = isMobile ? 'bottom' : dockPosition;
  const isVertical = effectivePosition !== 'bottom';
  const isAutoHidden = !isMobile && dockAutoHide && !dockHovered;

  // Separate Recycle Bin at the right/bottom end of Dock like macOS Trash
  const mainPinned = pinnedApps.filter((id) => id !== 'recycle-bin');
  const openUnpinned = Array.from(
    new Set(
      Object.values(windows)
        .map((w) => w.appId)
        .filter((id) => id !== 'recycle-bin' && !mainPinned.includes(id))
    )
  );

  const visibleMainApps = isMobile ? mainPinned.slice(0, 4) : [...mainPinned, ...openUnpinned];

  const positionClass =
    effectivePosition === 'left'
      ? 'left-2.5 top-1/2 -translate-y-1/2 max-h-[calc(100vh-56px)]'
      : effectivePosition === 'right'
        ? 'right-2.5 top-1/2 -translate-y-1/2 max-h-[calc(100vh-56px)]'
        : 'bottom-2.5 left-1/2 -translate-x-1/2 max-w-[calc(100vw-16px)]';

  const autoHideTransform = isAutoHidden
    ? effectivePosition === 'left'
      ? '-translate-x-[calc(100%+12px)] opacity-0'
      : effectivePosition === 'right'
        ? 'translate-x-[calc(100%+12px)] opacity-0'
        : 'translate-y-[calc(100%+14px)] opacity-0'
    : 'translate-x-0 translate-y-0 opacity-100';

  return (
    <>
      {!isMobile && dockAutoHide && (
        <div
          aria-hidden="true"
          data-testid="dock-autohide-sensor"
          onMouseEnter={() => setDockHovered(true)}
          className={
            effectivePosition === 'left'
              ? 'fixed left-0 top-10 bottom-0 z-[149] w-3'
              : effectivePosition === 'right'
                ? 'fixed right-0 top-10 bottom-0 z-[149] w-3'
                : 'fixed bottom-0 left-0 right-0 z-[149] h-3'
          }
        />
      )}
      <nav
        aria-label="Nexus OS Dock"
        data-testid="nexus-dock"
        data-dock-size={dockSize}
        data-dock-position={effectivePosition}
        data-auto-hide={dockAutoHide ? 'true' : 'false'}
        data-dock-hidden={isAutoHidden ? 'true' : 'false'}
        onMouseEnter={() => setDockHovered(true)}
        onMouseLeave={() => setDockHovered(false)}
        onFocus={() => setDockHovered(true)}
        onBlur={() => setDockHovered(false)}
        className={`fixed z-[150] transition-all duration-200 ${positionClass}`}
      >
        <div
          className={`nx-shell-surface flex items-center gap-1.5 rounded-[18px] border transition-all duration-200 ${
            isVertical ? 'flex-col px-1.5 py-2.5' : 'flex-row px-2.5 py-1.5'
          } ${autoHideTransform}`}
          style={{
            borderColor: 'var(--nx-border-subtle)',
            boxShadow: 'var(--nx-shadow-popover)',
          }}
        >
          {visibleMainApps.map((appId) => (
            <DockItem
              key={appId}
              appId={appId}
              isPinned={mainPinned.some((id) => id === appId)}
              isMobile={isMobile}
              dockSize={dockSize}
              dockPosition={effectivePosition}
              enableMagnification={dockMagnification}
              enableAnimation={dockAnimation}
            />
          ))}

          <div
            aria-hidden="true"
            className={isVertical ? 'my-1 h-px w-7 shrink-0' : 'mx-1 h-7 w-px shrink-0'}
            style={{ backgroundColor: 'var(--nx-border-strong)' }}
          />

          {isMobile ? (
            <button
              type="button"
              aria-label="Ilovalar almashinuvchisi"
              onClick={() => setMobileSwitcherOpen(true)}
              className="flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--nx-bg-subtle)', color: 'var(--nx-text-primary)' }}
            >
              <Layers size={15} aria-hidden="true" />
              <span>{openCount}</span>
            </button>
          ) : (
            <DockItem
              appId="recycle-bin"
              isPinned={true}
              isMobile={false}
              dockSize={dockSize}
              dockPosition={effectivePosition}
              enableMagnification={dockMagnification}
              enableAnimation={dockAnimation}
              trashCount={trashCount}
            />
          )}
        </div>
      </nav>
    </>
  );
}
