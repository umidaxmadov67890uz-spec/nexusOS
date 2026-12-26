import type { VfsNode } from './vfs.types';
import type {
  CalendarEventRecord,
  NotificationRecord,
  SettingsSnapshot,
  TaskRecord,
} from './system.types';

export const NEXUS_BACKUP_APP_ID = 'nexus-os';
export const NEXUS_BACKUP_SCHEMA_VERSION = 1;

export interface SerializedBlobRecord {
  nodeId: string;
  encoding: 'utf8' | 'base64';
  mimeType: string;
  data: string;
}

export interface MediaPlaylistRecord {
  id: string;
  name: string;
  trackNodeIds: string[];
  createdAt: number;
}

export interface NexusBackupPayloadV1 {
  app: typeof NEXUS_BACKUP_APP_ID;
  schemaVersion: typeof NEXUS_BACKUP_SCHEMA_VERSION;
  exportedAt: number;
  db: {
    vfsNodes: VfsNode[];
    vfsBlobs: SerializedBlobRecord[];
    calendarEvents: CalendarEventRecord[];
    mediaPlaylists: MediaPlaylistRecord[];
    notifications: NotificationRecord[];
    tasks?: TaskRecord[];
  };
  settings: SettingsSnapshot;
}

export interface BackupValidationResult {
  valid: boolean;
  errors: string[];
  payload?: NexusBackupPayloadV1;
}

/**
 * In-memory snapshot captured before import so both IndexedDB and localStorage
 * can be restored if either storage layer fails mid-import.
 */
export interface BackupRollbackSnapshot {
  dbPayload: NexusBackupPayloadV1['db'];
  rawLocalStorageSettings: string | null;
}
