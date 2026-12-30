import { useCallback, useEffect, useMemo, useState } from 'react';
import { liveQuery } from 'dexie';
import {
  Activity,
  Cpu,
  HardDrive,
  Info,
  Layers,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { StorageTelemetry } from '@/core/types/system.types';
import {
  NEXUS_BOOT_TIMESTAMP,
  NEXUS_OS_BUILD,
  NEXUS_OS_ENVIRONMENT,
  NEXUS_OS_NAME,
  NEXUS_OS_VERSION,
} from '@/core/constants/systemInfo';
import { getAppManifest } from '@/core/registry/appRegistry';
import { nexusDb } from '@/core/storage/db';
import { getStorageTelemetry } from '@/core/storage/telemetryService';
import { useViewportMode } from '@/core/kernel/responsiveHook';
import { formatBytes, formatUptime, resolveEffectiveTheme } from '@/core/utils/formatters';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useWindowStore } from '@/stores/useWindowStore';
import { AppIcon } from '@/shell/shared/AppIcon';
import { getBrowserRuntimeInfo } from './browserInfo';

type SystemInfoTab = 'overview' | 'hardware' | 'storage' | 'health';

const TABS: Array<{ id: SystemInfoTab; label: string; Icon: typeof Info }> = [
  { id: 'overview', label: 'Overview', Icon: Info },
  { id: 'hardware', label: 'Hardware & Browser', Icon: Cpu },
  { id: 'storage', label: 'Storage', Icon: HardDrive },
  { id: 'health', label: 'System Health', Icon: Activity },
];

function InfoRow({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div
      className="flex items-center justify-between gap-4 border-b py-2 last:border-b-0 text-xs"
      style={{ borderColor: 'var(--nx-border-subtle)' }}
    >
      <span className="shrink-0" style={{ color: 'var(--nx-text-muted)' }}>
        {label}
      </span>
      <span
        data-testid={testId}
        className="nx-tabular min-w-0 break-all text-right font-medium"
        style={{ color: 'var(--nx-text-primary)' }}
      >
        {value}
      </span>
    </div>
  );
}

