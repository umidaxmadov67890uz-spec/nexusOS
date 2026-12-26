import {
  NEXUS_BACKUP_APP_ID,
  NEXUS_BACKUP_SCHEMA_VERSION,
  type BackupValidationResult,
  type MediaPlaylistRecord,
  type NexusBackupPayloadV1,
  type SerializedBlobRecord,
} from '@/core/types/backup.types';
import type { VfsBlobRecord, VfsNode } from '@/core/types/vfs.types';
import type {
  CalendarEventRecord,
  NotificationRecord,
  SettingsSnapshot,
  TaskRecord,
} from '@/core/types/system.types';
import { NexusError, normalizeNexusError } from '@/core/errors/nexusError';
import { ensureDbOpen, nexusDb, type NexusDatabase } from './db';
import { seedDatabase } from './seed';
import {
  createDefaultSettingsSnapshot,
  SETTINGS_STORAGE_KEY,
  useSettingsStore,
} from '@/stores/useSettingsStore';

export interface BackupImportSummary {
  schemaVersion: number;
  exportedAt: number;
  nodeCount: number;
  blobCount: number;
  calendarEventCount: number;
  playlistCount: number;
  notificationCount: number;
  requiresConfirmation: true;
}

export interface PreparedBackupImport {
  payload: NexusBackupPayloadV1;
  summary: BackupImportSummary;
}

export interface BackupServiceDeps {
  db?: NexusDatabase;
  storageKey?: string;
  getSettings?: () => SettingsSnapshot;
  applySettings?: (snapshot: SettingsSnapshot) => void;
  resetSettings?: () => void;
}

interface InternalRollbackSnapshot {
  vfsNodes: VfsNode[];
  vfsBlobs: VfsBlobRecord[];
  calendarEvents: CalendarEventRecord[];
  mediaPlaylists: MediaPlaylistRecord[];
  notifications: NotificationRecord[];
  tasks: TaskRecord[];
  rawLocalStorageSettings: string | null;
  settingsSnapshot: SettingsSnapshot;
}

const VALID_THEMES = new Set(['light', 'dark', 'system']);
const VALID_DOCK_SIZES = new Set(['sm', 'md', 'lg']);
const VALID_DOCK_POSITIONS = new Set(['bottom', 'left', 'right']);
const VALID_DESKTOP_ICON_SIZES = new Set(['sm', 'md', 'lg']);
const VALID_DESKTOP_SORTS = new Set(['manual', 'name', 'kind']);
const VALID_BASE64_RE = /^[A-Za-z0-9+/]*={0,2}$/;

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function validateVfsNode(raw: unknown, index: number, errors: string[]): raw is VfsNode {
  if (!isPlainObject(raw)) {
    errors.push(`vfsNodes[${index}] obyekt emas.`);
    return false;
  }
  if (typeof raw.id !== 'string' || !raw.id) errors.push(`vfsNodes[${index}].id yaroqsiz.`);
  if (raw.parentId !== null && typeof raw.parentId !== 'string') {
    errors.push(`vfsNodes[${index}].parentId yaroqsiz.`);
  }
  if (typeof raw.name !== 'string' || !raw.name) errors.push(`vfsNodes[${index}].name yaroqsiz.`);
  if (raw.kind !== 'folder' && raw.kind !== 'file') errors.push(`vfsNodes[${index}].kind yaroqsiz.`);
  if (!isFiniteNumber(raw.size) || raw.size < 0) errors.push(`vfsNodes[${index}].size manfiy yoki noto‘g‘ri.`);
  if (typeof raw.isTrashed !== 'boolean') errors.push(`vfsNodes[${index}].isTrashed boolean bo‘lishi kerak.`);
  if (!isFiniteNumber(raw.createdAt) || !isFiniteNumber(raw.updatedAt)) {
    errors.push(`vfsNodes[${index}] vaqt maydonlari noto‘g‘ri.`);
  }
  return errors.length === 0;
}

function validateSerializedBlob(
  raw: unknown,
  index: number,
  fileNodeIds: Set<string>,
  errors: string[]
): raw is SerializedBlobRecord {
  if (!isPlainObject(raw)) {
    errors.push(`vfsBlobs[${index}] obyekt emas.`);
    return false;
  }
  if (typeof raw.nodeId !== 'string' || !fileNodeIds.has(raw.nodeId)) {
    errors.push(`vfsBlobs[${index}].nodeId mos fayl tuguniga bog‘lanmagan.`);
  }
  if (raw.encoding !== 'utf8' && raw.encoding !== 'base64') {
    errors.push(`vfsBlobs[${index}].encoding noto‘g‘ri.`);
  }
  if (typeof raw.mimeType !== 'string') errors.push(`vfsBlobs[${index}].mimeType yaroqsiz.`);
  if (typeof raw.data !== 'string') {
    errors.push(`vfsBlobs[${index}].data satr bo‘lishi kerak.`);
  } else if (
    raw.encoding === 'base64' &&
    (raw.data.length % 4 !== 0 || !VALID_BASE64_RE.test(raw.data))
  ) {
    errors.push(`vfsBlobs[${index}].data yaroqli Base64 emas.`);
  }
  return errors.length === 0;
}

