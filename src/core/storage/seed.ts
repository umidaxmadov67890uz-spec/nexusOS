import type { VfsBlobRecord, VfsNode } from '@/core/types/vfs.types';
import { ensureDbOpen, nexusDb, type NexusDatabase } from './db';
import { normalizeNexusError } from '@/core/errors/nexusError';

export const VFS_ROOT_IDS = {
  DESKTOP: 'root-desktop',
  DOCUMENTS: 'root-documents',
  NOTES: 'root-notes',
  DOWNLOADS: 'root-downloads',
  MEDIA: 'root-media',
} as const;

const SEED_NOTE_IDS = {
  WELCOME: 'seed-note-welcome',
  SHORTCUTS: 'seed-note-shortcuts',
} as const;

const inFlightSeeds = new WeakMap<NexusDatabase, Promise<void>>();

function buildSystemFolders(now: number): VfsNode[] {
  return [
    {
      id: VFS_ROOT_IDS.DESKTOP,
      parentId: null,
      name: 'Desktop',
      kind: 'folder',
      extension: '',
      mimeType: 'inode/directory',
      size: 0,
      isSystem: true,
      isTrashed: false,
      trashedAt: null,
      originalParentId: null,
      trashRootId: null,
      trashedByAncestor: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: VFS_ROOT_IDS.DOCUMENTS,
      parentId: null,
      name: 'Documents',
      kind: 'folder',
      extension: '',
      mimeType: 'inode/directory',
      size: 0,
      isSystem: true,
      isTrashed: false,
      trashedAt: null,
      originalParentId: null,
      trashRootId: null,
      trashedByAncestor: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: VFS_ROOT_IDS.NOTES,
      parentId: VFS_ROOT_IDS.DOCUMENTS,
      name: 'Notes',
      kind: 'folder',
      extension: '',
      mimeType: 'inode/directory',
      size: 0,
      isSystem: true,
      isTrashed: false,
      trashedAt: null,
      originalParentId: null,
      trashRootId: null,
      trashedByAncestor: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: VFS_ROOT_IDS.DOWNLOADS,
      parentId: null,
      name: 'Downloads',
      kind: 'folder',
      extension: '',
      mimeType: 'inode/directory',
      size: 0,
      isSystem: true,
      isTrashed: false,
      trashedAt: null,
      originalParentId: null,
      trashRootId: null,
      trashedByAncestor: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: VFS_ROOT_IDS.MEDIA,
      parentId: null,
      name: 'Media',
      kind: 'folder',
      extension: '',
      mimeType: 'inode/directory',
      size: 0,
      isSystem: true,
      isTrashed: false,
      trashedAt: null,
      originalParentId: null,
      trashRootId: null,
      trashedByAncestor: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function buildSampleNotes(now: number): Array<{ node: VfsNode; blob: VfsBlobRecord }> {
  const welcomeContent = `# Nexus OS'ga xush kelibsiz

Bu sizning brauzer ichidagi shaxsiy ish muhitingiz.

## Asosiy imkoniyatlar
- **Yagona fayl tizimi:** Barcha eslatmalar \`/Documents/Notes\` papkasida \`.md\` fayl sifatida saqlanadi.
- **Mahalliy xotira:** Ma'lumotlar IndexedDB ichida saqlanadi va sahifa yangilanganda yo‘qolmaydi.
- **Import va Eksport:** Istalgan formatdagi fayllarni kompyuterdan yuklash va zaxira nusxasi (Backup) olish mumkin.
`;

  const shortcutsContent = `# Klaviatura yorliqlari (Reja)

Brauzerning standart tugmalari (\`Ctrl+W\`, \`Ctrl+T\`) bilan to‘qnashmaslik uchun Nexus OS xavfsiz kombinatsiyalardan foydalanadi:

- **Global Search:** \`Alt+Space\` yoki \`Ctrl+K\`
- **Command Palette:** \`Ctrl+Shift+P\`
- **Faol oynani yopish:** \`Alt+W\`
- **Temani almashtirish:** \`Alt+T\`
`;

  const encoder = new TextEncoder();

  return [
    {
      node: {
        id: SEED_NOTE_IDS.WELCOME,
        parentId: VFS_ROOT_IDS.NOTES,
        name: 'Xush kelibsiz.md',
        kind: 'file',
        extension: 'md',
        mimeType: 'text/markdown',
        size: encoder.encode(welcomeContent).byteLength,
        isSystem: false,
        isTrashed: false,
        trashedAt: null,
        originalParentId: null,
        trashRootId: null,
        trashedByAncestor: false,
        noteMeta: { isPinned: true, tags: ['nexus', 'boshlash'] },
        createdAt: now,
        updatedAt: now,
      },
      blob: {
        nodeId: SEED_NOTE_IDS.WELCOME,
        content: welcomeContent,
      },
    },
    {
      node: {
        id: SEED_NOTE_IDS.SHORTCUTS,
        parentId: VFS_ROOT_IDS.NOTES,
        name: 'Yorliqlar.md',
        kind: 'file',
        extension: 'md',
        mimeType: 'text/markdown',
        size: encoder.encode(shortcutsContent).byteLength,
        isSystem: false,
        isTrashed: false,
        trashedAt: null,
        originalParentId: null,
        trashRootId: null,
        trashedByAncestor: false,
        noteMeta: { isPinned: false, tags: ['qo‘llanma'] },
        createdAt: now,
        updatedAt: now,
      },
      blob: {
        nodeId: SEED_NOTE_IDS.SHORTCUTS,
        content: shortcutsContent,
      },
    },
  ];
}

/**
 * Idempotently seeds default system folders and initial sample Markdown notes.
 * Safe under concurrent React StrictMode mounts and repeated calls.
 */
export async function seedDatabase(db: NexusDatabase = nexusDb): Promise<void> {
  const existingPromise = inFlightSeeds.get(db);
  if (existingPromise) {
    return existingPromise;
  }

  const run = (async () => {
    try {
      await ensureDbOpen(db);
      const now = Date.now();
      const systemFolders = buildSystemFolders(now);

      await db.transaction('rw', db.vfsNodes, db.vfsBlobs, async () => {
        const totalNodes = await db.vfsNodes.count();

        // Always guarantee system root folders exist without overwriting user renames/timestamps if already present
        const existingSystem = await db.vfsNodes.bulkGet(systemFolders.map((f) => f.id));
        const missingFolders = systemFolders.filter((_, idx) => !existingSystem[idx]);
        if (missingFolders.length > 0) {
          await db.vfsNodes.bulkAdd(missingFolders);
        }

        // Only add sample notes on a fresh empty database so deleted sample notes don't reappear
        if (totalNodes === 0) {
          const samples = buildSampleNotes(now);
          await db.vfsNodes.bulkAdd(samples.map((s) => s.node));
          await db.vfsBlobs.bulkAdd(samples.map((s) => s.blob));
        }
      });
    } catch (err) {
      throw normalizeNexusError(err, 'Boshlang‘ich tizim ma’lumotlarini yaratishda xatolik yuz berdi.');
    } finally {
      inFlightSeeds.delete(db);
    }
  })();

  inFlightSeeds.set(db, run);
  return run;
}
