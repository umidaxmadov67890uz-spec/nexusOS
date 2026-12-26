import { Suspense, lazy, useState } from 'react';
import type { WindowState } from '@/core/types/window.types';
import { getAppManifest } from '@/core/registry/appRegistry';
import { AppIcon } from '@/shell/shared/AppIcon';

const FileManagerApp = lazy(() =>
  import('@/apps/FileManager/FileManagerApp').then((m) => ({ default: m.FileManagerApp }))
);
const RecycleBinApp = lazy(() =>
  import('@/apps/RecycleBin/RecycleBinApp').then((m) => ({ default: m.RecycleBinApp }))
);
const SettingsApp = lazy(() =>
  import('@/apps/Settings/SettingsApp').then((m) => ({ default: m.SettingsApp }))
);
const SystemInfoApp = lazy(() =>
  import('@/apps/SystemInfo/SystemInfoApp').then((m) => ({ default: m.SystemInfoApp }))
);

interface WindowContentProps {
  win: WindowState;
}

function AppLoadingFallback({ title }: { title: string }) {
  return (
    <div
      className="flex h-full w-full items-center justify-center text-xs"
      style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-muted)' }}
    >
      {title} yuklanmoqda...
    </div>
  );
}

/**
 * Routes each window to its lazy-loaded Core System Application (Phase 4)
 * or Phase 3 placeholder workspace for upcoming apps (Phase 5).
 */
export function WindowContent({ win }: WindowContentProps) {
  const manifest = getAppManifest(win.appId);
  const [scratchText, setScratchText] = useState('');

  // Controlled trigger solely for testing WindowErrorBoundary isolation
  if (win.launchParams?.query === '__trigger_test_error__') {
    throw new Error('Simulated runtime crash inside window for ErrorBoundary verification.');
  }

  if (win.appId === 'file-manager') {
    return (
      <Suspense fallback={<AppLoadingFallback title={manifest.title} />}>
        <FileManagerApp win={win} />
      </Suspense>
    );
  }

  if (win.appId === 'recycle-bin') {
    return (
      <Suspense fallback={<AppLoadingFallback title={manifest.title} />}>
        <RecycleBinApp />
      </Suspense>
    );
  }

  if (win.appId === 'settings') {
    return (
      <Suspense fallback={<AppLoadingFallback title={manifest.title} />}>
        <SettingsApp win={win} />
      </Suspense>
    );
  }

  if (win.appId === 'system-info') {
    return (
      <Suspense fallback={<AppLoadingFallback title={manifest.title} />}>
        <SystemInfoApp />
      </Suspense>
    );
  }

  return (
    <div
      className="flex h-full w-full flex-col justify-between overflow-auto p-5"
      style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <AppIcon appId={win.appId} size="lg" />
          <div>
            <h2 className="text-base font-semibold tracking-tight">{manifest.title}</h2>
            <p className="text-xs" style={{ color: 'var(--nx-text-secondary)' }}>
              {manifest.description}
            </p>
          </div>
        </div>

        <div
          className="rounded-xl border p-4 text-xs space-y-2"
          style={{
            backgroundColor: 'var(--nx-bg-subtle)',
            borderColor: 'var(--nx-border-subtle)',
            color: 'var(--nx-text-secondary)',
          }}
        >
          <p className="font-medium" style={{ color: 'var(--nx-text-primary)' }}>
            Ilova oynasi faol
          </p>
          <p>
            To‘liq {manifest.title} interfeysi keyingi bosqichda ushbu oyna ichiga joylashtiriladi.
          </p>
          {win.launchParams?.nodeId && (
            <p className="font-mono text-[11px]" style={{ color: 'var(--nx-accent)' }}>
              Tanlangan fayl ID: {win.launchParams.nodeId}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`scratch-${win.id}`}
            className="block text-xs font-medium"
            style={{ color: 'var(--nx-text-secondary)' }}
          >
            Oyna holati (Minimize/Restore tekshiruvi uchun vaqtinchalik maydon)
          </label>
          <input
            id={`scratch-${win.id}`}
            type="text"
            value={scratchText}
            onChange={(e) => setScratchText(e.target.value)}
            placeholder="Matn yozing va oynani minimallashtirib tekshiring..."
            className="w-full rounded-lg border px-3 py-2 text-xs"
            style={{
              backgroundColor: 'var(--nx-bg-window)',
              borderColor: 'var(--nx-border-subtle)',
              color: 'var(--nx-text-primary)',
            }}
          />
        </div>
      </div>

      <div
        className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-[11px]"
        style={{ borderColor: 'var(--nx-border-subtle)', color: 'var(--nx-text-muted)' }}
      >
        <span>Rejim: {manifest.singleton ? 'Singleton' : 'Multi-instance'}</span>
        <span>
          Minimal o‘lcham: {manifest.minSize.width}×{manifest.minSize.height}
        </span>
      </div>
    </div>
  );
}
