import { useEffect } from 'react';
import { commandRegistry } from '@/core/registry/commandRegistry';
import { registerCoreCommands } from '@/core/registry/coreCommands';
import { isMacPlatform } from '@/core/kernel/shortcutCatalog';
import { useWindowStore } from '@/stores/useWindowStore';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { useOverlayStore } from '@/stores/useOverlayStore';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return target.isContentEditable;
}

function isPrimaryModifier(e: KeyboardEvent, mac: boolean): boolean {
  return mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
}

export function useGlobalShortcuts(): void {
  useEffect(() => {
    const unregister = registerCoreCommands();
    const mac = isMacPlatform();

    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.defaultPrevented) return;

      const desktop = useDesktopStore.getState();
      const winStore = useWindowStore.getState();
      const overlay = useOverlayStore.getState();

      // 1. Escape closes active overlays / dialogs / menus in strict z-order priority
      if (e.key === 'Escape') {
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
        if (overlay.activeOverlay !== 'none') {
          e.preventDefault();
          overlay.closeOverlays();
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

      if (e.repeat) return;

      const keyLower = e.key.toLowerCase();
      const primaryMod = isPrimaryModifier(e, mac);
      const anyCtrlOrMeta = e.ctrlKey || e.metaKey;
      const inEditable = isEditableElement(e.target);

      // 2. Global Spotlight/Palette shortcuts (safe even from inside app inputs, except when a system modal blocks)
      if (!desktop.confirmDialog) {
        // Ctrl/Cmd + K -> Global Search
        if (primaryMod && !e.shiftKey && !e.altKey && keyLower === 'k') {
          e.preventDefault();
          if (overlay.activeOverlay === 'global-search') {
            overlay.closeOverlays();
          } else {
            void commandRegistry.execute('os.search.open');
          }
          return;
        }

        // Ctrl/Cmd + Shift + P -> Command Palette
        if (primaryMod && e.shiftKey && !e.altKey && keyLower === 'p') {
          e.preventDefault();
          if (overlay.activeOverlay === 'command-palette') {
            overlay.closeOverlays();
          } else {
            void commandRegistry.execute('os.palette.open');
          }
          return;
        }
      }

      // 3. Do NOT hijack typing, native clipboard (Ctrl+C/X/V/A), or normal editing inside inputs/textareas
      if (inEditable) {
        return;
      }

      // Block background OS shortcuts while a blocking modal/overlay is open
      if (desktop.confirmDialog || overlay.activeOverlay !== 'none') {
        return;
      }

      // Ctrl + Space (alias for Global Search)
      if (e.ctrlKey && !e.shiftKey && !e.altKey && e.code === 'Space') {
        e.preventDefault();
        void commandRegistry.execute('os.search.open');
        return;
      }

      // Ctrl/Cmd + Shift + L -> App Launcher
      if (primaryMod && e.shiftKey && !e.altKey && keyLower === 'l') {
        e.preventDefault();
        void commandRegistry.execute('os.launcher.open');
        return;
      }

      // Ctrl/Cmd + , -> Settings
      if (primaryMod && !e.shiftKey && !e.altKey && e.key === ',') {
        e.preventDefault();
        void commandRegistry.execute('os.settings.open');
        return;
      }

      // Ctrl/Cmd + Shift + N (or Alt + N) -> New Note
      if (
        (primaryMod && e.shiftKey && !e.altKey && keyLower === 'n') ||
        (e.altKey && !anyCtrlOrMeta && !e.shiftKey && keyLower === 'n')
      ) {
        e.preventDefault();
        void commandRegistry.execute('notes.create');
        return;
      }

      // Ctrl/Cmd + Shift + T (or Alt + Shift + T) -> New Task
      if (
        (primaryMod && e.shiftKey && !e.altKey && keyLower === 't') ||
        (e.altKey && e.shiftKey && !anyCtrlOrMeta && keyLower === 't')
      ) {
        e.preventDefault();
        void commandRegistry.execute('tasks.create');
        return;
      }

      // Ctrl/Cmd + Shift + E -> File Manager
      if (primaryMod && e.shiftKey && !e.altKey && keyLower === 'e') {
        e.preventDefault();
        void commandRegistry.execute('app.open.file-manager');
        return;
      }

      // Window cycling: Alt + Tab
      if (e.altKey && !anyCtrlOrMeta && e.key === 'Tab') {
        e.preventDefault();
        void commandRegistry.execute('window.cycle');
        return;
      }

      // Window close: Ctrl/Alt + W (when a window is active)
      if ((primaryMod || e.altKey) && !e.shiftKey && keyLower === 'w') {
        if (winStore.activeWindowId) {
          e.preventDefault();
          void commandRegistry.execute('window.closeActive');
        }
        return;
      }

      // Window minimize: Ctrl/Alt + M (when a window is active)
      if ((primaryMod || e.altKey) && !e.shiftKey && keyLower === 'm') {
        if (winStore.activeWindowId) {
          e.preventDefault();
          void commandRegistry.execute('window.minimizeActive');
        }
        return;
      }

      // Window maximize/restore: Alt + F10 or Ctrl/Cmd + Shift + M
      if (
        (e.altKey && !anyCtrlOrMeta && e.key === 'F10') ||
        (primaryMod && e.shiftKey && !e.altKey && keyLower === 'm')
      ) {
        if (winStore.activeWindowId) {
          e.preventDefault();
          void commandRegistry.execute('window.maximizeActive');
        }
        return;
      }

      // Window snap left/right: Alt + ArrowLeft / Alt + ArrowRight
      if (e.altKey && !anyCtrlOrMeta && !e.shiftKey && e.key === 'ArrowLeft') {
        if (winStore.activeWindowId) {
          e.preventDefault();
          void commandRegistry.execute('window.snapLeft');
        }
        return;
      }
      if (e.altKey && !anyCtrlOrMeta && !e.shiftKey && e.key === 'ArrowRight') {
        if (winStore.activeWindowId) {
          e.preventDefault();
          void commandRegistry.execute('window.snapRight');
        }
        return;
      }

      // Theme toggle: Alt + T
      if (e.altKey && !anyCtrlOrMeta && !e.shiftKey && keyLower === 't') {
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
