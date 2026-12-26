import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, RefreshCw, RotateCcw, ShieldCheck, Upload } from 'lucide-react';
import type { StorageTelemetry } from '@/core/types/system.types';
import { backupService } from '@/core/storage/backupService';
import { getStorageTelemetry, requestPersistentStorage } from '@/core/storage/telemetryService';
import { normalizeNexusError } from '@/core/errors/nexusError';
import { formatBytes, formatDateTime, triggerBlobDownload } from '@/core/utils/formatters';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { useNotificationStore } from '@/stores/useNotificationStore';
import { SettingCard } from './SettingControls';

export function StorageBackupSection() {
  const [telemetry, setTelemetry] = useState<StorageTelemetry | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const openConfirmDialog = useDesktopStore((s) => s.openConfirmDialog);
  const pushNotification = useNotificationStore((s) => s.pushNotification);

  const refreshTelemetry = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getStorageTelemetry();
      setTelemetry(data);
    } catch (err) {
      const norm = normalizeNexusError(err);
      pushNotification({ title: 'Telemetriya xatoligi', body: norm.userMessage, level: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pushNotification]);

  useEffect(() => {
    void refreshTelemetry();
  }, [refreshTelemetry]);

  const handleRequestPersist = async (): Promise<void> => {
    setBusyAction('persist');
    try {
      const res = await requestPersistentStorage();
      pushNotification({
        title: 'Storage Persistence',
        body: res.message,
        level: res.persisted ? 'success' : 'info',
      });
      await refreshTelemetry();
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportBackup = async (): Promise<void> => {
    setBusyAction('export');
    try {
      const json = await backupService.exportBackupJson();
      const blob = new Blob([json], { type: 'application/json' });
      const dateStr = new Date().toISOString().slice(0, 10);
      triggerBlobDownload(blob, `nexus-os-backup-${dateStr}.json`);
      pushNotification({
        title: 'Backup yaratildi',
        body: 'Barcha fayllar va sozlamalar JSON formatida yuklab olindi.',
        level: 'success',
      });
    } catch (err) {
      const norm = normalizeNexusError(err);
      pushNotification({ title: 'Backup xatoligi', body: norm.userMessage, level: 'error' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportFile = async (file: File): Promise<void> => {
    try {
      const text = await file.text();
      const prepared = backupService.prepareBackupImport(text);
      const { summary } = prepared;

      openConfirmDialog({
        title: 'Backup faylini tiklash',
        message: `${formatDateTime(summary.exportedAt)} sanasida yaratilgan backup topildi (${summary.nodeCount} ta fayl/papka, ${summary.blobCount} ta kontent). Joriy barcha ma’lumotlar almashtiriladi. Davom etasizmi?`,
        confirmLabel: 'Tiklashni boshlash',
        destructive: true,
        onConfirm: async () => {
          setBusyAction('import');
          try {
            await backupService.importBackup(prepared.payload, { confirmed: true });
            await refreshTelemetry();
            pushNotification({
              title: 'Backup tiklandi',
              body: `${summary.nodeCount} ta VFS yozuvi va tizim sozlamalari tiklandi.`,
              level: 'success',
            });
          } catch (err) {
            const norm = normalizeNexusError(err);
            pushNotification({ title: 'Import xatoligi', body: norm.userMessage, level: 'error' });
          } finally {
            setBusyAction(null);
          }
        },
      });
    } catch (err) {
      const norm = normalizeNexusError(err);
      pushNotification({ title: 'Yaroqsiz backup', body: norm.userMessage, level: 'error' });
    }
  };

  const handleFactoryReset = (): void => {
    openConfirmDialog({
      title: 'Tizimni boshlang‘ich holatga qaytarish',
      message: 'Barcha fayllar, papkalar, eslatmalar va sozlamalar o‘chiriladi hamda tizim dastlabki holatiga qaytariladi.',
      confirmLabel: 'Tozalash (Factory Reset)',
      destructive: true,
      onConfirm: async () => {
        setBusyAction('reset');
        try {
          await backupService.resetAllData({ confirmed: true });
          await refreshTelemetry();
          pushNotification({
            title: 'Tizim tiklandi',
            body: 'Barcha ma’lumotlar boshlang‘ich holatga qaytarildi.',
            level: 'success',
          });
        } catch (err) {
          const norm = normalizeNexusError(err);
          pushNotification({ title: 'Reset xatoligi', body: norm.userMessage, level: 'error' });
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const usagePercent =
    telemetry?.usageBytes !== null &&
    telemetry?.usageBytes !== undefined &&
    telemetry?.quotaBytes
      ? Math.min(100, Math.round((telemetry.usageBytes / telemetry.quotaBytes) * 1000) / 10)
      : null;

  return (
    <div className="space-y-4">
      <SettingCard
        title="Xotira holati (Storage Telemetry)"
        description="Brauzer Storage API ko‘rsatkichlari taxminiy hisoblanadi"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs">
            <span className="font-semibold nx-tabular">
              {loading ? 'Yuklanmoqda...' : formatBytes(telemetry?.usageBytes)}
            </span>
            <span style={{ color: 'var(--nx-text-muted)' }}>
              {' '}
              / {formatBytes(telemetry?.quotaBytes)}
            </span>
          </div>
          <button
            type="button"
            data-testid="settings-refresh-telemetry"
            onClick={() => void refreshTelemetry()}
            className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium cursor-pointer"
            style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
          >
            <RefreshCw size={12} />
            Yangilash
          </button>
        </div>

        {usagePercent !== null && (
          <div className="h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--nx-bg-elevated)' }}>
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${Math.max(2, usagePercent)}%`,
                backgroundColor: 'var(--nx-accent)',
              }}
            />
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
          <div className="rounded-lg p-2.5" style={{ backgroundColor: 'var(--nx-bg-elevated)' }}>
            <div className="text-[10px]" style={{ color: 'var(--nx-text-muted)' }}>
              Fayl va papkalar
            </div>
            <div className="mt-0.5 font-semibold nx-tabular" data-testid="settings-node-count">
              {telemetry?.indexedDbBreakdown.nodeCount ?? '—'}
            </div>
          </div>
          <div className="rounded-lg p-2.5" style={{ backgroundColor: 'var(--nx-bg-elevated)' }}>
            <div className="text-[10px]" style={{ color: 'var(--nx-text-muted)' }}>
              Saqlangan hajm
            </div>
            <div className="mt-0.5 font-semibold nx-tabular">
              {formatBytes(telemetry?.indexedDbBreakdown.blobBytes)}
            </div>
          </div>
          <div className="rounded-lg p-2.5" style={{ backgroundColor: 'var(--nx-bg-elevated)' }}>
            <div className="text-[10px]" style={{ color: 'var(--nx-text-muted)' }}>
              LocalStorage
            </div>
            <div className="mt-0.5 font-semibold nx-tabular">
              {formatBytes(telemetry?.localStorageBytes)}
            </div>
          </div>
          <div className="rounded-lg p-2.5" style={{ backgroundColor: 'var(--nx-bg-elevated)' }}>
            <div className="text-[10px]" style={{ color: 'var(--nx-text-muted)' }}>
              Persistence
            </div>
            <div className="mt-0.5 font-semibold" data-testid="settings-persistence-status">
              {telemetry?.persisted === true
                ? 'Doimiy'
                : telemetry?.persisted === false
                  ? 'Standart'
                  : 'Unsupported'}
            </div>
          </div>
        </div>

        <div className="pt-1">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleRequestPersist()}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
            style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
          >
            <ShieldCheck size={14} style={{ color: 'var(--nx-accent)' }} />
            Doimiy saqlash (Persistent Storage) so‘rash
          </button>
        </div>
      </SettingCard>

      <SettingCard
        title="Zaxira nusxa (Backup & Restore)"
        description="Barcha VFS fayllar va sozlamalarni JSON faylga saqlang yoki tiklang"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="settings-export-backup-btn"
            disabled={busyAction !== null}
            onClick={() => void handleExportBackup()}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--nx-accent)', color: 'var(--nx-accent-contrast)' }}
          >
            <Download size={13} />
            Backup eksport (JSON)
          </button>

          <button
            type="button"
            data-testid="settings-import-backup-btn"
            disabled={busyAction !== null}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
            style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
          >
            <Upload size={13} />
            Backup import qilish
          </button>

          <input
            ref={fileInputRef}
            data-testid="settings-import-backup-input"
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportFile(file);
              e.target.value = '';
            }}
          />
        </div>
      </SettingCard>

      <SettingCard
        title="Xavfli hudud (Factory Reset)"
        description="Barcha foydalanuvchi ma’lumotlarini o‘chirib tizimni dastlabki holatiga qaytarish"
      >
        <button
          type="button"
          data-testid="settings-factory-reset-btn"
          disabled={busyAction !== null}
          onClick={handleFactoryReset}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
          style={{ backgroundColor: 'var(--nx-danger)' }}
        >
          <RotateCcw size={13} />
          Factory Reset
        </button>
      </SettingCard>
    </div>
  );
}
