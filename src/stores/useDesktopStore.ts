import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface ContextMenuItem {
  id: string;
  label: string;
  shortcutHint?: string;
  destructive?: boolean;
  disabled?: boolean;
  dividerBefore?: boolean;
  onSelect: () => void | Promise<void>;
}

export interface ContextMenuState {
  x: number;
  y: number;
  items: ContextMenuItem[];
  ariaLabel: string;
}

export interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
}

export interface IconPosition {
  x: number;
  y: number;
}

interface DesktopStoreState {
  selectedNodeIds: string[];
  iconPositions: Record<string, IconPosition>;
  contextMenu: ContextMenuState | null;
  confirmDialog: ConfirmDialogState | null;
  openMenuBarDropdown: string | null;

  setSelectedNodeIds: (ids: string[]) => void;
  toggleSelectedNode: (id: string) => void;
  setIconPosition: (nodeId: string, pos: IconPosition) => void;
  autoArrangeIcons: (nodeIds: string[]) => void;
  openContextMenu: (menu: ContextMenuState) => void;
  closeContextMenu: () => void;
  openConfirmDialog: (dialog: ConfirmDialogState) => void;
  closeConfirmDialog: () => void;
  setOpenMenuBarDropdown: (name: string | null) => void;
}

export const DESKTOP_ICON_POSITIONS_KEY = 'nexus-os:desktop-icons:v1';

export const useDesktopStore = create<DesktopStoreState>()(
  persist(
    (set) => ({
      selectedNodeIds: [],
      iconPositions: {},
      contextMenu: null,
      confirmDialog: null,
      openMenuBarDropdown: null,

      setSelectedNodeIds: (selectedNodeIds) => set({ selectedNodeIds }),

      toggleSelectedNode: (id) =>
        set((state) => ({
          selectedNodeIds: state.selectedNodeIds.includes(id)
            ? state.selectedNodeIds.filter((item) => item !== id)
            : [...state.selectedNodeIds, id],
        })),

      setIconPosition: (nodeId, pos) =>
        set((state) => ({
          iconPositions: {
            ...state.iconPositions,
            [nodeId]: pos,
          },
        })),

      autoArrangeIcons: (nodeIds) =>
        set(() => {
          const arranged: Record<string, IconPosition> = {};
          const colHeight = 104;
          const colWidth = 96;
          const maxRows = Math.max(
            3,
            typeof window === 'undefined' ? 6 : Math.floor((window.innerHeight - 150) / colHeight)
          );
          nodeIds.forEach((id, index) => {
            const col = Math.floor(index / maxRows);
            const row = index % maxRows;
            arranged[id] = {
              x: 20 + col * colWidth,
              y: 20 + row * colHeight,
            };
          });
          return { iconPositions: arranged };
        }),

      openContextMenu: (contextMenu) => set({ contextMenu, openMenuBarDropdown: null }),
      closeContextMenu: () => set({ contextMenu: null }),
      openConfirmDialog: (confirmDialog) => set({ confirmDialog, contextMenu: null }),
      closeConfirmDialog: () => set({ confirmDialog: null }),
      setOpenMenuBarDropdown: (openMenuBarDropdown) => set({ openMenuBarDropdown }),
    }),
    {
      name: DESKTOP_ICON_POSITIONS_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        iconPositions: state.iconPositions,
      }),
    }
  )
);
