import type { VfsNode } from './vfs.types';
import type {
  CalendarEventRecord,
  NotificationRecord,
  SettingsSnapshot,
  TaskRecord,
} from './system.types';

export const NEXUS_BACKUP_APP_ID = 'nexus-os';
export const NEXUS_BACKUP_SCHEMA_VERSION = 2;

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

export interface BackupLocalState {
  desktopIconPositions?: Record<string, { x: number; y: number }>;
  calcHistory?: Array<{ id: string; expression: string; result: string }>;
  appUsage?: Record<string, number>;
}

export interface NexusBackupPayloadV1 {
  app: typeof NEXUS_BACKUP_APP_ID;
  schemaVersion: 1;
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

export interface NexusBackupPayloadV2 {
  app: typeof NEXUS_BACKUP_APP_ID;
  schemaVersion: typeof NEXUS_BACKUP_SCHEMA_VERSION;
  exportedAt: number;
  db: {
    vfsNodes: VfsNode[];
    vfsBlobs: SerializedBlobRecord[];
    calendarEvents: CalendarEventRecord[];
    mediaPlaylists: MediaPlaylistRecord[];
    notifications: NotificationRecord[];
    tasks: TaskRecord[];
  };
  settings: SettingsSnapshot;
  localState?: BackupLocalState;
}

export type NexusBackupPayload = NexusBackupPayloadV2;

export interface BackupValidationResult {
  valid: boolean;
  errors: string[];
  payload?: NexusBackupPayloadV2;
}

/**
 * In-memory snapshot captured before import so both IndexedDB and localStorage
 * can be restored if either storage layer fails mid-import.
 */
export interface BackupRollbackSnapshot {
  dbPayload: NexusBackupPayloadV2['db'];
  rawLocalStorageSettings: string | null;
}
