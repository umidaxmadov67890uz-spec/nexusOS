import { create } from 'zustand';
import type { AppId, AppLaunchParams } from '@/core/types/app.types';
import type { WindowBounds, WindowSnapSide, WindowState } from '@/core/types/window.types';
import { getAppManifest } from '@/core/registry/appRegistry';

export const MENU_BAR_HEIGHT = 32;
export const DOCK_BOTTOM_CLEARANCE = 84;
const BASE_Z_INDEX = 100;

function getViewportSize(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 800 };
  }
  return { width: window.innerWidth, height: window.innerHeight };
}

export function clampBoundsToViewport(
  bounds: WindowBounds,
  minSize: { width: number; height: number },
  vpWidth: number,
  vpHeight: number
): WindowBounds {
  const maxWidth = Math.max(260, vpWidth - 16);
  const maxHeight = Math.max(220, vpHeight - MENU_BAR_HEIGHT - 24);
  const width = Math.min(Math.max(bounds.width, Math.min(minSize.width, maxWidth)), maxWidth);
  const height = Math.min(Math.max(bounds.height, Math.min(minSize.height, maxHeight)), maxHeight);
  const maxX = Math.max(0, vpWidth - width);
  const maxY = Math.max(MENU_BAR_HEIGHT, vpHeight - height - 8);

  return {
    x: Math.min(Math.max(0, bounds.x), maxX),
    y: Math.min(Math.max(MENU_BAR_HEIGHT, bounds.y), maxY),
    width,
    height,
  };
}

function computeSnappedBounds(
  side: Exclude<WindowSnapSide, 'none'>,
  vpWidth: number,
  vpHeight: number
): WindowBounds {
  const usableHeight = Math.max(260, vpHeight - MENU_BAR_HEIGHT - DOCK_BOTTOM_CLEARANCE);
  if (side === 'maximized') {
    return {
      x: 8,
      y: MENU_BAR_HEIGHT + 6,
      width: Math.max(300, vpWidth - 16),
      height: usableHeight,
    };
  }
  const halfWidth = Math.max(260, Math.floor((vpWidth - 20) / 2));
  return {
    x: side === 'left' ? 8 : vpWidth - halfWidth - 8,
    y: MENU_BAR_HEIGHT + 6,
    width: halfWidth,
    height: usableHeight,
  };
}

function rebuildZIndices(
  windows: Record<string, WindowState>,
  zOrder: string[]
): Record<string, WindowState> {
  const next: Record<string, WindowState> = { ...windows };
  zOrder.forEach((id, idx) => {
    const win = next[id];
    if (win) {
      next[id] = { ...win, zIndex: BASE_Z_INDEX + idx };
    }
  });
  return next;
}

interface WindowStoreState {
  windows: Record<string, WindowState>;
  zOrder: string[];
  activeWindowId: string | null;
  snapPreview: WindowSnapSide;
  mobileSwitcherOpen: boolean;

  openWindow: (appId: AppId, launchParams?: AppLaunchParams) => string;
  closeWindow: (windowId: string) => void;
  focusWindow: (windowId: string) => void;
  minimizeWindow: (windowId: string) => void;
  minimizeAllWindows: () => void;
  toggleMaximizeWindow: (windowId: string) => void;
  snapWindow: (windowId: string, side: Exclude<WindowSnapSide, 'none'>) => void;
  updateWindowBounds: (windowId: string, bounds: WindowBounds) => void;
  clampAllWindowsToViewport: (vpWidth: number, vpHeight: number) => void;
  cycleWindowFocus: () => void;
  setSnapPreview: (side: WindowSnapSide) => void;
  setMobileSwitcherOpen: (open: boolean) => void;
  resetWindows: () => void;
}

