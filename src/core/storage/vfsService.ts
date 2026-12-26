import type {
  VfsBlobRecord,
  VfsNode,
  VfsNoteMeta,
  VfsPreviewKind,
} from '@/core/types/vfs.types';
import { NexusError, normalizeNexusError } from '@/core/errors/nexusError';
import { ensureDbOpen, nexusDb, type NexusDatabase } from './db';
import { VFS_ROOT_IDS } from './seed';

export type ConflictStrategy = 'throw' | 'rename';

export interface CreateFolderInput {
  parentId: string | null;
  name: string;
  conflictStrategy?: ConflictStrategy;
}

export interface CreateFileInput {
  parentId: string;
  name: string;
  content: string | Blob;
  mimeType?: string;
  noteMeta?: VfsNoteMeta;
  conflictStrategy?: ConflictStrategy;
}

export interface ExportedFileResult {
  node: VfsNode;
  filename: string;
  mimeType: string;
  blob: Blob;
}

const EXTENSION_MIME_MAP: Record<string, string> = {
  md: 'text/markdown',
  markdown: 'text/markdown',
  txt: 'text/plain',
  json: 'application/json',
  csv: 'text/csv',
  log: 'text/plain',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  mp4: 'video/mp4',
  webm: 'video/webm',
  pdf: 'application/pdf',
};

const TEXT_EXTENSIONS = new Set(['md', 'markdown', 'txt', 'json', 'csv', 'log', 'xml', 'yaml', 'yml']);

export function sanitizeNodeName(rawName: string): string {
  const trimmed = rawName.trim().replace(/[/\\]/g, '-');
  if (!trimmed || trimmed === '.' || trimmed === '..') {
    throw new NexusError({
      code: 'NAME_CONFLICT',
      message: `Invalid VFS node name: "${rawName}"`,
      userMessage: 'Fayl yoki papka nomi bo‘sh yoki yaroqsiz bo‘lmasligi kerak.',
    });
  }
  return trimmed;
}

export function splitFileName(fullName: string): { base: string; extension: string } {
  const lastDot = fullName.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === fullName.length - 1) {
    return { base: fullName, extension: '' };
  }
  return {
    base: fullName.slice(0, lastDot),
    extension: fullName.slice(lastDot + 1).toLowerCase(),
  };
}

export function inferMimeType(fileName: string, providedMime?: string): string {
  const { extension } = splitFileName(fileName);
  if (providedMime && providedMime !== 'application/octet-stream') {
    return providedMime;
  }
  if (extension && EXTENSION_MIME_MAP[extension]) {
    return EXTENSION_MIME_MAP[extension];
  }
  return providedMime || 'application/octet-stream';
}

export function getPreviewKind(node: Pick<VfsNode, 'extension' | 'mimeType'>): VfsPreviewKind {
  const ext = node.extension.toLowerCase();
  const mime = node.mimeType.toLowerCase();

  if (mime === 'image/svg+xml' || ext === 'svg') {
    return 'svg';
  }
  if (mime.startsWith('image/')) {
    return 'image';
  }
  if (ext === 'md' || ext === 'markdown' || mime === 'text/markdown') {
    return 'markdown';
  }
  if (mime.startsWith('text/') || TEXT_EXTENSIONS.has(ext)) {
    return 'text';
  }
  if (mime.startsWith('audio/')) {
    return 'audio';
  }
  if (mime.startsWith('video/')) {
    return 'video';
  }
  return 'binary';
}

function isTextStorable(mimeType: string, extension: string): boolean {
  const mime = mimeType.toLowerCase();
  if (mime === 'image/svg+xml') {
    // Keep SVG as Blob for safe objectURL <img> isolation
    return false;
  }
  return mime.startsWith('text/') || mime === 'application/json' || TEXT_EXTENSIONS.has(extension);
}

function computeContentSize(content: string | Blob): number {
  if (typeof content === 'string') {
    return new TextEncoder().encode(content).byteLength;
  }
  return content.size;
}

