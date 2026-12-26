import type { AppId, AppManifest } from '@/core/types/app.types';

export const APP_REGISTRY: Record<AppId, AppManifest> = {
  'file-manager': {
    id: 'file-manager',
    title: 'File Manager',
    shortTitle: 'Files',
    description: 'Fayl va papkalarni boshqarish, import va eksport',
    category: 'system',
    iconName: 'FolderOpen',
    accentColor: '#2563eb',
    singleton: false,
    pinnedByDefault: true,
    defaultSize: { width: 820, height: 540 },
    minSize: { width: 480, height: 340 },
    supportedMimePrefixes: ['image/', 'text/', 'application/'],
    menuSections: [
      {
        label: 'File',
        items: [
          { label: 'Yangi papka', commandId: 'vfs.newFolder', shortcutHint: 'Alt+Shift+N' },
          { label: 'Fayllarni import qilish', commandId: 'vfs.importFiles' },
        ],
      },
      {
        label: 'View',
        items: [
          { label: 'Katak ko‘rinishi', commandId: 'files.viewGrid' },
          { label: 'Ro‘yxat ko‘rinishi', commandId: 'files.viewList' },
        ],
      },
    ],
  },
  notes: {
    id: 'notes',
    title: 'Notes',
    description: 'VFS bilan sinxron ishlaydigan Markdown eslatmalar',
    category: 'productivity',
    iconName: 'FileText',
    accentColor: '#d97706',
    singleton: true,
    pinnedByDefault: true,
    defaultSize: { width: 780, height: 520 },
    minSize: { width: 460, height: 340 },
    supportedMimePrefixes: ['text/markdown', 'text/plain'],
    supportedExtensions: ['md', 'markdown', 'txt'],
    menuSections: [
      {
        label: 'File',
        items: [
          { label: 'Yangi eslatma', commandId: 'notes.create', shortcutHint: 'Alt+N' },
          { label: 'Markdown eksport', commandId: 'notes.export' },
        ],
      },
    ],
  },
  calculator: {
    id: 'calculator',
    title: 'Calculator',
    description: 'Oddiy va muhandislik kalkulyatori',
    category: 'utilities',
    iconName: 'Calculator',
    accentColor: '#4f46e5',
    singleton: true,
    pinnedByDefault: true,
    defaultSize: { width: 340, height: 490 },
    minSize: { width: 310, height: 440 },
    menuSections: [
      {
        label: 'Mode',
        items: [
          { label: 'Oddiy rejim', commandId: 'calc.modeStandard' },
          { label: 'Muhandislik rejimi', commandId: 'calc.modeScientific' },
        ],
      },
    ],
  },
  calendar: {
    id: 'calendar',
    title: 'Calendar',
    description: 'Oy, hafta va kunlik tadbirlar taqvimi',
    category: 'productivity',
    iconName: 'Calendar',
    accentColor: '#dc2626',
    singleton: true,
    pinnedByDefault: true,
    defaultSize: { width: 820, height: 560 },
    minSize: { width: 520, height: 400 },
    menuSections: [
      {
        label: 'Event',
        items: [
          { label: 'Yangi tadbir', commandId: 'calendar.newEvent' },
          { label: 'Bugunga o‘tish', commandId: 'calendar.today' },
        ],
      },
    ],
  },
  'media-player': {
    id: 'media-player',
    title: 'Media Player',
    shortTitle: 'Media',
    description: 'Audio va video fayllar pleyeri',
    category: 'media',
    iconName: 'PlayCircle',
    accentColor: '#059669',
    singleton: true,
    pinnedByDefault: true,
    defaultSize: { width: 720, height: 480 },
    minSize: { width: 420, height: 320 },
    supportedMimePrefixes: ['audio/', 'video/'],
    supportedExtensions: ['mp3', 'wav', 'ogg', 'm4a', 'mp4', 'webm'],
    menuSections: [
      {
        label: 'Playback',
        items: [
          { label: 'Ijro / Pauza', commandId: 'media.togglePlay', shortcutHint: 'Space' },
        ],
      },
    ],
  },
  'task-manager': {
    id: 'task-manager',
    title: 'Task Manager',
    shortTitle: 'Tasks',
    description: 'Vazifalar, ustuvorliklar, muddatlar va bajarilish jarayoni',
    category: 'productivity',
    iconName: 'CheckSquare',
    accentColor: '#0284c7',
    singleton: true,
    pinnedByDefault: true,
    defaultSize: { width: 720, height: 500 },
    minSize: { width: 460, height: 340 },
    menuSections: [],
  },
  settings: {
    id: 'settings',
    title: 'Settings',
    description: 'Tizim ko‘rinishi, Dock, Accessibility va Backup',
    category: 'system',
    iconName: 'Settings',
    accentColor: '#475569',
    singleton: true,
    pinnedByDefault: true,
    defaultSize: { width: 740, height: 520 },
    minSize: { width: 500, height: 380 },
    menuSections: [
      {
        label: 'Theme',
        items: [{ label: 'Dark / Light almashtirish', commandId: 'os.theme.toggle' }],
      },
    ],
  },
  'recycle-bin': {
    id: 'recycle-bin',
    title: 'Recycle Bin',
    shortTitle: 'Trash',
    description: 'O‘chirilgan fayl va papkalarni tiklash yoki tozalash',
    category: 'system',
    iconName: 'Trash2',
    accentColor: '#64748b',
    singleton: true,
    pinnedByDefault: true,
    defaultSize: { width: 660, height: 440 },
    minSize: { width: 420, height: 320 },
    menuSections: [
      {
        label: 'Trash',
        items: [{ label: 'Savatni bo‘shatish', commandId: 'vfs.emptyTrash' }],
      },
    ],
  },
  'system-info': {
    id: 'system-info',
    title: 'System Information',
    shortTitle: 'About',
    description: 'Nexus OS versiyasi, saqlash kvotasi va yorliqlar',
    category: 'system',
    iconName: 'Info',
    accentColor: '#6366f1',
    singleton: true,
    pinnedByDefault: false,
    defaultSize: { width: 540, height: 460 },
    minSize: { width: 400, height: 360 },
    menuSections: [],
  },
  'app-launcher': {
    id: 'app-launcher',
    title: 'App Launcher',
    shortTitle: 'Apps',
    description: 'Barcha tizim ilovalarini bir joydan qidirish va ochish',
    category: 'system',
    iconName: 'LayoutGrid',
    accentColor: '#0ea5e9',
    singleton: true,
    pinnedByDefault: true,
    defaultSize: { width: 680, height: 480 },
    minSize: { width: 420, height: 340 },
    menuSections: [],
  },
  'notification-center': {
    id: 'notification-center',
    title: 'Notification Center',
    shortTitle: 'Alerts',
    description: 'Tizim bildirishnomalari, holatlar va ogohlantirishlar markazi',
    category: 'system',
    iconName: 'Bell',
    accentColor: '#f59e0b',
    singleton: true,
    pinnedByDefault: false,
    defaultSize: { width: 540, height: 480 },
    minSize: { width: 380, height: 320 },
    menuSections: [],
  },
};

export function getAppManifest(appId: AppId): AppManifest {
  return APP_REGISTRY[appId];
}

export function getAllAppManifests(): AppManifest[] {
  return Object.values(APP_REGISTRY);
}

export function getPinnedDefaultAppIds(): AppId[] {
  return getAllAppManifests()
    .filter((app) => app.pinnedByDefault)
    .map((app) => app.id);
}
