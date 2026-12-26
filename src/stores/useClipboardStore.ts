import { create } from 'zustand';

export type ClipboardMode = 'copy' | 'cut';

export interface FileClipboardPayload {
  mode: ClipboardMode;
  nodeIds: string[];
  sourceFolderId: string | null;
}

interface ClipboardStoreState {
  clipboard: FileClipboardPayload | null;
  setClipboard: (payload: FileClipboardPayload) => void;
  clearClipboard: () => void;
}

export const useClipboardStore = create<ClipboardStoreState>((set) => ({
  clipboard: null,
  setClipboard: (clipboard) =>
    set({
      clipboard: clipboard.nodeIds.length > 0 ? clipboard : null,
    }),
  clearClipboard: () => set({ clipboard: null }),
}));
