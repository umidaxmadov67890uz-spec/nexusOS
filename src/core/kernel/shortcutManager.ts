import { useEffect } from 'react';
import { commandRegistry } from '@/core/registry/commandRegistry';
import { useWindowStore } from '@/stores/useWindowStore';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useNotificationStore } from '@/stores/useNotificationStore';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return target.isContentEditable;
}

export function useGlobalShortcuts(): void {
  useEffect(() => {
    const unregister = commandRegistry.registerMany([
      {
        id: 'os.theme.toggle',
        title: 'Dark / Light temani almashtirish',
        category: 'system',
        shortcutHint: 'Alt+T',
        execute: () => useSettingsStore.getState().toggleTheme(),
      },
      {
        id: 'window.closeActive',
        title: 'Faol oynani yopish',
        category: 'window',
        shortcutHint: 'Ctrl+W',
        execute: () => {
          const { activeWindowId, closeWindow } = useWindowStore.getState();
          if (activeWindowId) closeWindow(activeWindowId);
        },
      },
      {
        id: 'window.minimizeActive',
        title: 'Faol oynani minimallashtirish',
        category: 'window',
        shortcutHint: 'Ctrl+M',
        execute: () => {
          const { activeWindowId, minimizeWindow } = useWindowStore.getState();
          if (activeWindowId) minimizeWindow(activeWindowId);
        },
      },
      {
        id: 'window.cycle',
        title: 'Ochiq oynalar o‘rtasida almashish',
        category: 'window',
        shortcutHint: 'Alt+Tab',
        execute: () => useWindowStore.getState().cycleWindowFocus(),
      },
      {
        id: 'os.search.open',
        title: 'Global Search (6-bosqich uchun ajratilgan)',
        category: 'system',
        shortcutHint: 'Ctrl+Space',
        execute: () => {
          useNotificationStore.getState().pushNotification({
            title: 'Global Search yorlig‘i (Ctrl+Space)',
            body: 'Global Search interfeysi 6-bosqichda faollashtiriladi.',
            level: 'info',
            persist: false,
          });
        },
      },
    ]);

    const handleKeyDown = (e: KeyboardEvent): void => {
      // Escape always closes active overlays/dialogs/menus first
      if (e.key === 'Escape') {
        const desktop = useDesktopStore.getState();
        const winStore = useWindowStore.getState();
        if (desktop.contextMenu) {
          e.preventDefault();
          desktop.closeContextMenu();
          return;
        }
        if (desktop.confirmDialog) {
          e.preventDefault();
          desktop.closeConfirmDialog();
          return;
        }
        if (desktop.openMenuBarDropdown) {
          e.preventDefault();
          desktop.setOpenMenuBarDropdown(null);
          return;
        }
        if (winStore.mobileSwitcherOpen) {
          e.preventDefault();
          winStore.setMobileSwitcherOpen(false);
          return;
        }
        return;
      }

      // Do not hijack typing inside inputs/textareas
      if (isEditableElement(e.target)) {
        return;
      }

      if (e.altKey && e.key === 'Tab') {
        e.preventDefault();
        void commandRegistry.execute('window.cycle');
        return;
      }

      if (e.ctrlKey && !e.shiftKey && !e.altKey && e.code === 'Space') {
        e.preventDefault();
        void commandRegistry.execute('os.search.open');
        return;
      }

      const keyLower = e.key.toLowerCase();
      if ((e.ctrlKey || e.altKey) && !e.shiftKey && keyLower === 'w') {
        if (useWindowStore.getState().activeWindowId) {
          e.preventDefault();
          void commandRegistry.execute('window.closeActive');
        }
        return;
      }

      if ((e.ctrlKey || e.altKey) && !e.shiftKey && keyLower === 'm') {
        if (useWindowStore.getState().activeWindowId) {
          e.preventDefault();
          void commandRegistry.execute('window.minimizeActive');
        }
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.shiftKey && keyLower === 't') {
        e.preventDefault();
        void commandRegistry.execute('os.theme.toggle');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      unregister();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);
}