function validateSettings(raw: unknown, errors: string[]): raw is SettingsSnapshot {
  if (!isPlainObject(raw)) {
    errors.push('settings bo‘limi obyekt emas.');
    return false;
  }
  if (typeof raw.theme !== 'string' || !VALID_THEMES.has(raw.theme)) {
    errors.push('settings.theme qiymati noto‘g‘ri.');
  }
  if (typeof raw.dockSize !== 'string' || !VALID_DOCK_SIZES.has(raw.dockSize)) {
    errors.push('settings.dockSize qiymati noto‘g‘ri.');
  }
  if (typeof raw.wallpaperId !== 'string') errors.push('settings.wallpaperId noto‘g‘ri.');
  if (typeof raw.accentColor !== 'string') errors.push('settings.accentColor noto‘g‘ri.');
  if (
    typeof raw.dockAutoHide !== 'boolean' ||
    typeof raw.reduceMotion !== 'boolean' ||
    typeof raw.dndMode !== 'boolean'
  ) {
    errors.push('settings boolean maydonlari noto‘g‘ri.');
  }
  if (!Array.isArray(raw.pinnedApps) || raw.pinnedApps.some((id) => typeof id !== 'string')) {
    errors.push('settings.pinnedApps massiv emas.');
  }
  if (raw.dockPosition !== undefined && (typeof raw.dockPosition !== 'string' || !VALID_DOCK_POSITIONS.has(raw.dockPosition))) {
    errors.push('settings.dockPosition qiymati noto‘g‘ri.');
  }
  if (raw.dockMagnification !== undefined && typeof raw.dockMagnification !== 'boolean') {
    errors.push('settings.dockMagnification boolean bo‘lishi kerak.');
  }
  if (raw.dockAnimation !== undefined && typeof raw.dockAnimation !== 'boolean') {
    errors.push('settings.dockAnimation boolean bo‘lishi kerak.');
  }
  if (raw.showDesktopIcons !== undefined && typeof raw.showDesktopIcons !== 'boolean') {
    errors.push('settings.showDesktopIcons boolean bo‘lishi kerak.');
  }
  if (
    raw.desktopIconSize !== undefined &&
    (typeof raw.desktopIconSize !== 'string' || !VALID_DESKTOP_ICON_SIZES.has(raw.desktopIconSize))
  ) {
    errors.push('settings.desktopIconSize qiymati noto‘g‘ri.');
  }
  if (
    raw.desktopSortBy !== undefined &&
    (typeof raw.desktopSortBy !== 'string' || !VALID_DESKTOP_SORTS.has(raw.desktopSortBy))
  ) {
    errors.push('settings.desktopSortBy qiymati noto‘g‘ri.');
  }
  return errors.length === 0;
}

/**
 * Future migration hook for older backup schema versions.
 */
function migrateBackupPayload(raw: Record<string, unknown>): NexusBackupPayloadV1 {
  const version = raw.schemaVersion;
  switch (version) {
    case 1:
      return raw as unknown as NexusBackupPayloadV1;
    default:
      throw new NexusError({
        code: 'INVALID_BACKUP',
        message: `Unsupported backup schemaVersion: ${String(version)}`,
        userMessage: `Ushbu backup versiyasi (${String(version)}) qo‘llab-quvvatlanmaydi.`,
      });
  }
}

