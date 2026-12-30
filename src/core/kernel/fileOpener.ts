import type { VfsNode } from '@/core/types/vfs.types';
import { getPreviewKind } from '@/core/storage/vfsService';
import { VFS_ROOT_IDS } from '@/core/storage/seed';
import { useWindowStore } from '@/stores/useWindowStore';

export interface OpenVfsNodeOptions {
  /** Force opening inside File Manager's FilePreviewModal instead of Notes/Media Player. */
  preferPreview?: boolean;
  /** Optional local folder navigation callback (used when already inside File Manager). */
  onOpenFolder?: (folderId: string) => void;
  /** Optional local preview callback (used when already inside File Manager). */
  onPreviewFile?: (node: VfsNode) => void;
}

/**
 * Centralized Nexus OS file/folder opening dispatcher.
 * - Folders -> File Manager
 * - Trashed items -> Recycle Bin
 * - Markdown (.md/.markdown) -> Notes
 * - Audio / Video -> Media Player
 * - Images, SVG, Text/JSON/CSV/HTML, Binary -> File Manager Preview
 */
export function openVfsNode(node: VfsNode, options: OpenVfsNodeOptions = {}): void {
  const { openWindow } = useWindowStore.getState();

  if (node.isTrashed) {
    openWindow('recycle-bin', { nodeId: node.id });
    return;
  }

  if (node.kind === 'folder') {
    if (options.onOpenFolder) {
      options.onOpenFolder(node.id);
    } else {
      openWindow('file-manager', { folderId: node.id });
    }
    return;
  }

  const previewKind = getPreviewKind(node);

  if (!options.preferPreview) {
    if (previewKind === 'markdown') {
      openWindow('notes', { nodeId: node.id });
      return;
    }

    if (previewKind === 'audio' || previewKind === 'video') {
      openWindow('media-player', { nodeId: node.id });
      return;
    }
  }

  if (options.onPreviewFile) {
    options.onPreviewFile(node);
    return;
  }

  openWindow('file-manager', {
    folderId: node.parentId ?? VFS_ROOT_IDS.DOCUMENTS,
    nodeId: node.id,
  });
}