function resolveUniqueName(
  siblings: VfsNode[],
  desiredName: string,
  kind: 'folder' | 'file'
): string {
  const existingNames = new Set(siblings.map((s) => s.name.toLowerCase()));
  if (!existingNames.has(desiredName.toLowerCase())) {
    return desiredName;
  }

  const { base, extension } = kind === 'file' ? splitFileName(desiredName) : { base: desiredName, extension: '' };
  let counter = 1;
  while (counter < 10000) {
    const candidate =
      kind === 'file' && extension ? `${base} (${counter}).${extension}` : `${base} (${counter})`;
    if (!existingNames.has(candidate.toLowerCase())) {
      return candidate;
    }
    counter += 1;
  }
  return `${base}-${crypto.randomUUID().slice(0, 6)}${extension ? `.${extension}` : ''}`;
}

async function ensureStorageHeadroom(incomingBytes: number): Promise<void> {
  if (incomingBytes <= 0 || typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return;
  }
  try {
    const estimate = await navigator.storage.estimate();
    if (
      typeof estimate.quota === 'number' &&
      typeof estimate.usage === 'number' &&
      Number.isFinite(estimate.quota) &&
      Number.isFinite(estimate.usage) &&
      estimate.usage + incomingBytes > estimate.quota
    ) {
      throw new NexusError({
        code: 'QUOTA_EXCEEDED',
        message: `Estimated usage (${estimate.usage}) + incoming (${incomingBytes}) exceeds quota (${estimate.quota})`,
        userMessage:
          'Tanlangan fayl uchun brauzer xotirasida yetarli bo‘sh joy yo‘q. Eski fayllarni yoki Recycle Bin’ni tozalang.',
      });
    }
  } catch (err) {
    if (err instanceof NexusError) {
      throw err;
    }
    // Non-fatal if estimate() itself is restricted; real write will still enforce QuotaExceededError.
  }
}