export function validateBackupPayload(input: unknown): BackupValidationResult {
  const errors: string[] = [];
  let parsed: unknown = input;

  if (typeof input === 'string') {
    try {
      parsed = JSON.parse(input);
    } catch {
      return { valid: false, errors: ['Fayl yaroqli JSON formatida emas.'] };
    }
  }

  if (!isPlainObject(parsed)) {
    return { valid: false, errors: ['Backup ildiz strukturasi obyekt bo‘lishi kerak.'] };
  }

  if (parsed.app !== NEXUS_BACKUP_APP_ID) {
    errors.push('Bu fayl Nexus OS backup fayli emas (app identifikatori mos kelmadi).');
  }

  if (!isFiniteNumber(parsed.schemaVersion) || parsed.schemaVersion < 1) {
    errors.push('schemaVersion maydoni yo‘q yoki noto‘g‘ri.');
  } else if (parsed.schemaVersion > NEXUS_BACKUP_SCHEMA_VERSION) {
    errors.push(
      `Backup versiyasi (${parsed.schemaVersion}) joriy tizim versiyasidan (${NEXUS_BACKUP_SCHEMA_VERSION}) yangiroq.`
    );
  }

  if (!isFiniteNumber(parsed.exportedAt)) {
    errors.push('exportedAt vaqt tamg‘asi noto‘g‘ri.');
  }

  if (!isPlainObject(parsed.db)) {
    errors.push('db bo‘limi mavjud emas.');
    return { valid: false, errors };
  }

  const { vfsNodes, vfsBlobs, calendarEvents, mediaPlaylists, notifications } = parsed.db;
  if (!Array.isArray(vfsNodes)) errors.push('db.vfsNodes massiv emas.');
  if (!Array.isArray(vfsBlobs)) errors.push('db.vfsBlobs massiv emas.');
  if (!Array.isArray(calendarEvents)) errors.push('db.calendarEvents massiv emas.');
  if (!Array.isArray(mediaPlaylists)) errors.push('db.mediaPlaylists massiv emas.');
  if (!Array.isArray(notifications)) errors.push('db.notifications massiv emas.');

  const nodeIds = new Set<string>();
  const fileNodeIds = new Set<string>();

  if (Array.isArray(vfsNodes)) {
    vfsNodes.forEach((node, idx) => {
      validateVfsNode(node, idx, errors);
      if (isPlainObject(node) && typeof node.id === 'string') {
        if (nodeIds.has(node.id)) {
          errors.push(`Takroriy vfsNodes ID topildi: ${node.id}`);
        }
        nodeIds.add(node.id);
        if (node.kind === 'file') {
          fileNodeIds.add(node.id);
        }
      }
    });

    // Verify parent references stay consistent within backup
    vfsNodes.forEach((node, idx) => {
      if (isPlainObject(node) && typeof node.parentId === 'string' && !nodeIds.has(node.parentId)) {
        errors.push(`vfsNodes[${idx}] mavjud bo‘lmagan parentId (${node.parentId}) ga ishora qilmoqda.`);
      }
    });
  }

  if (Array.isArray(vfsBlobs)) {
    vfsBlobs.forEach((blob, idx) => {
      validateSerializedBlob(blob, idx, fileNodeIds, errors);
    });
  }

  validateSettings(parsed.settings, errors);

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const migrated = migrateBackupPayload(parsed);
  return { valid: true, errors: [], payload: migrated };
}

