import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  AccentColorId,
  DesktopIconSize,
  DesktopSortBy,
  DockPosition,
  DockSize,
  SettingsSnapshot,
  ThemeMode,
} from '@/core/types/system.types';
import { getPinnedDefaultAppIds } from '@/core/registry/appRegistry';
import type { AppId } from '@/core/types/app.types';

export const SETTINGS_STORAGE_KEY = 'nexus-os:settings:v1';

export function createDefaultSettingsSnapshot(): SettingsSnapshot {
  return {
    theme: 'dark',
    wallpaperId: 'nebula-slate',
    accentColor: 'blue',
    dockSize: 'md',
    dockPosition: 'bottom',
    dockAutoHide: false,
    dockMagnification: true,
    dockAnimation: true,
    showDesktopIcons: true,
    desktopIconSize: 'md',
    desktopSortBy: 'manual',
    reduceMotion: false,
    dndMode: false,
    remindersEnabled: true,
    pinnedApps: getPinnedDefaultAppIds(),
  };
}

interface SettingsStoreState extends SettingsSnapshot {
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setWallpaperId: (wallpaperId: string) => void;
  setAccentColor: (accentColor: AccentColorId) => void;
  setDockSize: (dockSize: DockSize) => void;
  setDockPosition: (dockPosition: DockPosition) => void;
  setDockAutoHide: (dockAutoHide: boolean) => void;
  setDockMagnification: (dockMagnification: boolean) => void;
  setDockAnimation: (dockAnimation: boolean) => void;
  setShowDesktopIcons: (showDesktopIcons: boolean) => void;
  setDesktopIconSize: (desktopIconSize: DesktopIconSize) => void;
  setDesktopSortBy: (desktopSortBy: DesktopSortBy) => void;
  setReduceMotion: (reduceMotion: boolean) => void;
  setDndMode: (dndMode: boolean) => void;
  setRemindersEnabled: (remindersEnabled: boolean) => void;
  setPinnedApps: (pinnedApps: AppId[]) => void;
  togglePinnedApp: (appId: AppId) => void;
  movePinnedApp: (appId: AppId, direction: -1 | 1) => void;
  getSnapshot: () => SettingsSnapshot;
  applySnapshot: (snapshot: SettingsSnapshot) => void;
  resetToDefaults: () => void;
}

export const useSettingsStore = create<SettingsStoreState>()(
  persist(
    (set, get) => ({
      ...createDefaultSettingsSnapshot(),

      setTheme: (theme) => set({ theme }),
      toggleTheme: () =>
        set((state) => ({
          theme: state.theme === 'dark' ? 'light' : 'dark',
        })),
      setWallpaperId: (wallpaperId) => set({ wallpaperId }),
      setAccentColor: (accentColor) => set({ accentColor }),
      setDockSize: (dockSize) => set({ dockSize }),
      setDockPosition: (dockPosition) => set({ dockPosition }),
      setDockAutoHide: (dockAutoHide) => set({ dockAutoHide }),
      setDockMagnification: (dockMagnification) => set({ dockMagnification }),
      setDockAnimation: (dockAnimation) => set({ dockAnimation }),
      setShowDesktopIcons: (showDesktopIcons) => set({ showDesktopIcons }),
      setDesktopIconSize: (desktopIconSize) => set({ desktopIconSize }),
      setDesktopSortBy: (desktopSortBy) => set({ desktopSortBy }),
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
      setDndMode: (dndMode) => set({ dndMode }),
      setRemindersEnabled: (remindersEnabled) => set({ remindersEnabled }),
      setPinnedApps: (pinnedApps) => set({ pinnedApps }),
      togglePinnedApp: (appId) =>
        set((state) => {
          const exists = state.pinnedApps.includes(appId);
          return {
            pinnedApps: exists
              ? state.pinnedApps.filter((id) => id !== appId)
              : [...state.pinnedApps, appId],
          };
        }),
      movePinnedApp: (appId, direction) =>
        set((state) => {
          const idx = state.pinnedApps.indexOf(appId);
          if (idx === -1) return state;
          const targetIdx = idx + direction;
          if (targetIdx < 0 || targetIdx >= state.pinnedApps.length) return state;
          const next = [...state.pinnedApps];
          const [item] = next.splice(idx, 1);
          if (!item) return state;
          next.splice(targetIdx, 0, item);
          return { pinnedApps: next };
        }),

      getSnapshot: (): SettingsSnapshot => {
        const state = get();
        return {
          theme: state.theme,
          wallpaperId: state.wallpaperId,
          accentColor: state.accentColor,
          dockSize: state.dockSize,
          dockPosition: state.dockPosition ?? 'bottom',
          dockAutoHide: state.dockAutoHide,
          dockMagnification: state.dockMagnification ?? true,
          dockAnimation: state.dockAnimation ?? true,
          showDesktopIcons: state.showDesktopIcons ?? true,
          desktopIconSize: state.desktopIconSize ?? 'md',
          desktopSortBy: state.desktopSortBy ?? 'manual',
          reduceMotion: state.reduceMotion,
          dndMode: state.dndMode,
          remindersEnabled: state.remindersEnabled ?? true,
          pinnedApps: [...state.pinnedApps],
        };
      },

      applySnapshot: (snapshot) =>
        set({
          ...createDefaultSettingsSnapshot(),
          ...snapshot,
          pinnedApps: [...snapshot.pinnedApps],
        }),

      resetToDefaults: () => set(createDefaultSettingsSnapshot()),
    }),
    {
      name: SETTINGS_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state): SettingsSnapshot => ({
        theme: state.theme,
        wallpaperId: state.wallpaperId,
        accentColor: state.accentColor,
        dockSize: state.dockSize,
        dockPosition: state.dockPosition ?? 'bottom',
        dockAutoHide: state.dockAutoHide,
        dockMagnification: state.dockMagnification ?? true,
        dockAnimation: state.dockAnimation ?? true,
        showDesktopIcons: state.showDesktopIcons ?? true,
        desktopIconSize: state.desktopIconSize ?? 'md',
        desktopSortBy: state.desktopSortBy ?? 'manual',
        reduceMotion: state.reduceMotion,
        dndMode: state.dndMode,
        remindersEnabled: state.remindersEnabled ?? true,
        pinnedApps: state.pinnedApps,
      }),
    }
  )
);
