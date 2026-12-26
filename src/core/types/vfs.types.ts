export type VfsNodeKind = 'folder' | 'file';

/**
 * Preview category derived from MIME/extension.
 * 'svg' is isolated from generic 'image' so SVG files are rendered safely (via <img>, never raw inline DOM injection).
 * 'binary' covers any unknown or unsupported file type — fully storable, movable, renamable, copyable, and exportable.
 */
export type VfsPreviewKind =
  | 'markdown'
  | 'text'
  | 'image'
  | 'svg'
  | 'audio'
  | 'video'
  | 'binary';

export interface VfsNoteMeta {
  isPinned: boolean;
  tags: string[];
}

export interface VfsNode {
  id: string;
  parentId: string | null;
  name: string;
  kind: VfsNodeKind;
  extension: string;
  mimeType: string;
  size: number;
  isSystem: boolean;
  isTrashed: boolean;
  trashedAt: number | null;
  /** Original parent before being sent to Recycle Bin (used for exact hierarchy restoration). */
  originalParentId: string | null;
  /** ID of the top-level folder/file that triggered the trash action. */
  trashRootId: string | null;
  /** True when trashed indirectly because an ancestor folder was trashed. */
  trashedByAncestor: boolean;
  /** Optional metadata when a .md/.txt file is managed through Notes (single source of truth). */
  noteMeta?: VfsNoteMeta;
  createdAt: number;
  updatedAt: number;
}

export interface VfsBlobRecord {
  nodeId: string;
  /** UTF-8 text for text/markdown or binary Blob for media/images/unknown formats */
  content: string | Blob;
}
