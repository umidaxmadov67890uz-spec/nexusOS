import type { AppId } from '@/core/types/app.types';

export type ShortcutCategory = 'global' | 'window' | 'app';

export interface ShortcutDefinition {
  id: string;
  title: string;
  description: string;
  category: ShortcutCategory;
  appId?: AppId;
  appLabel?: string;
  winKeys: string;
  macKeys: string;
  commandId?: string;
  /** Reserved for future user remapping in later releases. */
  remappable?: boolean;
}

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = nav.userAgentData?.platform || navigator.platform || navigator.userAgent || '';
  return /mac|iphone|ipad|ipod/i.test(platform);
}

export function formatShortcutKeys(def: Pick<ShortcutDefinition, 'winKeys' | 'macKeys'>, forceMac?: boolean): string {
  const useMac = forceMac ?? isMacPlatform();
  return useMac ? def.macKeys : def.winKeys;
}

export const SHORTCUT_CATALOG: ShortcutDefinition[] = [
  // Global System Shortcuts
  {
    id: 'global.search',
    title: 'Global Search',
    description: 'Ilova, fayl, eslatma, tadbir, vazifa va bildirishnomalarni qidirish',
    category: 'global',
    winKeys: 'Ctrl+K',
    macKeys: 'Cmd+K',
    commandId: 'os.search.open',
    remappable: true,
  },
  {
    id: 'global.commandPalette',
    title: 'Command Palette',
    description: 'Tizim va ilova buyruqlarini tezkor bajarish panelini ochish',
    category: 'global',
    winKeys: 'Ctrl+Shift+P',
    macKeys: 'Cmd+Shift+P',
    commandId: 'os.palette.open',
    remappable: true,
  },
  {
    id: 'global.appLauncher',
    title: 'App Launcher',
    description: 'Barcha ilovalar katalogini ochish',
    category: 'global',
    winKeys: 'Ctrl+Shift+L',
    macKeys: 'Cmd+Shift+L',
    commandId: 'os.launcher.open',
    remappable: true,
  },
  {
    id: 'global.settings',
    title: 'Settings',
    description: 'Tizim sozlamalarini ochish',
    category: 'global',
    winKeys: 'Ctrl+,',
    macKeys: 'Cmd+,',
    commandId: 'os.settings.open',
    remappable: true,
  },
  {
    id: 'global.newNote',
    title: 'Yangi eslatma (New Note)',
    description: 'Notes ilovasida darhol yangi Markdown eslatma yaratish',
    category: 'global',
    winKeys: 'Ctrl+Shift+N',
    macKeys: 'Cmd+Shift+N',
    commandId: 'notes.create',
    remappable: true,
  },
  {
    id: 'global.newTask',
    title: 'Yangi vazifa (New Task)',
    description: 'Task Manager ilovasida yangi vazifa oynasini ochish',
    category: 'global',
    winKeys: 'Ctrl+Shift+T',
    macKeys: 'Cmd+Shift+T',
    commandId: 'tasks.create',
    remappable: true,
  },
  {
    id: 'global.fileManager',
    title: 'File Manager',
    description: 'Fayl boshqaruvchisini ochish',
    category: 'global',
    winKeys: 'Ctrl+Shift+E',
    macKeys: 'Cmd+Shift+E',
    commandId: 'app.open.file-manager',
    remappable: true,
  },
  {
    id: 'global.themeToggle',
    title: 'Dark / Light tema',
    description: 'Yorug‘ va qorong‘i rejimlar o‘rtasida almashish',
    category: 'global',
    winKeys: 'Alt+T',
    macKeys: 'Opt+T',
    commandId: 'os.theme.toggle',
    remappable: true,
  },
  {
    id: 'global.escape',
    title: 'Overlay / Dialogni yopish',
    description: 'Faol menyu, Global Search, Command Palette yoki dialogni yopish',
    category: 'global',
    winKeys: 'Esc',
    macKeys: 'Esc',
    remappable: false,
  },

  // Window Management Shortcuts
  {
    id: 'window.minimize',
    title: 'Faol oynani minimallashtirish',
    description: 'Hozirgi faol oynani Dock’ga yashirish',
    category: 'window',
    winKeys: 'Ctrl+M',
    macKeys: 'Cmd+M',
    commandId: 'window.minimizeActive',
    remappable: true,
  },
  {
    id: 'window.maximize',
    title: 'Oynani kattalashtirish / tiklash',
    description: 'Faol oynani maksimal o‘lchamga keltirish yoki asl holiga qaytarish',
    category: 'window',
    winKeys: 'Alt+F10',
    macKeys: 'Opt+F10',
    commandId: 'window.maximizeActive',
    remappable: true,
  },
  {
    id: 'window.close',
    title: 'Faol oynani yopish',
    description: 'Hozirgi faol oynani yopish',
    category: 'window',
    winKeys: 'Ctrl+W',
    macKeys: 'Cmd+W',
    commandId: 'window.closeActive',
    remappable: true,
  },
  {
    id: 'window.cycle',
    title: 'Oynalar orasida almashish',
    description: 'Ochiq oynalar fokusini navbat bilan almashtirish',
    category: 'window',
    winKeys: 'Alt+Tab',
    macKeys: 'Opt+Tab',
    commandId: 'window.cycle',
    remappable: true,
  },
  {
    id: 'window.snapLeft',
    title: 'Oynani chapga mahkamlash',
    description: 'Faol oynani ekranning chap yarmiga joylashtirish',
    category: 'window',
    winKeys: 'Alt+←',
    macKeys: 'Opt+←',
    commandId: 'window.snapLeft',
    remappable: true,
  },
  {
    id: 'window.snapRight',
    title: 'Oynani o‘ngga mahkamlash',
    description: 'Faol oynani ekranning o‘ng yarmiga joylashtirish',
    category: 'window',
    winKeys: 'Alt+→',
    macKeys: 'Opt+→',
    commandId: 'window.snapRight',
    remappable: true,
  },

  // Application-Specific Shortcuts
  {
    id: 'app.fm.selectAll',
    title: 'Barchasini tanlash',
    description: 'Joriy papkadagi barcha fayl va papkalarni tanlash',
    category: 'app',
    appId: 'file-manager',
    appLabel: 'File Manager',
    winKeys: 'Ctrl+A',
    macKeys: 'Cmd+A',
  },
  {
    id: 'app.fm.copyCutPaste',
    title: 'Nusxalash / Kesish / Joylashtirish',
    description: 'Tanlangan fayl va papkalarni bufer orqali ko‘chirish',
    category: 'app',
    appId: 'file-manager',
    appLabel: 'File Manager',
    winKeys: 'Ctrl+C / X / V',
    macKeys: 'Cmd+C / X / V',
  },
  {
    id: 'app.fm.renameDelete',
    title: 'Qayta nomlash va o‘chirish',
    description: 'F2 bilan qayta nomlash, Delete bilan Recycle Bin’ga yuborish',
    category: 'app',
    appId: 'file-manager',
    appLabel: 'File Manager',
    winKeys: 'F2 / Delete',
    macKeys: 'F2 / Backspace',
  },
  {
    id: 'app.notes.save',
    title: 'Eslatmani saqlash',
    description: 'Faol eslatmani darhol IndexedDB’ga saqlash',
    category: 'app',
    appId: 'notes',
    appLabel: 'Notes',
    winKeys: 'Ctrl+S',
    macKeys: 'Cmd+S',
  },
  {
    id: 'app.notes.format',
    title: 'Qalin / Kursiv formatlash',
    description: 'Markdown muharririda tanlangan matnni Bold yoki Italic qilish',
    category: 'app',
    appId: 'notes',
    appLabel: 'Notes',
    winKeys: 'Ctrl+B / Ctrl+I',
    macKeys: 'Cmd+B / Cmd+I',
  },
  {
    id: 'app.calc.keys',
    title: 'Raqamlar va amallar',
    description: 'Klaviatura orqali ifoda kiritish, Enter (=), Backspace, Esc (Tozalash)',
    category: 'app',
    appId: 'calculator',
    appLabel: 'Calculator',
    winKeys: '0-9, +-*/, Enter',
    macKeys: '0-9, +-*/, Enter',
  },
  {
    id: 'app.cal.nav',
    title: 'Taqvim navigatsiyasi',
    description: '←/→ davr almashtirish, T bugun, M/W/D ko‘rinishlar, N yangi tadbir',
    category: 'app',
    appId: 'calendar',
    appLabel: 'Calendar',
    winKeys: '←/→, T, M/W/D, N',
    macKeys: '←/→, T, M/W/D, N',
  },
  {
    id: 'app.tasks.new',
    title: 'Yangi vazifa qo‘shish',
    description: 'Task Manager oynasida N tugmasi bilan yangi vazifa ochish',
    category: 'app',
    appId: 'task-manager',
    appLabel: 'Task Manager',
    winKeys: 'N',
    macKeys: 'N',
  },
  {
    id: 'app.media.playback',
    title: 'Ijro boshqaruvi',
    description: 'Space ijro/pauza, ←/→ vaqt, ↑/↓ ovoz, M ovozsiz rejim',
    category: 'app',
    appId: 'media-player',
    appLabel: 'Media Player',
    winKeys: 'Space, ←/→, ↑/↓, M',
    macKeys: 'Space, ←/→, ↑/↓, M',
  },
];

const SHORTCUT_BY_ID = new Map(SHORTCUT_CATALOG.map((s) => [s.id, s]));

export function getShortcutHintById(shortcutId?: string): string | undefined {
  if (!shortcutId) return undefined;
  const def = SHORTCUT_BY_ID.get(shortcutId);
  return def ? formatShortcutKeys(def) : undefined;
}