export function SystemInfoApp() {
  const [activeTab, setActiveTab] = useState<SystemInfoTab>('overview');
  const [uptimeMs, setUptimeMs] = useState(() => Date.now() - NEXUS_BOOT_TIMESTAMP);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
    dpr: typeof window !== 'undefined' ? window.devicePixelRatio : 1,
    screenWidth: typeof window !== 'undefined' ? window.screen.width : 1280,
    screenHeight: typeof window !== 'undefined' ? window.screen.height : 800,
    availWidth: typeof window !== 'undefined' ? window.screen.availWidth : 1280,
    availHeight: typeof window !== 'undefined' ? window.screen.availHeight : 800,
    colorDepth: typeof window !== 'undefined' ? window.screen.colorDepth : 24,
  }));
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [telemetry, setTelemetry] = useState<StorageTelemetry | null>(null);

  const theme = useSettingsStore((s) => s.theme);
  const effectiveTheme = resolveEffectiveTheme(theme);
  const viewportMode = useViewportMode();
  const windows = useWindowStore((s) => s.windows);
  const zOrder = useWindowStore((s) => s.zOrder);

  const runtimeInfo = useMemo(() => getBrowserRuntimeInfo(), []);

  const refreshTelemetry = useCallback(async () => {
    try {
      const data = await getStorageTelemetry();
      setTelemetry(data);
    } catch {
      // Keep previous telemetry if unavailable
    }
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setUptimeMs(Date.now() - NEXUS_BOOT_TIMESTAMP);
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleResize = (): void => {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
        dpr: window.devicePixelRatio,
        screenWidth: window.screen.width,
        screenHeight: window.screen.height,
        availWidth: window.screen.availWidth,
        availHeight: window.screen.availHeight,
        colorDepth: window.screen.colorDepth,
      });
    };
    const handleOnline = (): void => setIsOnline(true);
    const handleOffline = (): void => setIsOnline(false);

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    void refreshTelemetry();
    const sub = liveQuery(() => nexusDb.vfsNodes.count()).subscribe({
      next: () => {
        void refreshTelemetry();
      },
    });
    return () => sub.unsubscribe();
  }, [refreshTelemetry]);

  const openWindowsList = useMemo(() => Object.values(windows), [windows]);
  const runningAppIds = useMemo(
    () => Array.from(new Set(openWindowsList.map((w) => w.appId))),
    [openWindowsList]
  );
  const minimizedCount = useMemo(
    () => openWindowsList.filter((w) => w.isMinimized).length,
    [openWindowsList]
  );

  return (
    <div
      data-testid="system-info-app"
      className="flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
    >
      {/* Top Hero & Tab Strip */}
      <div
        className="border-b px-4 pt-4 pb-2.5 space-y-3"
        style={{
          borderColor: 'var(--nx-border-subtle)',
          backgroundColor: 'var(--nx-bg-window-header)',
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
              style={{
                background: 'linear-gradient(155deg, var(--nx-accent), var(--nx-accent-hover))',
              }}
            >
              <Layers size={22} />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold">{NEXUS_OS_NAME}</h2>
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                  style={{
                    backgroundColor: 'var(--nx-accent-soft)',
                    color: 'var(--nx-accent)',
                  }}
                >
                  v{NEXUS_OS_VERSION}
                </span>
              </div>
              <p className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
                Build {NEXUS_OS_BUILD} · {NEXUS_OS_ENVIRONMENT}
              </p>
            </div>
          </div>

          <div
            className="hidden sm:flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              backgroundColor: 'var(--nx-bg-elevated)',
              color: isOnline ? 'var(--nx-success)' : 'var(--nx-warning)',
            }}
          >
            {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
            <span>{isOnline ? 'Online' : 'Offline'}</span>
          </div>
        </div>

        <nav aria-label="System Information bo‘limlari" className="flex items-center gap-1 overflow-x-auto">
          {TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`sysinfo-tab-${id}`}
                onClick={() => setActiveTab(id)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--nx-accent)' : 'transparent',
                  color: active ? 'var(--nx-accent-contrast)' : 'var(--nx-text-secondary)',
                }}
              >
                <Icon size={13} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Body */}
      <main className="flex-1 overflow-y-auto p-4">
        {activeTab === 'overview' && (
          <div
            data-testid="sysinfo-panel-overview"
            className="rounded-xl border px-4 py-2"
            style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-subtle)' }}
          >
            <InfoRow label="Operatsion tizim" value={NEXUS_OS_NAME} />
            <InfoRow label="Versiya / Build" value={`${NEXUS_OS_VERSION} (${NEXUS_OS_BUILD})`} />
            <InfoRow label="Muhit" value={NEXUS_OS_ENVIRONMENT} />
            <InfoRow label="Brauzer" value={runtimeInfo.browserName} testId="sysinfo-browser-name" />
            <InfoRow label="Brauzer versiyasi" value={runtimeInfo.browserVersion} />
            <InfoRow label="Platforma" value={runtimeInfo.platform} />
            <InfoRow label="Ekran o‘lchami" value={`${viewport.screenWidth} × ${viewport.screenHeight}`} />
            <InfoRow label="Viewport o‘lchami" value={`${viewport.width} × ${viewport.height}`} testId="sysinfo-viewport" />
            <InfoRow label="Device Pixel Ratio" value={`${viewport.dpr}x`} />
            <InfoRow
              label="Joriy tema"
              value={theme === 'system' ? `System (${effectiveTheme})` : effectiveTheme === 'dark' ? 'Dark' : 'Light'}
            />
            <InfoRow label="Uptime" value={formatUptime(uptimeMs)} testId="sysinfo-uptime" />
          </div>
        )}

        {activeTab === 'hardware' && (
          <div className="space-y-3" data-testid="sysinfo-panel-hardware">
            <div
              className="rounded-xl border px-4 py-2"
              style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-subtle)' }}
            >
              <InfoRow label="CPU mantiqiy yadrolari" value={runtimeInfo.cpuCores} testId="sysinfo-cpu-cores" />
              <InfoRow label="Qurilma xotirasi (Device Memory)" value={runtimeInfo.deviceMemory} />
              <InfoRow label="Tarmoq holati" value={isOnline ? 'Online' : 'Offline'} />
              <InfoRow label="Til" value={runtimeInfo.language} />
              <InfoRow label="Vaqt mintaqasi" value={runtimeInfo.timezone} />
              <InfoRow
                label="Mavjud ekran maydoni"
                value={`${viewport.availWidth} × ${viewport.availHeight} (${viewport.colorDepth}-bit)`}
              />
              <InfoRow label="Saqlash kvotasi (Taxminiy)" value={formatBytes(telemetry?.quotaBytes)} />
            </div>
            <p className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
              Izoh: Brauzer xavfsizlik modeli sababli fizik RAM, CPU harorati va disk modeli kabi quyi darajadagi apparat ko‘rsatkichlari o‘qilmaydi va taxmin qilinmaydi.
            </p>
          </div>
        )}

        {activeTab === 'storage' && (
          <div className="space-y-3" data-testid="sysinfo-panel-storage">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
                IndexedDB va Brauzer xotirasi
              </span>
              <button
                type="button"
                onClick={() => void refreshTelemetry()}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-subtle)' }}
              >
                <RefreshCw size={12} />
                Yangilash
              </button>
            </div>

            <div
              className="rounded-xl border px-4 py-2"
              style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-subtle)' }}
            >
              <InfoRow label="Foydalanilgan joy (Taxminiy)" value={formatBytes(telemetry?.usageBytes)} />
              <InfoRow label="Umumiy kvota (Taxminiy)" value={formatBytes(telemetry?.quotaBytes)} />
              <InfoRow
                label="Storage Persistence"
                value={
                  telemetry?.persisted === true
                    ? 'Doimiy (Granted)'
                    : telemetry?.persisted === false
                      ? 'Standart'
                      : 'Unsupported'
                }
              />
              <InfoRow
                label="VFS tugunlari soni"
                value={String(telemetry?.indexedDbBreakdown.nodeCount ?? '—')}
                testId="sysinfo-vfs-nodes"
              />
              <InfoRow
                label="VFS fayllar hajmi"
                value={formatBytes(telemetry?.indexedDbBreakdown.blobBytes)}
              />
              <InfoRow
                label="Tadbirlar / Vazifalar"
                value={
                  telemetry
                    ? `${telemetry.indexedDbBreakdown.calendarEventCount} / ${telemetry.indexedDbBreakdown.taskCount}`
                    : '—'
                }
              />
              <InfoRow
                label="Pleylist / Bildirishnomalar"
                value={
                  telemetry
                    ? `${telemetry.indexedDbBreakdown.playlistCount} / ${telemetry.indexedDbBreakdown.notificationCount}`
                    : '—'
                }
              />
              <InfoRow
                label="LocalStorage hajmi"
                value={formatBytes(telemetry?.localStorageBytes)}
              />
            </div>
          </div>
        )}

        {activeTab === 'health' && (
          <div className="space-y-3" data-testid="sysinfo-panel-health">
            <div
              className="rounded-xl border px-4 py-2"
              style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-subtle)' }}
            >
              <InfoRow
                label="Tizim holati"
                value={isOnline ? 'Barqaror (Online)' : 'Avtonom rejim (Offline)'}
              />
              <InfoRow label="Ochiq oynalar soni" value={String(zOrder.length)} testId="sysinfo-open-windows" />
              <InfoRow label="Minimallashtirilgan oynalar" value={String(minimizedCount)} />
              <InfoRow label="Faol ilovalar soni" value={String(runningAppIds.length)} />
              <InfoRow
                label="Desktop rejimi"
                value={viewportMode.charAt(0).toUpperCase() + viewportMode.slice(1)}
              />
              <InfoRow label="Brauzer tarmog‘i" value={isOnline ? 'Ulangan' : 'Ulanmagan'} />
            </div>

            {runningAppIds.length > 0 && (
              <div
                className="rounded-xl border p-3 space-y-2"
                style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-subtle)' }}
              >
                <div className="text-[11px] font-semibold" style={{ color: 'var(--nx-text-secondary)' }}>
                  Ishlayotgan ilovalar
                </div>
                <div className="flex flex-wrap gap-2">
                  {runningAppIds.map((appId) => {
                    const manifest = getAppManifest(appId);
                    return (
                      <div
                        key={appId}
                        className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs"
                        style={{
                          borderColor: 'var(--nx-border-subtle)',
                          backgroundColor: 'var(--nx-bg-elevated)',
                        }}
                      >
                        <AppIcon appId={appId} size="xs" />
                        <span>{manifest.title}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
