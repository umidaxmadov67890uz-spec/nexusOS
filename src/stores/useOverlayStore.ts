import { create } from 'zustand';
import { useDesktopStore } from './useDesktopStore';

export type ActiveSystemOverlay = 'none' | 'global-search' | 'command-palette';

interface OverlayStoreState {
  activeOverlay: ActiveSystemOverlay;
  initialSearchQuery: string;
  openGlobalSearch: (initialQuery?: string) => void;
  openCommandPalette: () => void;
  closeOverlays: () => void;
}

export const useOverlayStore = create<OverlayStoreState>((set) => ({
  activeOverlay: 'none',
  initialSearchQuery: '',

  openGlobalSearch: (initialQuery = '') => {
    const desktop = useDesktopStore.getState();
    desktop.closeContextMenu();
    desktop.setOpenMenuBarDropdown(null);
    set({ activeOverlay: 'global-search', initialSearchQuery: initialQuery });
  },

  openCommandPalette: () => {
    const desktop = useDesktopStore.getState();
    desktop.closeContextMenu();
    desktop.setOpenMenuBarDropdown(null);
    set({ activeOverlay: 'command-palette', initialSearchQuery: '' });
  },

  closeOverlays: () => set({ activeOverlay: 'none', initialSearchQuery: '' }),
}));
