export type AppId =
  | 'file-manager'
  | 'notes'
  | 'calculator'
  | 'calendar'
  | 'task-manager'
  | 'settings'
  | 'media-player'
  | 'recycle-bin'
  | 'system-info'
  | 'app-launcher'
  | 'notification-center';

export type AppCategory = 'system' | 'productivity' | 'utilities' | 'media';

export interface AppMenuAction {
  label: string;
  commandId: string;
  shortcutHint?: string;
}

export interface AppMenuSection {
  label: string;
  items: AppMenuAction[];
}

export interface AppManifest {
  id: AppId;
  title: string;
  shortTitle?: string;
  description: string;
  category: AppCategory;
  iconName: string;
  accentColor: string;
  singleton: boolean;
  pinnedByDefault: boolean;
  defaultSize: { width: number; height: number };
  minSize: { width: number; height: number };
  supportedMimePrefixes?: string[];
  supportedExtensions?: string[];
  menuSections: AppMenuSection[];
}

export interface AppLaunchParams {
  nodeId?: string;
  folderId?: string;
  query?: string;
  section?: string;
  eventId?: string;
  taskId?: string;
  notificationId?: string;
  action?: 'new-note' | 'new-task' | 'new-event';
  dateMs?: number;
  nonce?: number;
}