export function createBackupService(deps: BackupServiceDeps = {}) {
  const db = deps.db ?? nexusDb;
  const storageKey = deps.storageKey ?? SETTINGS_STORAGE_KEY;
  const getSettings = deps.getSettings ?? (() => useSettingsStore.getState().getSnapshot());
  const applySettings = deps.applySettings ?? ((s) => useSettingsStore.getState().applySnapshot(s));
  const resetSettings = deps.resetSettings ?? (() => useSettingsStore.getState().resetToDefaults());

  async function captureRollbackSnapshot(): Promise<InternalRollbackSnapshot> {
    await ensureDbOpen(db);
    const [vfsNodes, vfsBlobs, calendarEvents, mediaPlaylists, notifications, tasks] =
      await db.transaction(
        'r',
        [db.vfsNodes, db.vfsBlobs, db.calendarEvents, db.mediaPlaylists, db.notifications, db.tasks],
        async () =>
          Promise.all([
            db.vfsNodes.toArray(),
            db.vfsBlobs.toArray(),
            db.calendarEvents.toArray(),
            db.mediaPlaylists.toArray(),
            db.notifications.toArray(),
            db.tasks.toArray(),
          ])
      );

    const rawLocalStorageSettings =
      typeof localStorage !== 'undefined' ? localStorage.getItem(storageKey) : null;

    return {
      vfsNodes,
      vfsBlobs,
      calendarEvents,
      mediaPlaylists,
      notifications,
      tasks,
      rawLocalStorageSettings,
      settingsSnapshot: getSettings(),
    };
  }

  async function restoreRollbackSnapshot(snapshot: InternalRollbackSnapshot): Promise<void> {
    try {
      await db.transaction(
        'rw',
        [db.vfsNodes, db.vfsBlobs, db.calendarEvents, db.mediaPlaylists, db.notifications, db.tasks],
        async () => {
          await Promise.all([
            db.vfsNodes.clear(),
            db.vfsBlobs.clear(),
            db.calendarEvents.clear(),
            db.mediaPlaylists.clear(),
            db.notifications.clear(),
            db.tasks.clear(),
          ]);

          if (snapshot.vfsNodes.length) await db.vfsNodes.bulkPut(snapshot.vfsNodes);
          if (snapshot.vfsBlobs.length) await db.vfsBlobs.bulkPut(snapshot.vfsBlobs);
          if (snapshot.calendarEvents.length) await db.calendarEvents.bulkPut(snapshot.calendarEvents);
          if (snapshot.mediaPlaylists.length) await db.mediaPlaylists.bulkPut(snapshot.mediaPlaylists);
          if (snapshot.notifications.length) await db.notifications.bulkPut(snapshot.notifications);
          if (snapshot.tasks.length) await db.tasks.bulkPut(snapshot.tasks);
        }
      );

      if (typeof localStorage !== 'undefined') {
        if (snapshot.rawLocalStorageSettings === null) {
          localStorage.removeItem(storageKey);
        } else {
          localStorage.setItem(storageKey, snapshot.rawLocalStorageSettings);
        }
      }
      applySettings(snapshot.settingsSnapshot);
    } catch (rollbackErr) {
      throw new NexusError({
        code: 'BACKUP_ROLLBACK_FAILED',
        message: rollbackErr instanceof Error ? rollbackErr.message : 'Rollback failed',
        userMessage: 'Backup xatosidan keyin avvalgi holatni tiklashda jiddiy xatolik yuz berdi.',
        recoverable: false,
        cause: rollbackErr,
      });
    }
  }

  return {
    async exportBackup(): Promise<NexusBackupPayloadV1> {
      try {
        await ensureDbOpen(db);
        const [vfsNodes, rawBlobs, calendarEvents, mediaPlaylists, notifications, tasks] =
          await db.transaction(
            'r',
            [db.vfsNodes, db.vfsBlobs, db.calendarEvents, db.mediaPlaylists, db.notifications, db.tasks],
            async () =>
              Promise.all([
                db.vfsNodes.toArray(),
                db.vfsBlobs.toArray(),
                db.calendarEvents.toArray(),
                db.mediaPlaylists.toArray(),
                db.notifications.toArray(),
                db.tasks.toArray(),
              ])
          );

        const nodeMimeById = new Map(vfsNodes.map((n) => [n.id, n.mimeType]));
        const serializedBlobs: SerializedBlobRecord[] = await Promise.all(
          rawBlobs.map(async (rec) => {
            const mimeType = nodeMimeById.get(rec.nodeId) ?? 'application/octet-stream';
            if (typeof rec.content === 'string') {
              return {
                nodeId: rec.nodeId,
                encoding: 'utf8',
                mimeType,
                data: rec.content,
              };
            }
            const buffer = await rec.content.arrayBuffer();
            return {
              nodeId: rec.nodeId,
              encoding: 'base64',
              mimeType: rec.content.type || mimeType,
              data: bytesToBase64(new Uint8Array(buffer)),
            };
          })
        );

        return {
          app: NEXUS_BACKUP_APP_ID,
          schemaVersion: NEXUS_BACKUP_SCHEMA_VERSION,
          exportedAt: Date.now(),
          db: {
            vfsNodes,
            vfsBlobs: serializedBlobs,
            calendarEvents,
            mediaPlaylists,
            notifications,
            tasks,
          },
          settings: getSettings(),
        };
      } catch (err) {
        throw normalizeNexusError(err, 'Backup eksport qilishda xatolik yuz berdi.');
      }
    },

    async exportBackupJson(): Promise<string> {
      const payload = await this.exportBackup();
      return JSON.stringify(payload, null, 2);
    },

    prepareBackupImport(rawInput: string | unknown): PreparedBackupImport {
      const validation = validateBackupPayload(rawInput);
      if (!validation.valid || !validation.payload) {
        throw new NexusError({
          code: 'INVALID_BACKUP',
          message: `Invalid backup: ${validation.errors.join('; ')}`,
          userMessage: `Backup fayli yaroqsiz: ${validation.errors[0] ?? 'struktura xatosi.'}`,
        });
      }

      const { payload } = validation;
      return {
        payload,
        summary: {
          schemaVersion: payload.schemaVersion,
          exportedAt: payload.exportedAt,
          nodeCount: payload.db.vfsNodes.length,
          blobCount: payload.db.vfsBlobs.length,
          calendarEventCount: payload.db.calendarEvents.length,
          playlistCount: payload.db.mediaPlaylists.length,
          notificationCount: payload.db.notifications.length,
          requiresConfirmation: true,
        },
      };
    },

    /**
     * Imports a validated backup payload using an explicit confirmation gate
     * and full rollback protection across both IndexedDB and localStorage.
     */
    async importBackup(
      rawOrPayload: string | NexusBackupPayloadV1,
      options: {
        confirmed: boolean;
        /** Test hook to simulate a failure when writing settings after IndexedDB commit */
        onBeforeApplySettings?: () => void;
      }
    ): Promise<BackupImportSummary> {
      if (!options.confirmed) {
        throw new NexusError({
          code: 'INVALID_BACKUP',
          message: 'Backup import requires explicit confirmation',
          userMessage: 'Mavjud ma’lumotlar ustiga yozishdan oldin tasdiqlash talab qilinadi.',
        });
      }

      const prepared = this.prepareBackupImport(rawOrPayload);
      const { payload, summary } = prepared;

      // Decode blobs BEFORE modifying any storage
      const decodedBlobs: VfsBlobRecord[] = payload.db.vfsBlobs.map((item) => ({
        nodeId: item.nodeId,
        content: item.encoding === 'utf8' ? item.data : base64ToBlob(item.data, item.mimeType),
      }));

      const snapshot = await captureRollbackSnapshot();

      try {
        await db.transaction(
          'rw',
          [db.vfsNodes, db.vfsBlobs, db.calendarEvents, db.mediaPlaylists, db.notifications, db.tasks],
          async () => {
            await Promise.all([
              db.vfsNodes.clear(),
              db.vfsBlobs.clear(),
              db.calendarEvents.clear(),
              db.mediaPlaylists.clear(),
              db.notifications.clear(),
              db.tasks.clear(),
            ]);

            if (payload.db.vfsNodes.length) await db.vfsNodes.bulkPut(payload.db.vfsNodes);
            if (decodedBlobs.length) await db.vfsBlobs.bulkPut(decodedBlobs);
            if (payload.db.calendarEvents.length) await db.calendarEvents.bulkPut(payload.db.calendarEvents);
            if (payload.db.mediaPlaylists.length) await db.mediaPlaylists.bulkPut(payload.db.mediaPlaylists);
            if (payload.db.notifications.length) await db.notifications.bulkPut(payload.db.notifications);
            if (Array.isArray(payload.db.tasks) && payload.db.tasks.length) {
              await db.tasks.bulkPut(payload.db.tasks);
            }
          }
        );
      } catch (dbErr) {
        // IndexedDB transaction rolled back automatically; localStorage was never modified
        throw normalizeNexusError(dbErr, 'Backup ma’lumotlarini bazaga yozishda xatolik yuz berdi.');
      }

      // IndexedDB committed; now apply localStorage/settings with explicit rollback if it fails
      try {
        options.onBeforeApplySettings?.();
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(
            storageKey,
            JSON.stringify({ state: payload.settings, version: 0 })
          );
        }
        applySettings(payload.settings);
      } catch (settingsErr) {
        await restoreRollbackSnapshot(snapshot);
        throw normalizeNexusError(
          settingsErr,
          'Sozlamalarni saqlashda xatolik yuz berdi, avvalgi barcha ma’lumotlar tiklandi.'
        );
      }

      return summary;
    },

    async resetAllData(options: { confirmed: boolean }): Promise<void> {
      if (!options.confirmed) {
        throw new NexusError({
          code: 'SYSTEM_PROTECTED',
          message: 'Factory reset requires explicit confirmation',
          userMessage: 'Barcha ma’lumotlarni tozalashdan oldin tasdiqlash talab qilinadi.',
        });
      }

      try {
        await ensureDbOpen(db);
        await db.transaction(
          'rw',
          [db.vfsNodes, db.vfsBlobs, db.calendarEvents, db.mediaPlaylists, db.notifications, db.tasks],
          async () => {
            await Promise.all([
              db.vfsNodes.clear(),
              db.vfsBlobs.clear(),
              db.calendarEvents.clear(),
              db.mediaPlaylists.clear(),
              db.notifications.clear(),
              db.tasks.clear(),
            ]);
          }
        );

        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem(storageKey);
        }
        resetSettings();
        await seedDatabase(db);
      } catch (err) {
        throw normalizeNexusError(err, 'Tizimni boshlang‘ich holatga qaytarishda xatolik yuz berdi.');
      }
    },
  };
}

export { createDefaultSettingsSnapshot };
export const backupService = createBackupService();
