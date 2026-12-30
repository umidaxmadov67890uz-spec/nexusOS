import type { StorageTelemetry } from '@/core/types/system.types';
import { normalizeNexusError } from '@/core/errors/nexusError';
import { ensureDbOpen, nexusDb, type NexusDatabase } from './db';

export interface PersistentStorageResult {
  supported: boolean;
  persisted: boolean;
  message: string;
}

function measureLocalStorageBytes(): number {
  if (typeof localStorage === 'undefined') {
    return 0;
  }
  let totalChars = 0;
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key !== null) {
      const value = localStorage.getItem(key) ?? '';
      totalChars += key.length + value.length;
    }
  }
  // Browser localStorage quotas count UTF-16 code units (2 bytes per char)
  return totalChars * 2;
}

export async function isStoragePersisted(): Promise<boolean | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persisted) {
    return null;
  }
  try {
    return await navigator.storage.persisted();
  } catch {
    return null;
  }
}

export async function requestPersistentStorage(): Promise<PersistentStorageResult> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return {
      supported: false,
      persisted: false,
      message: 'Ushbu brauzer navigator.storage.persist() API ni qo‘llab-quvvatlamaydi.',
    };
  }

  try {
    const granted = await navigator.storage.persist();
    return {
      supported: true,
      persisted: granted,
      message: granted
        ? 'Doimiy saqlash (Persistent Storage) ruxsati berildi.'
        : 'Brauzer hozircha doimiy saqlash ruxsatini bermadi.',
    };
  } catch (err) {
    const normalized = normalizeNexusError(err, 'Persistent Storage so‘rovida xatolik yuz berdi.');
    return {
      supported: true,
      persisted: false,
      message: normalized.userMessage,
    };
  }
}

export async function getStorageTelemetry(db: NexusDatabase = nexusDb): Promise<StorageTelemetry> {
  try {
    await ensureDbOpen(db);

    const [nodeCount, blobs, calendarEventCount, taskCount, playlistCount, notificationCount] =
      await Promise.all([
        db.vfsNodes.count(),
        db.vfsBlobs.toArray(),
        db.calendarEvents.count(),
        db.tasks.count(),
        db.mediaPlaylists.count(),
        db.notifications.count(),
      ]);

    const encoder = new TextEncoder();
    let blobBytes = 0;
    for (const record of blobs) {
      blobBytes +=
        typeof record.content === 'string'
          ? encoder.encode(record.content).byteLength
          : record.content.size;
    }

    let usageBytes: number | null = null;
    let quotaBytes: number | null = null;
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      try {
        const estimate = await navigator.storage.estimate();
        usageBytes = typeof estimate.usage === 'number' ? estimate.usage : null;
        quotaBytes = typeof estimate.quota === 'number' ? estimate.quota : null;
      } catch {
        usageBytes = null;
        quotaBytes = null;
      }
    }

    const persisted = await isStoragePersisted();

    return {
      isEstimated: true,
      usageBytes,
      quotaBytes,
      persisted,
      indexedDbBreakdown: {
        nodeCount,
        blobBytes,
        calendarEventCount,
        taskCount,
        playlistCount,
        notificationCount,
      },
      localStorageBytes: measureLocalStorageBytes(),
    };
  } catch (err) {
    throw normalizeNexusError(err, 'Xotira telemetriyasini o‘qib bo‘lmadi.');
  }
}
