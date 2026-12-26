import type { AppId, AppLaunchParams } from './app.types';

export type ThemeMode = 'light' | 'dark' | 'system';

export type AccentColorId = 'blue' | 'indigo' | 'emerald' | 'amber' | 'slate';

export type DockSize = 'sm' | 'md' | 'lg';

export type DockPosition = 'bottom' | 'left' | 'right';

export type DesktopIconSize = 'sm' | 'md' | 'lg';

export type DesktopSortBy = 'manual' | 'name' | 'kind';

export interface SettingsSnapshot {
  theme: ThemeMode;
  wallpaperId: string;
  accentColor: AccentColorId;
  dockSize: DockSize;
  dockPosition?: DockPosition;
  dockAutoHide: boolean;
  dockMagnification?: boolean;
  dockAnimation?: boolean;
  showDesktopIcons?: boolean;
  desktopIconSize?: DesktopIconSize;
  desktopSortBy?: DesktopSortBy;
  reduceMotion: boolean;
  dndMode: boolean;
  pinnedApps: AppId[];
}

export interface CalendarEventRecord {
  id: string;
  title: string;
  description: string;
  startAt: number;
  endAt: number;
  allDay: boolean;
  color: string;
  reminderMinutes: number | null;
  notified: boolean;
}

export type NotificationLevel = 'info' | 'success' | 'warning' | 'error';

export interface NotificationRecord {
  id: string;
  title: string;
  body: string;
  level: NotificationLevel;
  sourceAppId?: AppId;
  actionLaunch?: {
    appId: AppId;
    params?: AppLaunchParams;
  };
  isRead: boolean;
  createdAt: number;
}

export interface StorageTelemetry {
  /** Browser estimate values are approximate per Storage API spec. */
  isEstimated: true;
  usageBytes: number | null;
  quotaBytes: number | null;
  persisted: boolean | null;
  indexedDbBreakdown: {
    nodeCount: number;
    blobBytes: number;
    calendarEventCount: number;
    notificationCount: number;
  };
  localStorageBytes: number;
}
