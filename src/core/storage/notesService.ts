import type { VfsNode, VfsNoteMeta } from '@/core/types/vfs.types';
import { NexusError, normalizeNexusError } from '@/core/errors/nexusError';
import { ensureDbOpen, nexusDb, type NexusDatabase } from './db';
import { VFS_ROOT_IDS } from './seed';
import { createVfsService, type ExportedFileResult } from './vfsService';

export interface NoteRecordView {
  node: VfsNode;
  content: string;
}

export interface CreateNoteInput {
  title: string;
  content?: string;
  parentId?: string;
  isPinned?: boolean;
  tags?: string[];
}

function isMarkdownNode(node: VfsNode): boolean {
  return (
    node.kind === 'file' &&
    (node.extension === 'md' || node.extension === 'markdown' || node.mimeType === 'text/markdown')
  );
}

function ensureMarkdownFilename(title: string): string {
  const clean = title.trim().replace(/[/\\]/g, '-');
  if (!clean) {
    return 'Yangi eslatma.md';
  }
  return /\.(md|markdown)$/i.test(clean) ? clean : `${clean}.md`;
}

/**
 * Notes Service — uses VFS (.md files) as the SINGLE SOURCE OF TRUTH.
 * Zero separate notes table; every create, edit, rename, import, export, or trash
 * directly operates on vfsNodes + vfsBlobs.
 */
export function createNotesService(
  db: NexusDatabase = nexusDb,
  vfs = createVfsService(db)
) {
  return {
    async listNotes(options?: { includeTrashed?: boolean }): Promise<VfsNode[]> {
      try {
        if (!db.isOpen()) {
          await ensureDbOpen(db);
        }
        const includeTrashed = options?.includeTrashed ?? false;
        const nodes = await db.vfsNodes
          .filter((n) => isMarkdownNode(n) && (includeTrashed || !n.isTrashed))
          .toArray();

        return nodes.sort((a, b) => {
          const pinA = a.noteMeta?.isPinned ? 1 : 0;
          const pinB = b.noteMeta?.isPinned ? 1 : 0;
          if (pinA !== pinB) return pinB - pinA;
          return b.updatedAt - a.updatedAt;
        });
      } catch (err) {
        throw normalizeNexusError(err, 'Eslatmalar ro‘yxatini o‘qib bo‘lmadi.');
      }
    },

    async getNote(nodeId: string): Promise<NoteRecordView> {
      try {
        await ensureDbOpen(db);
        const node = await db.vfsNodes.get(nodeId);
        if (!node || !isMarkdownNode(node)) {
          throw new NexusError({
            code: 'NOT_FOUND',
            message: `Markdown note "${nodeId}" not found`,
            userMessage: 'Eslatma topilmadi.',
          });
        }
        const content = await vfs.readFileText(nodeId);
        return { node, content };
      } catch (err) {
        throw normalizeNexusError(err, 'Eslatmani ochishda xatolik yuz berdi.');
      }
    },

    async createNote(input: CreateNoteInput): Promise<NoteRecordView> {
      const filename = ensureMarkdownFilename(input.title);
      const content = input.content ?? '';
      const parentId = input.parentId ?? VFS_ROOT_IDS.NOTES;

      const node = await vfs.createFile({
        parentId,
        name: filename,
        content,
        mimeType: 'text/markdown',
        noteMeta: {
          isPinned: input.isPinned ?? false,
          tags: input.tags ?? [],
        },
        conflictStrategy: 'rename',
      });

      return { node, content };
    },

    async updateNoteContent(nodeId: string, content: string): Promise<VfsNode> {
      const byteSize = new TextEncoder().encode(content).byteLength;

      try {
        await ensureDbOpen(db);
        return await db.transaction('rw', db.vfsNodes, db.vfsBlobs, async () => {
          const node = await db.vfsNodes.get(nodeId);
          if (!node || node.isTrashed || !isMarkdownNode(node)) {
            throw new NexusError({
              code: 'NOT_FOUND',
              message: `Cannot update missing/trashed note "${nodeId}"`,
              userMessage: 'Tahrirlanayotgan eslatma topilmadi.',
            });
          }

          const updated: VfsNode = {
            ...node,
            size: byteSize,
            updatedAt: Date.now(),
          };
          await db.vfsNodes.put(updated);
          await db.vfsBlobs.put({ nodeId, content });
          return updated;
        });
      } catch (err) {
        throw normalizeNexusError(err, 'Eslatmani saqlashda xatolik yuz berdi.');
      }
    },

    async updateNoteMeta(nodeId: string, metaPatch: Partial<VfsNoteMeta>): Promise<VfsNode> {
      try {
        await ensureDbOpen(db);
        return await db.transaction('rw', db.vfsNodes, async () => {
          const node = await db.vfsNodes.get(nodeId);
          if (!node || !isMarkdownNode(node)) {
            throw new NexusError({
              code: 'NOT_FOUND',
              message: `Note "${nodeId}" not found`,
              userMessage: 'Eslatma topilmadi.',
            });
          }

          const currentMeta: VfsNoteMeta = node.noteMeta ?? { isPinned: false, tags: [] };
          const updated: VfsNode = {
            ...node,
            noteMeta: {
              isPinned: metaPatch.isPinned ?? currentMeta.isPinned,
              tags: metaPatch.tags ? [...metaPatch.tags] : [...currentMeta.tags],
            },
            updatedAt: Date.now(),
          };

          await db.vfsNodes.put(updated);
          return updated;
        });
      } catch (err) {
        throw normalizeNexusError(err, 'Eslatma teglarini yangilab bo‘lmadi.');
      }
    },

    async renameNote(nodeId: string, newTitle: string): Promise<VfsNode> {
      return vfs.renameNode(nodeId, ensureMarkdownFilename(newTitle));
    },

    async deleteNote(nodeId: string): Promise<VfsNode[]> {
      return vfs.moveToTrash([nodeId]);
    },

    async restoreNote(nodeId: string): Promise<VfsNode[]> {
      return vfs.restoreFromTrash([nodeId]);
    },

    async importMarkdownFiles(files: File[], parentId = VFS_ROOT_IDS.NOTES): Promise<VfsNode[]> {
      return vfs.importFiles(parentId, files);
    },

    async exportNote(nodeId: string): Promise<ExportedFileResult> {
      return vfs.exportFile(nodeId);
    },
  };
}

export const notesService = createNotesService(nexusDb);
