import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { motion } from 'framer-motion';
import { Layers, Minus, MoreHorizontal, Square, X } from 'lucide-react';
import type { ViewportMode, WindowSnapSide, WindowState } from '@/core/types/window.types';
import { getAppManifest } from '@/core/registry/appRegistry';
import { WindowErrorBoundary } from '@/core/errors/WindowErrorBoundary';
import { MENU_BAR_HEIGHT, useWindowStore } from '@/stores/useWindowStore';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { AppIcon } from '@/shell/shared/AppIcon';
import { WindowContent } from './WindowContent';

interface WindowFrameProps {
  win: WindowState;
  isActive: boolean;
  viewportMode: ViewportMode;
}

type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

const RESIZE_HANDLES: Array<{ dir: ResizeDirection; className: string; cursor: string }> = [
  { dir: 'n', className: 'top-0 left-3 right-3 h-1.5', cursor: 'ns-resize' },
  { dir: 's', className: 'bottom-0 left-3 right-3 h-1.5', cursor: 'ns-resize' },
  { dir: 'e', className: 'top-3 bottom-3 right-0 w-1.5', cursor: 'ew-resize' },
  { dir: 'w', className: 'top-3 bottom-3 left-0 w-1.5', cursor: 'ew-resize' },
  { dir: 'nw', className: 'top-0 left-0 h-3 w-3', cursor: 'nwse-resize' },
  { dir: 'ne', className: 'top-0 right-0 h-3 w-3', cursor: 'nesw-resize' },
  { dir: 'sw', className: 'bottom-0 left-0 h-3 w-3', cursor: 'nesw-resize' },
  { dir: 'se', className: 'bottom-0 right-0 h-3 w-3', cursor: 'nwse-resize' },
];

const WINDOW_VARIANTS = {
  visible: { opacity: 1, scale: 1, pointerEvents: 'auto' as const },
  hidden: { opacity: 0, scale: 0.94, pointerEvents: 'none' as const },
};

