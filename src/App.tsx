import { useEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useGlobalShortcuts } from '@/core/kernel/shortcutManager';
import { useReminderMonitor } from '@/core/kernel/reminderService';
import { resolveEffectiveTheme } from '@/core/utils/formatters';
import { MenuBar } from '@/shell/MenuBar/MenuBar';
import { Desktop } from '@/shell/Desktop/Desktop';
import { WindowLayer } from '@/shell/WindowManager/WindowLayer';
import { Dock } from '@/shell/Dock/Dock';
import { ContextMenuPortal } from '@/shell/ContextMenu/ContextMenuPortal';
import { ConfirmDialog } from '@/shell/ConfirmDialog/ConfirmDialog';
import { ToastStack } from '@/shell/NotificationCenter/ToastStack';
import { GlobalSearchOverlay } from '@/shell/Search/GlobalSearchOverlay';
import { CommandPaletteOverlay } from '@/shell/CommandPalette/CommandPaletteOverlay';

/**
 * Nexus OS Desktop Shell Root.
 */
export function App() {
  const theme = useSettingsStore((s) => s.theme);
  const accentColor = useSettingsStore((s) => s.accentColor);
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);

  useGlobalShortcuts();
  useReminderMonitor();

  useEffect(() => {
    const applyTheme = (): void => {
      document.documentElement.dataset.theme = resolveEffectiveTheme(theme);
    };
    applyTheme();

    if (theme !== 'system' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const handler = (): void => applyTheme();
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.accent = accentColor;
  }, [accentColor]);

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = reduceMotion ? 'true' : 'false';
  }, [reduceMotion]);

  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <div className="relative h-full w-full overflow-hidden">
        <MenuBar />
        <Desktop />
        <WindowLayer />
        <Dock />
        <ContextMenuPortal />
        <ConfirmDialog />
        <GlobalSearchOverlay />
        <CommandPaletteOverlay />
        <ToastStack />
      </div>
    </MotionConfig>
  );
}