export function createVfsService(db: NexusDatabase = nexusDb) {
  async function getActiveChildren(parentId: string | null): Promise<VfsNode[]> {
    if (!db.isOpen()) {
      await ensureDbOpen(db);
    }
    if (parentId === null) {
      return db.vfsNodes.filter((n) => n.parentId === null && !n.isTrashed).toArray();
    }
    return db.vfsNodes
      .where('parentId')
      .equals(parentId)
      .filter((n) => !n.isTrashed)
      .toArray();
  }

  async function requireActiveFolder(folderId: string): Promise<VfsNode> {
    const node = await db.vfsNodes.get(folderId);
    if (!node || node.isTrashed) {
      throw new NexusError({
        code: 'NOT_FOUND',
        message: `Folder "${folderId}" not found or trashed`,
        userMessage: 'Belgilangan papka topilmadi yoki o‘chirilgan.',
      });
    }
    if (node.kind !== 'folder') {
      throw new NexusError({
        code: 'NOT_FOUND',
        message: `Node "${folderId}" is not a folder`,
        userMessage: 'Maqsadli manzil papka emas.',
      });
    }
    return node;
  }

  async function assertNoCircularMove(movingIds: string[], targetParentId: string): Promise<void> {
    const movingSet = new Set(movingIds);
    let cursor: string | null = targetParentId;

    while (cursor !== null) {
      if (movingSet.has(cursor)) {
        throw new NexusError({
          code: 'CIRCULAR_MOVE',
          message: `Cannot move folder into itself or its descendant (${cursor})`,
          userMessage: 'Papkani o‘zining ichiga yoki pastki papkasiga ko‘chirish/nusxalash mumkin emas.',
        });
      }
      const parentNode: VfsNode | undefined = await db.vfsNodes.get(cursor);
      cursor = parentNode ? parentNode.parentId : null;
    }
  }

  async function collectNonTrashedDescendants(rootIds: string[]): Promise<VfsNode[]> {
    const result: VfsNode[] = [];
    let frontier = [...rootIds];

    while (frontier.length > 0) {
      const nextFrontier: string[] = [];
      for (const parentId of frontier) {
        const children = await db.vfsNodes
          .where('parentId')
          .equals(parentId)
          .filter((n) => !n.isTrashed)
          .toArray();
        for (const child of children) {
          result.push(child);
          if (child.kind === 'folder') {
            nextFrontier.push(child.id);
          }
        }
      }
      frontier = nextFrontier;
    }

    return result;
  }

  return {
    getPreviewKind,

    async getNode(nodeId: string): Promise<VfsNode | undefined> {
      try {
        await ensureDbOpen(db);
        return await db.vfsNodes.get(nodeId);
      } catch (err) {
        throw normalizeNexusError(err);
      }
    },

    async listFolder(parentId: string | null): Promise<VfsNode[]> {
      try {
        const items = await getActiveChildren(parentId);
        return items.sort((a, b) => {
          if (a.kind !== b.kind) {
            return a.kind === 'folder' ? -1 : 1;
          }
          return a.name.localeCompare(b.name);
        });
      } catch (err) {
        throw normalizeNexusError(err, 'Papka tarkibini o‘qib bo‘lmadi.');
      }
    },

    async getBreadcrumbs(folderId: string | null): Promise<VfsNode[]> {
      try {
        if (!db.isOpen()) {
          await ensureDbOpen(db);
        }
        const chain: VfsNode[] = [];
        let cursor = folderId;
        const visited = new Set<string>();

        while (cursor !== null) {
          if (visited.has(cursor)) break;
          visited.add(cursor);
          const node = await db.vfsNodes.get(cursor);
          if (!node) break;
          chain.unshift(node);
          cursor = node.parentId;
        }
        return chain;
      } catch (err) {
        throw normalizeNexusError(err);
      }
    },

    async createFolder(input: CreateFolderInput): Promise<VfsNode> {
      const cleanName = sanitizeNodeName(input.name);
      const strategy = input.conflictStrategy ?? 'throw';

      try {
        await ensureDbOpen(db);
        return await db.transaction('rw', db.vfsNodes, async () => {
          if (input.parentId !== null) {
            await requireActiveFolder(input.parentId);
          }

          const siblings = await getActiveChildren(input.parentId);
          const duplicate = siblings.some((s) => s.name.toLowerCase() === cleanName.toLowerCase());
          if (duplicate && strategy === 'throw') {
            throw new NexusError({
              code: 'NAME_CONFLICT',
              message: `Folder "${cleanName}" already exists`,
              userMessage: `"${cleanName}" nomli element bu papkada allaqachon mavjud.`,
            });
          }

          const finalName = duplicate ? resolveUniqueName(siblings, cleanName, 'folder') : cleanName;
          const now = Date.now();
          const folder: VfsNode = {
            id: crypto.randomUUID(),
            parentId: input.parentId,
            name: finalName,
            kind: 'folder',
            extension: '',
            mimeType: 'inode/directory',
            size: 0,
            isSystem: false,
            isTrashed: false,
            trashedAt: null,
            originalParentId: null,
            trashRootId: null,
            trashedByAncestor: false,
            createdAt: now,
            updatedAt: now,
          };

          await db.vfsNodes.add(folder);
          return folder;
        });
      } catch (err) {
        throw normalizeNexusError(err, 'Papka yaratishda xatolik yuz berdi.');
      }
    },

    async createFile(input: CreateFileInput): Promise<VfsNode> {
      const cleanName = sanitizeNodeName(input.name);
      const strategy = input.conflictStrategy ?? 'throw';
      const byteSize = computeContentSize(input.content);

      await ensureStorageHeadroom(byteSize);

      try {
        await ensureDbOpen(db);
        return await db.transaction('rw', db.vfsNodes, db.vfsBlobs, async () => {
          await requireActiveFolder(input.parentId);

          const siblings = await getActiveChildren(input.parentId);
          const duplicate = siblings.some((s) => s.name.toLowerCase() === cleanName.toLowerCase());
          if (duplicate && strategy === 'throw') {
            throw new NexusError({
              code: 'NAME_CONFLICT',
              message: `File "${cleanName}" already exists`,
              userMessage: `"${cleanName}" nomli fayl bu papkada allaqachon mavjud.`,
            });
          }

          const finalName = duplicate ? resolveUniqueName(siblings, cleanName, 'file') : cleanName;
          const { extension } = splitFileName(finalName);
          const mimeType = inferMimeType(finalName, input.mimeType);
          const now = Date.now();
          const id = crypto.randomUUID();

          const node: VfsNode = {
            id,
            parentId: input.parentId,
            name: finalName,
            kind: 'file',
            extension,
            mimeType,
            size: byteSize,
            isSystem: false,
            isTrashed: false,
            trashedAt: null,
            originalParentId: null,
            trashRootId: null,
            trashedByAncestor: false,
            noteMeta: input.noteMeta,
            createdAt: now,
            updatedAt: now,
          };

          const blobRecord: VfsBlobRecord = {
            nodeId: id,
            content: input.content,
          };

          await db.vfsNodes.add(node);
          await db.vfsBlobs.add(blobRecord);
          return node;
        });
      } catch (err) {
        throw normalizeNexusError(err, 'Faylni saqlashda xatolik yuz berdi.');
      }
    },

    /**
     * Imports one or more host OS files (any format, known or unknown) into target folder.
     * Pre-checks approximate storage headroom and enforces real transaction safety.
     */
    async importFiles(parentId: string, files: File[]): Promise<VfsNode[]> {
      if (files.length === 0) {
        return [];
      }

      const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
      await ensureStorageHeadroom(totalBytes);

      const prepared = await Promise.all(
        files.map(async (file) => {
          const cleanName = sanitizeNodeName(file.name);
          const { extension } = splitFileName(cleanName);
          const mimeType = inferMimeType(cleanName, file.type);
          const content: string | Blob = isTextStorable(mimeType, extension)
            ? await file.text()
            : new Blob([await file.arrayBuffer()], { type: mimeType });

          return {
            cleanName,
            extension,
            mimeType,
            size: file.size,
            content,
          };
        })
      );

      try {
        await ensureDbOpen(db);
        return await db.transaction('rw', db.vfsNodes, db.vfsBlobs, async () => {
          await requireActiveFolder(parentId);
          const siblings = await getActiveChildren(parentId);
          const now = Date.now();

          const createdNodes: VfsNode[] = [];
          const createdBlobs: VfsBlobRecord[] = [];
          const virtualSiblings = [...siblings];

          for (const item of prepared) {
            const finalName = resolveUniqueName(virtualSiblings, item.cleanName, 'file');
            const { extension } = splitFileName(finalName);
            const id = crypto.randomUUID();
            const node: VfsNode = {
              id,
              parentId,
              name: finalName,
              kind: 'file',
              extension,
              mimeType: item.mimeType,
              size: item.size,
              isSystem: false,
              isTrashed: false,
              trashedAt: null,
              originalParentId: null,
              trashRootId: null,
              trashedByAncestor: false,
              createdAt: now,
              updatedAt: now,
            };
            createdNodes.push(node);
            createdBlobs.push({ nodeId: id, content: item.content });
            virtualSiblings.push(node);
          }

          await db.vfsNodes.bulkAdd(createdNodes);
          await db.vfsBlobs.bulkAdd(createdBlobs);
          return createdNodes;
        });
      } catch (err) {
        throw normalizeNexusError(err, 'Fayllarni import qilishda xatolik yuz berdi.');
      }
    },

    async readFileBlob(nodeId: string): Promise<Blob> {
      try {
        await ensureDbOpen(db);
        const node = await db.vfsNodes.get(nodeId);
        if (!node || node.kind !== 'file') {
          throw new NexusError({
            code: 'NOT_FOUND',
            message: `File "${nodeId}" not found`,
            userMessage: 'Fayl topilmadi.',
          });
        }
        const record = await db.vfsBlobs.get(nodeId);
        if (!record) {
          throw new NexusError({
            code: 'NOT_FOUND',
            message: `Blob for file "${nodeId}" missing`,
            userMessage: 'Fayl tarkibi topilmadi.',
          });
        }
        if (typeof record.content === 'string') {
          return new Blob([record.content], { type: node.mimeType || 'text/plain' });
        }
        return record.content;
      } catch (err) {
        throw normalizeNexusError(err, 'Faylni o‘qib bo‘lmadi.');
      }
    },

    async readFileText(nodeId: string): Promise<string> {
      try {
        await ensureDbOpen(db);
        const node = await db.vfsNodes.get(nodeId);
        if (!node || node.kind !== 'file') {
          throw new NexusError({
            code: 'NOT_FOUND',
            message: `File "${nodeId}" not found`,
            userMessage: 'Fayl topilmadi.',
          });
        }
        const record = await db.vfsBlobs.get(nodeId);
        if (!record) {
          return '';
        }
        if (typeof record.content === 'string') {
          return record.content;
        }
        return await record.content.text();
      } catch (err) {
        throw normalizeNexusError(err, 'Matnli faylni o‘qib bo‘lmadi.');
      }
    },

    async exportFile(nodeId: string): Promise<ExportedFileResult> {
      try {
        await ensureDbOpen(db);
        const node = await db.vfsNodes.get(nodeId);
        if (!node || node.kind !== 'file') {
          throw new NexusError({
            code: 'NOT_FOUND',
            message: `File "${nodeId}" not found for export`,
            userMessage: 'Eksport qilinadigan fayl topilmadi.',
          });
        }
        const blob = await this.readFileBlob(nodeId);
        return {
          node,
          filename: node.name,
          mimeType: node.mimeType,
          blob,
        };
      } catch (err) {
        throw normalizeNexusError(err, 'Faylni eksport qilib bo‘lmadi.');
      }
    },

    async renameNode(nodeId: string, newName: string): Promise<VfsNode> {
      const cleanName = sanitizeNodeName(newName);

      try {
        await ensureDbOpen(db);
        return await db.transaction('rw', db.vfsNodes, async () => {
          const node = await db.vfsNodes.get(nodeId);
          if (!node || node.isTrashed) {
            throw new NexusError({
              code: 'NOT_FOUND',
              message: `Node "${nodeId}" not found`,
              userMessage: 'Element topilmadi.',
            });
          }
          if (node.isSystem) {
            throw new NexusError({
              code: 'SYSTEM_PROTECTED',
              message: `Cannot rename system folder "${node.name}"`,
              userMessage: 'Tizim papkasini qayta nomlash mumkin emas.',
            });
          }

          if (node.name === cleanName) {
            return node;
          }

          const siblings = await getActiveChildren(node.parentId);
          const conflict = siblings.some(
            (s) => s.id !== node.id && s.name.toLowerCase() === cleanName.toLowerCase()
          );
          if (conflict) {
            throw new NexusError({
              code: 'NAME_CONFLICT',
              message: `Sibling "${cleanName}" already exists`,
              userMessage: `"${cleanName}" nomli element ushbu papkada allaqachon mavjud.`,
            });
          }

          const { extension } = node.kind === 'file' ? splitFileName(cleanName) : { extension: '' };
          const mimeType =
            node.kind === 'file' ? inferMimeType(cleanName, node.mimeType) : 'inode/directory';

          const updated: VfsNode = {
            ...node,
            name: cleanName,
            extension,
            mimeType,
            updatedAt: Date.now(),
          };
          await db.vfsNodes.put(updated);
          return updated;
        });
      } catch (err) {
        throw normalizeNexusError(err, 'Nomini o‘zgartirishda xatolik yuz berdi.');
      }
    },

    async moveNodes(
      nodeIds: string[],
      targetParentId: string,
      conflictStrategy: ConflictStrategy = 'throw'
    ): Promise<VfsNode[]> {
      if (nodeIds.length === 0) return [];

      try {
        await ensureDbOpen(db);
        return await db.transaction('rw', db.vfsNodes, async () => {
          await requireActiveFolder(targetParentId);
          await assertNoCircularMove(nodeIds, targetParentId);

          const uniqueIds = Array.from(new Set(nodeIds));
          const targetSiblings = await getActiveChildren(targetParentId);
          const virtualSiblings = [...targetSiblings];
          const moved: VfsNode[] = [];
          const now = Date.now();

          for (const id of uniqueIds) {
            const node = await db.vfsNodes.get(id);
            if (!node || node.isTrashed) {
              throw new NexusError({
                code: 'NOT_FOUND',
                message: `Node "${id}" not found`,
                userMessage: 'Ko‘chirilayotgan element topilmadi.',
              });
            }
            if (node.isSystem) {
              throw new NexusError({
                code: 'SYSTEM_PROTECTED',
                message: `Cannot move system folder "${node.name}"`,
                userMessage: 'Tizim papkasini ko‘chirish mumkin emas.',
              });
            }
            if (node.parentId === targetParentId) {
              moved.push(node);
              continue;
            }

            const hasConflict = virtualSiblings.some(
              (s) => s.name.toLowerCase() === node.name.toLowerCase()
            );
            if (hasConflict && conflictStrategy === 'throw') {
              throw new NexusError({
                code: 'NAME_CONFLICT',
                message: `"${node.name}" already exists in target folder`,
                userMessage: `Maqsadli papkada "${node.name}" nomli element allaqachon mavjud.`,
              });
            }

            const finalName = hasConflict
              ? resolveUniqueName(virtualSiblings, node.name, node.kind)
              : node.name;

            const updated: VfsNode = {
              ...node,
              parentId: targetParentId,
              name: finalName,
              updatedAt: now,
            };
            await db.vfsNodes.put(updated);
            virtualSiblings.push(updated);
            moved.push(updated);
          }

          return moved;
        });
      } catch (err) {
        throw normalizeNexusError(err, 'Elementlarni ko‘chirishda xatolik yuz berdi.');
      }
    },

    async copyNodes(nodeIds: string[], targetParentId: string): Promise<VfsNode[]> {
      if (nodeIds.length === 0) return [];

      try {
        await ensureDbOpen(db);

        // Pre-calculate total bytes for headroom check before mutating
        const rootNodes = (await db.vfsNodes.bulkGet(nodeIds)).filter((n): n is VfsNode => Boolean(n));
        const descendants = await collectNonTrashedDescendants(rootNodes.map((n) => n.id));
        const totalCopyBytes = [...rootNodes, ...descendants].reduce((sum, n) => sum + n.size, 0);
        await ensureStorageHeadroom(totalCopyBytes);

        return await db.transaction('rw', db.vfsNodes, db.vfsBlobs, async () => {
          await requireActiveFolder(targetParentId);
          await assertNoCircularMove(nodeIds, targetParentId);

          const targetSiblings = await getActiveChildren(targetParentId);
          const virtualSiblings = [...targetSiblings];
          const now = Date.now();
          const newNodes: VfsNode[] = [];
          const newBlobs: VfsBlobRecord[] = [];

          const cloneSubtree = async (sourceNode: VfsNode, destParentId: string, isTopLevel: boolean): Promise<VfsNode> => {
            const finalName = isTopLevel
              ? resolveUniqueName(virtualSiblings, sourceNode.name, sourceNode.kind)
              : sourceNode.name;
            const newId = crypto.randomUUID();

            const clonedNode: VfsNode = {
              ...sourceNode,
              id: newId,
              parentId: destParentId,
              name: finalName,
              isSystem: false,
              isTrashed: false,
              trashedAt: null,
              originalParentId: null,
              trashRootId: null,
              trashedByAncestor: false,
              noteMeta: sourceNode.noteMeta
                ? { ...sourceNode.noteMeta, tags: [...sourceNode.noteMeta.tags] }
                : undefined,
              createdAt: now,
              updatedAt: now,
            };

            newNodes.push(clonedNode);
            if (isTopLevel) {
              virtualSiblings.push(clonedNode);
            }

            if (sourceNode.kind === 'file') {
              const sourceBlob = await db.vfsBlobs.get(sourceNode.id);
              if (sourceBlob) {
                const clonedContent =
                  typeof sourceBlob.content === 'string'
                    ? sourceBlob.content
                    : sourceBlob.content.slice(0, sourceBlob.content.size, sourceBlob.content.type);
                newBlobs.push({ nodeId: newId, content: clonedContent });
              }
            } else {
              const children = await getActiveChildren(sourceNode.id);
              for (const child of children) {
                await cloneSubtree(child, newId, false);
              }
            }

            return clonedNode;
          };

          const topLevelCreated: VfsNode[] = [];
          for (const source of rootNodes) {
            if (source.isTrashed) continue;
            const cloned = await cloneSubtree(source, targetParentId, true);
            topLevelCreated.push(cloned);
          }

          if (newNodes.length > 0) {
            await db.vfsNodes.bulkAdd(newNodes);
          }
          if (newBlobs.length > 0) {
            await db.vfsBlobs.bulkAdd(newBlobs);
          }

          return topLevelCreated;
        });
      } catch (err) {
        throw normalizeNexusError(err, 'Nusxalashda xatolik yuz berdi.');
      }
    },

    async moveToTrash(nodeIds: string[]): Promise<VfsNode[]> {
      if (nodeIds.length === 0) return [];

      try {
        await ensureDbOpen(db);
        return await db.transaction('rw', db.vfsNodes, async () => {
          const uniqueIds = Array.from(new Set(nodeIds));
          const targets: VfsNode[] = [];

          for (const id of uniqueIds) {
            const node = await db.vfsNodes.get(id);
            if (!node || node.isTrashed) continue;
            if (node.isSystem) {
              throw new NexusError({
                code: 'SYSTEM_PROTECTED',
                message: `Cannot trash system folder "${node.name}"`,
                userMessage: 'Tizim papkasini Recycle Bin’ga o‘chirish mumkin emas.',
              });
            }
            targets.push(node);
          }

          // Deduplicate if both a parent and its descendant were selected together
          const targetIdSet = new Set(targets.map((t) => t.id));
          const topTargets: VfsNode[] = [];
          for (const t of targets) {
            let cursor = t.parentId;
            let hasSelectedAncestor = false;
            while (cursor !== null) {
              if (targetIdSet.has(cursor)) {
                hasSelectedAncestor = true;
                break;
              }
              const p = await db.vfsNodes.get(cursor);
              cursor = p ? p.parentId : null;
            }
            if (!hasSelectedAncestor) {
              topTargets.push(t);
            }
          }

          const now = Date.now();
          const updatedNodes: VfsNode[] = [];

          for (const root of topTargets) {
            updatedNodes.push({
              ...root,
              isTrashed: true,
              trashedAt: now,
              originalParentId: root.parentId,
              trashRootId: root.id,
              trashedByAncestor: false,
              updatedAt: now,
            });

            if (root.kind === 'folder') {
              const descendants = await collectNonTrashedDescendants([root.id]);
              for (const child of descendants) {
                updatedNodes.push({
                  ...child,
                  isTrashed: true,
                  trashedAt: now,
                  originalParentId: child.parentId,
                  trashRootId: root.id,
                  trashedByAncestor: true,
                  updatedAt: now,
                });
              }
            }
          }

          if (updatedNodes.length > 0) {
            await db.vfsNodes.bulkPut(updatedNodes);
          }

          return updatedNodes;
        });
      } catch (err) {
        throw normalizeNexusError(err, 'Recycle Bin’ga yuborishda xatolik yuz berdi.');
      }
    },

    async listTrash(): Promise<VfsNode[]> {
      try {
        if (!db.isOpen()) {
          await ensureDbOpen(db);
        }
        const trashedRoots = await db.vfsNodes
          .filter((n) => n.isTrashed && !n.trashedByAncestor)
          .toArray();
        return trashedRoots.sort((a, b) => (b.trashedAt ?? 0) - (a.trashedAt ?? 0));
      } catch (err) {
        throw normalizeNexusError(err, 'Recycle Bin ro‘yxatini o‘qib bo‘lmadi.');
      }
    },

    async restoreFromTrash(trashRootIds: string[]): Promise<VfsNode[]> {
      if (trashRootIds.length === 0) return [];

      try {
        await ensureDbOpen(db);
        return await db.transaction('rw', db.vfsNodes, async () => {
          const now = Date.now();
          const restored: VfsNode[] = [];

          for (const rootId of Array.from(new Set(trashRootIds))) {
            const batchNodes = await db.vfsNodes.where('trashRootId').equals(rootId).toArray();
            if (batchNodes.length === 0) continue;

            const rootNode = batchNodes.find((n) => n.id === rootId && !n.trashedByAncestor);
            if (!rootNode) continue;

            // Validate original parent still exists and is active; otherwise fall back safely
            let destParentId = rootNode.originalParentId;
            if (destParentId !== null) {
              const originalParent = await db.vfsNodes.get(destParentId);
              if (!originalParent || originalParent.isTrashed || originalParent.kind !== 'folder') {
                destParentId =
                  rootNode.extension === 'md' || rootNode.extension === 'markdown'
                    ? VFS_ROOT_IDS.NOTES
                    : VFS_ROOT_IDS.DESKTOP;
              }
            } else {
              destParentId = VFS_ROOT_IDS.DESKTOP;
            }

            const destSiblings = await getActiveChildren(destParentId);
            const resolvedRootName = resolveUniqueName(destSiblings, rootNode.name, rootNode.kind);

            for (const node of batchNodes) {
              const isRoot = node.id === rootId;
              const restoredNode: VfsNode = {
                ...node,
                parentId: isRoot ? destParentId : node.originalParentId,
                name: isRoot ? resolvedRootName : node.name,
                isTrashed: false,
                trashedAt: null,
                originalParentId: null,
                trashRootId: null,
                trashedByAncestor: false,
                updatedAt: now,
              };
              restored.push(restoredNode);
            }
          }

          if (restored.length > 0) {
            await db.vfsNodes.bulkPut(restored);
          }

          return restored;
        });
      } catch (err) {
        throw normalizeNexusError(err, 'Elementlarni tiklashda xatolik yuz berdi.');
      }
    },

    async permanentlyDelete(trashRootIds: string[]): Promise<number> {
      if (trashRootIds.length === 0) return 0;

      try {
        await ensureDbOpen(db);
        return await db.transaction('rw', db.vfsNodes, db.vfsBlobs, async () => {
          const deleteIds: string[] = [];

          for (const rootId of Array.from(new Set(trashRootIds))) {
            const batchNodes = await db.vfsNodes.where('trashRootId').equals(rootId).toArray();
            for (const node of batchNodes) {
              if (!node.isSystem) {
                deleteIds.push(node.id);
              }
            }
          }

          if (deleteIds.length > 0) {
            await db.vfsNodes.bulkDelete(deleteIds);
            await db.vfsBlobs.bulkDelete(deleteIds);
          }
          return deleteIds.length;
        });
      } catch (err) {
        throw normalizeNexusError(err, 'Elementlarni butunlay o‘chirishda xatolik yuz berdi.');
      }
    },

    async emptyTrash(): Promise<number> {
      try {
        await ensureDbOpen(db);
        return await db.transaction('rw', db.vfsNodes, db.vfsBlobs, async () => {
          const trashed = await db.vfsNodes.filter((n) => n.isTrashed && !n.isSystem).toArray();
          const ids = trashed.map((n) => n.id);
          if (ids.length > 0) {
            await db.vfsNodes.bulkDelete(ids);
            await db.vfsBlobs.bulkDelete(ids);
          }
          return ids.length;
        });
      } catch (err) {
        throw normalizeNexusError(err, 'Recycle Bin’ni bo‘shatishda xatolik yuz berdi.');
      }
    },
  };
}

export const vfsService = createVfsService(nexusDb);
