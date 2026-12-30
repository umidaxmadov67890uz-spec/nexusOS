import { getAllAppManifests } from '@/core/registry/appRegistry';
import { commandRegistry, type NexusCommand } from '@/core/registry/commandRegistry';
import { useWindowStore } from '@/stores/useWindowStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useOverlayStore } from '@/stores/useOverlayStore';
import { useNotificationStore } from '@/stores/useNotificationStore';

async function toggleDocumentFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    } else {
      useNotificationStore.getState().pushNotification({
        title: 'Fullscreen mavjud emas',
        body: 'Ushbu brauzer to‘liq ekran API rejimini qo‘llab-quvvatlamaydi.',
        level: 'warning',
        persist: false,
      });
    }
  } catch {
    useNotificationStore.getState().pushNotification({
      title: 'Fullscreen cheklangan',
      body: 'Brauzer to‘liq ekran ruxsatini rad etdi.',
      level: 'warning',
      persist: false,
    });
  }
}

export function registerCoreCommands(): () => void {
  const hasActiveWindow = (): boolean => Boolean(useWindowStore.getState().activeWindowId);
  const hasAnyWindows = (): boolean => useWindowStore.getState().zOrder.length > 0;

  const appCommands: NexusCommand[] = getAllAppManifests().map((app) => ({
    id: `app.open.${app.id}`,
    title: `${app.title} ochish`,
    description: app.description,
    category: app.id === 'calculator' || app.id === 'file-manager' ? 'productivity' : 'app',
    iconName: app.iconName,
    shortcutId: app.id === 'file-manager' ? 'global.fileManager' : undefined,
    keywords: [app.id, app.title, app.shortTitle ?? '', app.category, 'open', 'ilova'],
    execute: () => {
      useWindowStore.getState().openWindow(app.id);
    },
  }));

  const systemAndWindowCommands: NexusCommand[] = [
    // Navigation
    {
      id: 'os.search.open',
      title: 'Global Search’ni ochish',
      description: 'Barcha ilovalar, fayllar, eslatmalar, tadbirlar va vazifalarni qidirish',
      category: 'navigation',
      iconName: 'Search',
      shortcutId: 'global.search',
      keywords: ['search', 'qidiruv', 'spotlight', 'find'],
      execute: () => useOverlayStore.getState().openGlobalSearch(),
    },
    {
      id: 'os.palette.open',
      title: 'Command Palette’ni ochish',
      description: 'Tezkor buyruqlar panelini ochish',
      category: 'navigation',
      iconName: 'Terminal',
      shortcutId: 'global.commandPalette',
      keywords: ['command', 'palette', 'buyruq'],
      execute: () => useOverlayStore.getState().openCommandPalette(),
    },
    {
      id: 'os.launcher.open',
      title: 'App Launcher’ni ochish',
      description: 'Barcha tizim ilovalari katalogini ochish',
      category: 'navigation',
      iconName: 'LayoutGrid',
      shortcutId: 'global.appLauncher',
      keywords: ['apps', 'launcher', 'ilovalar'],
      execute: () => {
        useWindowStore.getState().openWindow('app-launcher');
      },
    },
    {
      id: 'os.notifications.open',
      title: 'Notification Center’ni ochish',
      description: 'Barcha tizim bildirishnomalarini ko‘rish',
      category: 'navigation',
      iconName: 'Bell',
      keywords: ['notifications', 'alerts', 'bildirishnoma'],
      execute: () => {
        useWindowStore.getState().openWindow('notification-center');
      },
    },
    {
      id: 'os.sysinfo.open',
      title: 'System Information’ni ochish',
      description: 'Tizim versiyasi, saqlash va brauzer holatini ko‘rish',
      category: 'navigation',
      iconName: 'Info',
      keywords: ['about', 'system', 'info', 'tizim'],
      execute: () => {
        useWindowStore.getState().openWindow('system-info');
      },
    },

    // Productivity
    {
      id: 'notes.create',
      title: 'Yangi eslatma yaratish',
      description: 'Notes ilovasida yangi Markdown eslatma ochish',
      category: 'productivity',
      iconName: 'FileText',
      shortcutId: 'global.newNote',
      keywords: ['note', 'markdown', 'eslatma', 'new'],
      execute: () => {
        useWindowStore.getState().openWindow('notes', {
          action: 'new-note',
          nonce: Date.now(),
        });
      },
    },
    {
      id: 'tasks.create',
      title: 'Yangi vazifa yaratish',
      description: 'Task Manager’da yangi vazifa qo‘shish modalini ochish',
      category: 'productivity',
      iconName: 'CheckSquare',
      shortcutId: 'global.newTask',
      keywords: ['task', 'todo', 'vazifa', 'new'],
      execute: () => {
        useWindowStore.getState().openWindow('task-manager', {
          action: 'new-task',
          nonce: Date.now(),
        });
      },
    },
    {
      id: 'calendar.newEvent',
      title: 'Yangi Calendar tadbiri',
      description: 'Calendar ilovasida yangi tadbir yaratish modalini ochish',
      category: 'productivity',
      iconName: 'Calendar',
      keywords: ['calendar', 'event', 'tadbir', 'new'],
      execute: () => {
        useWindowStore.getState().openWindow('calendar', {
          action: 'new-event',
          nonce: Date.now(),
        });
      },
    },
    {
      id: 'calendar.today',
      title: 'Calendar: Bugungi kunga o‘tish',
      description: 'Taqvimni bugungi sanaga fokuslash',
      category: 'productivity',
      iconName: 'Calendar',
      keywords: ['calendar', 'today', 'bugun'],
      execute: () => {
        useWindowStore.getState().openWindow('calendar', {
          dateMs: Date.now(),
          nonce: Date.now(),
        });
      },
    },

    // Window Management
    {
      id: 'window.minimizeActive',
      title: 'Joriy oynani minimallashtirish',
      description: 'Faol oynani Dock’ga minimallashtirish',
      category: 'window',
      iconName: 'Minus',
      shortcutId: 'window.minimize',
      keywords: ['minimize', 'window', 'oyna'],
      isAvailable: hasActiveWindow,
      disabledReason: 'Minimallashtirish uchun faol oyna mavjud emas.',
      execute: () => {
        const { activeWindowId, minimizeWindow } = useWindowStore.getState();
        if (activeWindowId) minimizeWindow(activeWindowId);
      },
    },
    {
      id: 'window.maximizeActive',
      title: 'Joriy oynani kattalashtirish / tiklash',
      description: 'Faol oynani maksimal o‘lchamga keltirish yoki tiklash',
      category: 'window',
      iconName: 'Maximize2',
      shortcutId: 'window.maximize',
      keywords: ['maximize', 'restore', 'window', 'oyna'],
      isAvailable: hasActiveWindow,
      disabledReason: 'Kattalashtirish uchun faol oyna mavjud emas.',
      execute: () => {
        const { activeWindowId, toggleMaximizeWindow } = useWindowStore.getState();
        if (activeWindowId) toggleMaximizeWindow(activeWindowId);
      },
    },
    {
      id: 'window.closeActive',
      title: 'Joriy oynani yopish',
      description: 'Faol oynani yopish',
      category: 'window',
      iconName: 'X',
      shortcutId: 'window.close',
      keywords: ['close', 'window', 'yopish'],
      isAvailable: hasActiveWindow,
      disabledReason: 'Yopish uchun faol oyna mavjud emas.',
      execute: () => {
        const { activeWindowId, closeWindow } = useWindowStore.getState();
        if (activeWindowId) closeWindow(activeWindowId);
      },
    },
    {
      id: 'window.cycle',
      title: 'Ochiq oynalar orasida almashish',
      description: 'Keyingi ochiq oynani oldinga olib chiqish',
      category: 'window',
      iconName: 'Layers',
      shortcutId: 'window.cycle',
      keywords: ['switch', 'cycle', 'windows', 'almashish'],
      isAvailable: hasAnyWindows,
      disabledReason: 'Ochiq oynalar mavjud emas.',
      execute: () => useWindowStore.getState().cycleWindowFocus(),
    },
    {
      id: 'window.snapLeft',
      title: 'Oynani chapga mahkamlash',
      description: 'Faol oynani ekranning chap yarmiga joylashtirish',
      category: 'window',
      iconName: 'PanelLeft',
      shortcutId: 'window.snapLeft',
      keywords: ['snap', 'left', 'chap'],
      isAvailable: hasActiveWindow,
      disabledReason: 'Mahkamlash uchun faol oyna mavjud emas.',
      execute: () => {
        const { activeWindowId, snapWindow } = useWindowStore.getState();
        if (activeWindowId) snapWindow(activeWindowId, 'left');
      },
    },
    {
      id: 'window.snapRight',
      title: 'Oynani o‘ngga mahkamlash',
      description: 'Faol oynani ekranning o‘ng yarmiga joylashtirish',
      category: 'window',
      iconName: 'PanelRight',
      shortcutId: 'window.snapRight',
      keywords: ['snap', 'right', 'ong'],
      isAvailable: hasActiveWindow,
      disabledReason: 'Mahkamlash uchun faol oyna mavjud emas.',
      execute: () => {
        const { activeWindowId, snapWindow } = useWindowStore.getState();
        if (activeWindowId) snapWindow(activeWindowId, 'right');
      },
    },
    {
      id: 'window.showAll',
      title: 'Barcha ochiq oynalarni ko‘rish',
      description: 'Ochiq va minimallashtirilgan oynalar ro‘yxatini ochish',
      category: 'window',
      iconName: 'Layers',
      keywords: ['all windows', 'switcher', 'barcha oynalar'],
      isAvailable: hasAnyWindows,
      disabledReason: 'Hozircha ochiq oynalar yo‘q.',
      execute: () => useWindowStore.getState().setMobileSwitcherOpen(true),
    },

    // System
    {
      id: 'os.theme.toggle',
      title: 'Dark / Light temani almashtirish',
      description: 'Joriy interfeys temasini yorug‘ yoki qorong‘i rejimga o‘tkazish',
      category: 'system',
      iconName: 'Moon',
      shortcutId: 'global.themeToggle',
      keywords: ['theme', 'dark', 'light', 'tema'],
      execute: () => useSettingsStore.getState().toggleTheme(),
    },
    {
      id: 'os.theme.light',
      title: 'Tema: Light Mode',
      description: 'Yorug‘ interfeys temasini yoqish',
      category: 'system',
      iconName: 'Sun',
      keywords: ['light', 'theme', 'yorug'],
      execute: () => useSettingsStore.getState().setTheme('light'),
    },
    {
      id: 'os.theme.dark',
      title: 'Tema: Dark Mode',
      description: 'Qorong‘i interfeys temasini yoqish',
      category: 'system',
      iconName: 'Moon',
      keywords: ['dark', 'theme', 'qorongi'],
      execute: () => useSettingsStore.getState().setTheme('dark'),
    },
    {
      id: 'os.theme.system',
      title: 'Tema: System Default',
      description: 'Qurilma temasiga moslashish rejimini yoqish',
      category: 'system',
      iconName: 'Monitor',
      keywords: ['system', 'theme', 'auto'],
      execute: () => useSettingsStore.getState().setTheme('system'),
    },
    {
      id: 'os.settings.open',
      title: 'Settings’ni ochish',
      description: 'Tizim sozlamalarini ochish',
      category: 'system',
      iconName: 'Settings',
      shortcutId: 'global.settings',
      keywords: ['settings', 'sozlamalar', 'preferences'],
      execute: () => {
        useWindowStore.getState().openWindow('settings');
      },
    },
    {
      id: 'os.settings.shortcuts',
      title: 'Keyboard Shortcuts ro‘yxatini ochish',
      description: 'Barcha klaviatura yorliqlarini Settings’da ko‘rish',
      category: 'system',
      iconName: 'Keyboard',
      keywords: ['shortcuts', 'keyboard', 'yorliqlar', 'hotkeys'],
      execute: () => {
        useWindowStore.getState().openWindow('settings', { section: 'shortcuts' });
      },
    },
    {
      id: 'os.settings.backup',
      title: 'Storage & Backup bo‘limini ochish',
      description: 'Zaxira nusxa olish va tiklash sozlamalarini ochish',
      category: 'system',
      iconName: 'HardDrive',
      keywords: ['backup', 'export', 'import', 'storage'],
      execute: () => {
        useWindowStore.getState().openWindow('settings', { section: 'storage' });
      },
    },
    {
      id: 'os.desktop.show',
      title: 'Desktop’ga qaytish',
      description: 'Barcha oynalarni minimallashtirib Desktop’ni ko‘rsatish',
      category: 'system',
      iconName: 'Monitor',
      keywords: ['desktop', 'minimize all', 'ish stoli'],
      execute: () => useWindowStore.getState().minimizeAllWindows(),
    },
    {
      id: 'os.fullscreen.toggle',
      title: 'Fullscreen rejimini almashtirish',
      description: 'Brauzer to‘liq ekran rejimiga kirish yoki chiqish',
      category: 'system',
      iconName: 'Maximize2',
      keywords: ['fullscreen', 'toliq ekran'],
      execute: () => toggleDocumentFullscreen(),
    },
    {
      id: 'os.reduceMotion.toggle',
      title: 'Reduce Motion almashtirish',
      description: 'Animatsiyalarni kamaytirish rejimini yoqish yoki o‘chirish',
      category: 'system',
      iconName: 'Accessibility',
      keywords: ['motion', 'animation', 'accessibility'],
      execute: () => {
        const s = useSettingsStore.getState();
        s.setReduceMotion(!s.reduceMotion);
      },
    },
  ];

  return commandRegistry.registerMany([...systemAndWindowCommands, ...appCommands]);
}