export function WindowFrame({ win, isActive, viewportMode }: WindowFrameProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  const focusWindow = useWindowStore((s) => s.focusWindow);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const minimizeWindow = useWindowStore((s) => s.minimizeWindow);
  const toggleMaximizeWindow = useWindowStore((s) => s.toggleMaximizeWindow);
  const snapWindow = useWindowStore((s) => s.snapWindow);
  const updateWindowBounds = useWindowStore((s) => s.updateWindowBounds);
  const setSnapPreview = useWindowStore((s) => s.setSnapPreview);
  const setMobileSwitcherOpen = useWindowStore((s) => s.setMobileSwitcherOpen);
  const openCount = useWindowStore((s) => s.zOrder.length);

  const openContextMenu = useDesktopStore((s) => s.openContextMenu);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);

  const manifest = getAppManifest(win.appId);
  const isMobile = viewportMode === 'mobile';

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const openWindowActionMenu = (x: number, y: number): void => {
    openContextMenu({
      x,
      y,
      ariaLabel: `${win.title} oyna menyusi`,
      items: [
        {
          id: 'win-minimize',
          label: 'Minimallashtirish',
          shortcutHint: 'Ctrl+M',
          onSelect: () => minimizeWindow(win.id),
        },
        ...(!isMobile
          ? [
              {
                id: 'win-maximize',
                label: win.snapSide === 'maximized' ? 'Asl o‘lchamga qaytarish' : 'Kattalashtirish',
                onSelect: () => toggleMaximizeWindow(win.id),
              },
              {
                id: 'win-snap-left',
                label: 'Chapga mahkamlash (Snap)',
                onSelect: () => snapWindow(win.id, 'left'),
              },
              {
                id: 'win-snap-right',
                label: 'O‘ngga mahkamlash (Snap)',
                onSelect: () => snapWindow(win.id, 'right'),
              },
            ]
          : []),
        {
          id: 'win-theme',
          label: 'Dark / Light rejim',
          dividerBefore: true,
          onSelect: () => toggleTheme(),
        },
        {
          id: 'win-close',
          label: 'Oynani yopish',
          shortcutHint: 'Ctrl+W',
          destructive: true,
          dividerBefore: true,
          onSelect: () => closeWindow(win.id),
        },
      ],
    });
  };

  // 60 FPS Pointer Drag (Desktop & Tablet only)
  const handleTitlePointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (isMobile || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();

    if (!isActive) {
      focusWindow(win.id);
    }
    const el = frameRef.current;
    if (!el) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const originX = win.bounds.x;
    const originY = win.bounds.y;
    let latestDx = 0;
    let latestDy = 0;
    let currentSnap: WindowSnapSide = 'none';

    const onMove = (moveEvt: PointerEvent): void => {
      const rawDx = moveEvt.clientX - startX;
      const rawDy = moveEvt.clientY - startY;

      // Keep title bar reachable below Menu Bar
      const clampedY = Math.max(MENU_BAR_HEIGHT, originY + rawDy);
      latestDx = rawDx;
      latestDy = clampedY - originY;

      let nextSnap: WindowSnapSide = 'none';
      if (moveEvt.clientX <= 16) {
        nextSnap = 'left';
      } else if (moveEvt.clientX >= window.innerWidth - 16) {
        nextSnap = 'right';
      } else if (moveEvt.clientY <= MENU_BAR_HEIGHT + 8) {
        nextSnap = 'maximized';
      }

      if (nextSnap !== currentSnap) {
        currentSnap = nextSnap;
        setSnapPreview(nextSnap);
      }

      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null;
          if (frameRef.current) {
            frameRef.current.style.transform = `translate3d(${latestDx}px, ${latestDy}px, 0)`;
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

      if (frameRef.current) {
        frameRef.current.style.transform = '';
      }

      setSnapPreview('none');

      if (currentSnap !== 'none') {
        snapWindow(win.id, currentSnap);
      } else if (latestDx !== 0 || latestDy !== 0) {
        updateWindowBounds(win.id, {
          ...win.bounds,
          x: originX + latestDx,
          y: originY + latestDy,
        });
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // 60 FPS 8-Direction Resize (Desktop & Tablet only)
  const handleResizePointerDown = (
    dir: ResizeDirection,
    e: ReactPointerEvent<HTMLDivElement>
  ): void => {
    if (isMobile || e.button !== 0) return;
    e.stopPropagation();
    focusWindow(win.id);

    const startX = e.clientX;
    const startY = e.clientY;
    const startBounds = { ...win.bounds };
    const minW = Math.min(manifest.minSize.width, window.innerWidth - 16);
    const minH = Math.min(manifest.minSize.height, window.innerHeight - MENU_BAR_HEIGHT - 24);
    let nextBounds = { ...startBounds };

    const onMove = (moveEvt: PointerEvent): void => {
      const dx = moveEvt.clientX - startX;
      const dy = moveEvt.clientY - startY;

      let { x, y, width, height } = startBounds;

      if (dir.includes('e')) {
        width = Math.max(minW, Math.min(startBounds.width + dx, window.innerWidth - x));
      }
      if (dir.includes('s')) {
        height = Math.max(minH, Math.min(startBounds.height + dy, window.innerHeight - y - 4));
      }
      if (dir.includes('w')) {
        const proposedWidth = startBounds.width - dx;
        if (proposedWidth >= minW) {
          const clampedX = Math.max(0, startBounds.x + dx);
          width = startBounds.x + startBounds.width - clampedX;
          x = clampedX;
        } else {
          width = minW;
          x = startBounds.x + startBounds.width - minW;
        }
      }
      if (dir.includes('n')) {
        const proposedHeight = startBounds.height - dy;
        if (proposedHeight >= minH) {
          const clampedY = Math.max(MENU_BAR_HEIGHT, startBounds.y + dy);
          height = startBounds.y + startBounds.height - clampedY;
          y = clampedY;
        } else {
          height = minH;
          y = startBounds.y + startBounds.height - minH;
        }
      }

      nextBounds = { x, y, width, height };

      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null;
          if (frameRef.current) {
            frameRef.current.style.left = `${nextBounds.x}px`;
            frameRef.current.style.top = `${nextBounds.y}px`;
            frameRef.current.style.width = `${nextBounds.width}px`;
            frameRef.current.style.height = `${nextBounds.height}px`;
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

      updateWindowBounds(win.id, nextBounds);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Keep mounted when minimized so component state survives; hide cleanly without blocking pointer events.
  const isHidden = win.isMinimized || (isMobile && !isActive);

  const framePositionStyle: React.CSSProperties = isMobile
    ? {
        left: 8,
        top: 42,
        width: 'calc(100vw - 16px)',
        height: 'calc(100vh - 114px)',
        zIndex: win.zIndex,
      }
    : {
        left: win.bounds.x,
        top: win.bounds.y,
        width: win.bounds.width,
        height: win.bounds.height,
        zIndex: win.zIndex,
      };

  return (
    <motion.div
      ref={frameRef}
      role="dialog"
      aria-label={win.title}
      aria-hidden={isHidden}
      data-testid={`window-${win.appId}`}
      data-window-id={win.id}
      data-active={isActive ? 'true' : 'false'}
      data-minimized={win.isMinimized ? 'true' : 'false'}
      data-snap={win.snapSide}
      initial={{ opacity: 0, scale: 0.96 }}
      variants={WINDOW_VARIANTS}
      animate={isHidden ? 'hidden' : 'visible'}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      onPointerDownCapture={() => {
        if (!isActive && !isHidden) {
          focusWindow(win.id);
        }
      }}
      className="fixed flex flex-col overflow-hidden"
      style={{
        ...framePositionStyle,
        borderRadius: isMobile ? 16 : 14,
        backgroundColor: 'var(--nx-bg-window)',
        boxShadow: isActive ? 'var(--nx-shadow-window-active)' : 'var(--nx-shadow-window)',
        visibility: isHidden ? 'hidden' : 'visible',
      }}
    >
      {/* Window Title Bar */}
      <div
        data-window-drag-handle
        onPointerDown={handleTitlePointerDown}
        onDoubleClick={(e) => {
          if (isMobile) return;
          if ((e.target as HTMLElement).closest('button')) return;
          toggleMaximizeWindow(win.id);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          openWindowActionMenu(e.clientX, e.clientY);
        }}
        className="flex h-10 shrink-0 select-none items-center justify-between border-b px-3"
        style={{
          backgroundColor: 'var(--nx-bg-window-header)',
          borderColor: 'var(--nx-border-subtle)',
          cursor: isMobile ? 'default' : 'grab',
          touchAction: 'none',
        }}
      >
        {/* Left Controls */}
        <div className="flex items-center gap-2">
          {!isMobile ? (
            <div className="group flex items-center gap-1.5">
              <button
                type="button"
                aria-label={`${win.title} oynasini yopish`}
                onClick={() => closeWindow(win.id)}
                className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#ef4444] text-white/0 group-hover:text-black/80 transition-colors cursor-pointer"
              >
                <X size={9} strokeWidth={3} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`${win.title} oynasini minimallashtirish`}
                onClick={() => minimizeWindow(win.id)}
                className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#f59e0b] text-white/0 group-hover:text-black/80 transition-colors cursor-pointer"
              >
                <Minus size={9} strokeWidth={3} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`${win.title} oynasini kattalashtirish`}
                onClick={() => toggleMaximizeWindow(win.id)}
                className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#22c55e] text-white/0 group-hover:text-black/80 transition-colors cursor-pointer"
              >
                <Square size={7} strokeWidth={3} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              aria-label="Ochiq ilovalar almashinuvchisi"
              onClick={() => setMobileSwitcherOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--nx-bg-subtle)', color: 'var(--nx-text-primary)' }}
            >
              <Layers size={13} aria-hidden="true" />
              <span>{openCount}</span>
            </button>
          )}
        </div>

        {/* Center Title */}
        <div className="flex min-w-0 items-center gap-2 px-2">
          <AppIcon appId={win.appId} size="xs" />
          <span className="truncate text-xs font-semibold" style={{ color: 'var(--nx-text-primary)' }}>
            {win.title}
          </span>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`${win.title} amallari`}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              openWindowActionMenu(rect.right - 160, rect.bottom + 6);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-md transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
            style={{ color: 'var(--nx-text-secondary)' }}
          >
            <MoreHorizontal size={15} aria-hidden="true" />
          </button>
          {isMobile && (
            <button
              type="button"
              aria-label={`${win.title} oynasini yopish`}
              onClick={() => closeWindow(win.id)}
              className="flex h-7 w-7 items-center justify-center rounded-md transition-colors cursor-pointer"
              style={{ color: 'var(--nx-text-secondary)' }}
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Isolated App Body */}
      <div className="relative flex-1 overflow-hidden">
        <WindowErrorBoundary appTitle={win.title} onCloseWindow={() => closeWindow(win.id)}>
          <WindowContent win={win} />
        </WindowErrorBoundary>
      </div>

      {/* 8-Direction Resize Handles (Desktop & Tablet only) */}
      {!isMobile &&
        win.snapSide !== 'maximized' &&
        RESIZE_HANDLES.map((handle) => (
          <div
            key={handle.dir}
            data-resize-handle={handle.dir}
            onPointerDown={(e) => handleResizePointerDown(handle.dir, e)}
            className={`absolute z-20 ${handle.className}`}
            style={{ cursor: handle.cursor, touchAction: 'none' }}
          />
        ))}
    </motion.div>
  );
}