export const useWindowStore = create<WindowStoreState>((set, get) => ({
  windows: {},
  zOrder: [],
  activeWindowId: null,
  snapPreview: 'none',
  mobileSwitcherOpen: false,

  openWindow: (appId, launchParams) => {
    const state = get();
    const manifest = getAppManifest(appId);

    if (manifest.singleton) {
      const existing = Object.values(state.windows).find((w) => w.appId === appId);
      if (existing) {
        const nextZOrder = [...state.zOrder.filter((id) => id !== existing.id), existing.id];
        const nextWindows = rebuildZIndices(
          {
            ...state.windows,
            [existing.id]: {
              ...existing,
              isMinimized: false,
              launchParams: launchParams ?? existing.launchParams,
            },
          },
          nextZOrder
        );
        set({
          windows: nextWindows,
          zOrder: nextZOrder,
          activeWindowId: existing.id,
          mobileSwitcherOpen: false,
        });
        return existing.id;
      }
    }

    const { width: vpWidth, height: vpHeight } = getViewportSize();
    const openCount = state.zOrder.length;
    const cascade = (openCount % 7) * 28;
    const initialX = Math.max(16, Math.floor((vpWidth - manifest.defaultSize.width) / 2) + cascade - 40);
    const initialY = Math.max(
      MENU_BAR_HEIGHT + 16,
      Math.floor((vpHeight - DOCK_BOTTOM_CLEARANCE - manifest.defaultSize.height) / 2) + cascade - 30
    );

    const bounds = clampBoundsToViewport(
      {
        x: initialX,
        y: initialY,
        width: manifest.defaultSize.width,
        height: manifest.defaultSize.height,
      },
      manifest.minSize,
      vpWidth,
      vpHeight
    );

    const id = crypto.randomUUID();
    const newWindow: WindowState = {
      id,
      appId,
      title: manifest.title,
      bounds,
      restoreBounds: null,
      isMinimized: false,
      snapSide: 'none',
      zIndex: BASE_Z_INDEX + state.zOrder.length,
      openedAt: Date.now(),
      launchParams,
    };

    const nextZOrder = [...state.zOrder, id];
    const nextWindows = rebuildZIndices({ ...state.windows, [id]: newWindow }, nextZOrder);

    set({
      windows: nextWindows,
      zOrder: nextZOrder,
      activeWindowId: id,
      mobileSwitcherOpen: false,
    });
    return id;
  },

  closeWindow: (windowId) => {
    const state = get();
    if (!state.windows[windowId]) return;

    const restWindows = { ...state.windows };
    delete restWindows[windowId];
    const nextZOrder = state.zOrder.filter((id) => id !== windowId);
    const nextActive =
      [...nextZOrder].reverse().find((id) => !restWindows[id]?.isMinimized) ?? null;

    set({
      windows: rebuildZIndices(restWindows, nextZOrder),
      zOrder: nextZOrder,
      activeWindowId: nextActive,
    });
  },

  focusWindow: (windowId) => {
    const state = get();
    const win = state.windows[windowId];
    if (!win) return;

    const nextZOrder = [...state.zOrder.filter((id) => id !== windowId), windowId];
    const nextWindows = rebuildZIndices(
      {
        ...state.windows,
        [windowId]: { ...win, isMinimized: false },
      },
      nextZOrder
    );

    set({
      windows: nextWindows,
      zOrder: nextZOrder,
      activeWindowId: windowId,
      mobileSwitcherOpen: false,
    });
  },

  minimizeWindow: (windowId) => {
    const state = get();
    const win = state.windows[windowId];
    if (!win || win.isMinimized) return;

    const nextWindows = {
      ...state.windows,
      [windowId]: { ...win, isMinimized: true },
    };
    const nextActive =
      [...state.zOrder].reverse().find((id) => id !== windowId && !nextWindows[id]?.isMinimized) ??
      null;

    set({
      windows: nextWindows,
      activeWindowId: nextActive,
    });
  },

  minimizeAllWindows: () => {
    const state = get();
    const nextWindows: Record<string, WindowState> = {};
    for (const [id, win] of Object.entries(state.windows)) {
      nextWindows[id] = { ...win, isMinimized: true };
    }
    set({
      windows: nextWindows,
      activeWindowId: null,
    });
  },

  toggleMaximizeWindow: (windowId) => {
    const state = get();
    const win = state.windows[windowId];
    if (!win) return;

    const { width: vpWidth, height: vpHeight } = getViewportSize();

    if (win.snapSide === 'maximized' && win.restoreBounds) {
      const manifest = getAppManifest(win.appId);
      const restored = clampBoundsToViewport(win.restoreBounds, manifest.minSize, vpWidth, vpHeight);
      set({
        windows: {
          ...state.windows,
          [windowId]: {
            ...win,
            bounds: restored,
            restoreBounds: null,
            snapSide: 'none',
          },
        },
      });
      return;
    }

    const maxBounds = computeSnappedBounds('maximized', vpWidth, vpHeight);
    set({
      windows: {
        ...state.windows,
        [windowId]: {
          ...win,
          restoreBounds: win.restoreBounds ?? win.bounds,
          bounds: maxBounds,
          snapSide: 'maximized',
          isMinimized: false,
        },
      },
    });
  },

  snapWindow: (windowId, side) => {
    const state = get();
    const win = state.windows[windowId];
    if (!win) return;

    const { width: vpWidth, height: vpHeight } = getViewportSize();
    const snappedBounds = computeSnappedBounds(side, vpWidth, vpHeight);
    const nextZOrder = [...state.zOrder.filter((id) => id !== windowId), windowId];

    set({
      windows: rebuildZIndices(
        {
          ...state.windows,
          [windowId]: {
            ...win,
            restoreBounds: win.snapSide === 'none' ? win.bounds : win.restoreBounds,
            bounds: snappedBounds,
            snapSide: side,
            isMinimized: false,
          },
        },
        nextZOrder
      ),
      zOrder: nextZOrder,
      activeWindowId: windowId,
      snapPreview: 'none',
    });
  },

  updateWindowBounds: (windowId, bounds) => {
    const state = get();
    const win = state.windows[windowId];
    if (!win) return;

    const { width: vpWidth, height: vpHeight } = getViewportSize();
    const manifest = getAppManifest(win.appId);
    const clamped = clampBoundsToViewport(bounds, manifest.minSize, vpWidth, vpHeight);

    set({
      windows: {
        ...state.windows,
        [windowId]: {
          ...win,
          bounds: clamped,
          snapSide: 'none',
          restoreBounds: null,
        },
      },
    });
  },

  clampAllWindowsToViewport: (vpWidth, vpHeight) => {
    const state = get();
    const nextWindows: Record<string, WindowState> = {};
    for (const [id, win] of Object.entries(state.windows)) {
      const manifest = getAppManifest(win.appId);
      const nextBounds =
        win.snapSide !== 'none'
          ? computeSnappedBounds(win.snapSide, vpWidth, vpHeight)
          : clampBoundsToViewport(win.bounds, manifest.minSize, vpWidth, vpHeight);
      nextWindows[id] = { ...win, bounds: nextBounds };
    }
    set({ windows: nextWindows });
  },

  cycleWindowFocus: () => {
    const state = get();
    if (state.zOrder.length === 0) return;
    if (state.zOrder.length === 1) {
      const onlyId = state.zOrder[0];
      if (onlyId) get().focusWindow(onlyId);
      return;
    }

    // Bring bottom-most window (or previous window) to front cleanly
    const targetId = state.zOrder[0];
    if (targetId) {
      get().focusWindow(targetId);
    }
  },

  setSnapPreview: (snapPreview) => set({ snapPreview }),
  setMobileSwitcherOpen: (mobileSwitcherOpen) => set({ mobileSwitcherOpen }),
  resetWindows: () => set({ windows: {}, zOrder: [], activeWindowId: null, snapPreview: 'none' }),
}));
