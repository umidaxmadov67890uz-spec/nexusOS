import Dexie, { type Table } from 'dexie';
import type { VfsBlobRecord, VfsNode } from '@/core/types/vfs.types';
import type {
  CalendarEventRecord,
  NotificationRecord,
  TaskRecord,
} from '@/core/types/system.types';
import type { MediaPlaylistRecord } from '@/core/types/backup.types';
import { normalizeNexusError } from '@/core/errors/nexusError';

export const DEFAULT_NEXUS_DB_NAME = 'NexusOS_DB';
export const CURRENT_DB_SCHEMA_VERSION = 2;

/**
 * IndexedDB database powered by Dexie.js.
 * Accepts a custom dbName so automated tests run in isolated databases
 * without touching the user's production NexusOS_DB.
 */
export class NexusDatabase extends Dexie {
  public vfsNodes!: Table<VfsNode, string>;
  public vfsBlobs!: Table<VfsBlobRecord, string>;
  public calendarEvents!: Table<CalendarEventRecord, string>;
  public mediaPlaylists!: Table<MediaPlaylistRecord, string>;
  public notifications!: Table<NotificationRecord, string>;
  public tasks!: Table<TaskRecord, string>;

  constructor(dbName = DEFAULT_NEXUS_DB_NAME) {
    super(dbName);

    this.version(1).stores({
      vfsNodes: '&id, parentId, trashRootId, name, extension, updatedAt',
      vfsBlobs: '&nodeId',
      calendarEvents: '&id, startAt, endAt',
      mediaPlaylists: '&id, name, createdAt',
      notifications: '&id, createdAt',
    });

    this.version(CURRENT_DB_SCHEMA_VERSION).stores({
      vfsNodes: '&id, parentId, trashRootId, name, extension, updatedAt',
      vfsBlobs: '&nodeId',
      calendarEvents: '&id, startAt, endAt',
      mediaPlaylists: '&id, name, createdAt',
      notifications: '&id, createdAt',
      tasks: '&id, status, priority, category, dueAt, updatedAt',
    });
  }
}

export const nexusDb = new NexusDatabase();

export async function ensureDbOpen(db: NexusDatabase = nexusDb): Promise<NexusDatabase> {
  try {
    if (!db.isOpen()) {
      await db.open();
    }
    return db;
  } catch (err) {
    throw normalizeNexusError(err, 'IndexedDB ma’lumotlar bazasini ochib bo‘lmadi.');
  }
}
