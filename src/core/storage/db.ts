import Dexie, { type Table } from 'dexie';
import type { VfsBlobRecord, VfsNode } from '@/core/types/vfs.types';
import type { CalendarEventRecord, NotificationRecord } from '@/core/types/system.types';
import type { MediaPlaylistRecord } from '@/core/types/backup.types';
import { normalizeNexusError } from '@/core/errors/nexusError';

export const DEFAULT_NEXUS_DB_NAME = 'NexusOS_DB';
export const CURRENT_DB_SCHEMA_VERSION = 1;

/**
 * IndexedDB database powered by Dexie.js.
 * Accepts a custom dbName so automated tests run in isolated databases
 * without touching the user's production NexusOS_DB.
 *
 * Note on IndexedDB key rules:
 * Boolean and null values are NOT valid IndexedDB index keys across browsers,
 * so boolean/nullable flags (isTrashed, trashedByAncestor, isRead) are filtered
 * in JS over primary/indexed queries instead of being placed in compound keys.
 */
export class NexusDatabase extends Dexie {
  public vfsNodes!: Table<VfsNode, string>;
  public vfsBlobs!: Table<VfsBlobRecord, string>;
  public calendarEvents!: Table<CalendarEventRecord, string>;
  public mediaPlaylists!: Table<MediaPlaylistRecord, string>;
  public notifications!: Table<NotificationRecord, string>;

  constructor(dbName = DEFAULT_NEXUS_DB_NAME) {
    super(dbName);

    this.version(CURRENT_DB_SCHEMA_VERSION).stores({
      vfsNodes: '&id, parentId, trashRootId, name, extension, updatedAt',
      vfsBlobs: '&nodeId',
      calendarEvents: '&id, startAt, endAt',
      mediaPlaylists: '&id, name, createdAt',
      notifications: '&id, createdAt',
    });

    // Future schema upgrades:
    // this.version(2).stores({ ... }).upgrade(async (tx) => { ... });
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
