import { Suspense, lazy } from 'react';
import type { WindowState } from '@/core/types/window.types';
import { getAppManifest } from '@/core/registry/appRegistry';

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
const NotesApp = lazy(() =>
  import('@/apps/Notes/NotesApp').then((m) => ({ default: m.NotesApp }))
);
const CalculatorApp = lazy(() =>
  import('@/apps/Calculator/CalculatorApp').then((m) => ({ default: m.CalculatorApp }))
);
const CalendarApp = lazy(() =>
  import('@/apps/Calendar/CalendarApp').then((m) => ({ default: m.CalendarApp }))
);
const TaskManagerApp = lazy(() =>
  import('@/apps/TaskManager/TaskManagerApp').then((m) => ({ default: m.TaskManagerApp }))
);
const AppLauncherApp = lazy(() =>
  import('@/apps/AppLauncher/AppLauncherApp').then((m) => ({ default: m.AppLauncherApp }))
);
const NotificationCenterApp = lazy(() =>
  import('@/apps/NotificationCenter/NotificationCenterApp').then((m) => ({
    default: m.NotificationCenterApp,
  }))
);
const MediaPlayerApp = lazy(() =>
  import('@/apps/MediaPlayer/MediaPlayerApp').then((m) => ({ default: m.MediaPlayerApp }))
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
 * Routes each window to its lazy-loaded Nexus OS application.
 */
export function WindowContent({ win }: WindowContentProps) {
  const manifest = getAppManifest(win.appId);

  // Controlled trigger solely for testing WindowErrorBoundary isolation
  if (win.launchParams?.query === '__trigger_test_error__') {
    throw new Error('Simulated runtime crash inside window for ErrorBoundary verification.');
  }

  const content = (() => {
    switch (win.appId) {
      case 'file-manager':
        return <FileManagerApp win={win} />;
      case 'recycle-bin':
        return <RecycleBinApp />;
      case 'settings':
        return <SettingsApp win={win} />;
      case 'system-info':
        return <SystemInfoApp />;
      case 'notes':
        return <NotesApp win={win} />;
      case 'calculator':
        return <CalculatorApp />;
      case 'calendar':
        return <CalendarApp win={win} />;
      case 'task-manager':
        return <TaskManagerApp win={win} />;
      case 'app-launcher':
        return <AppLauncherApp win={win} />;
      case 'notification-center':
        return <NotificationCenterApp win={win} />;
      case 'media-player':
        return <MediaPlayerApp win={win} />;
      default:
        return null;
    }
  })();

  return <Suspense fallback={<AppLoadingFallback title={manifest.title} />}>{content}</Suspense>;
}
