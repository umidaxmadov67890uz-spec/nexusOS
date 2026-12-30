import { useEffect, useRef, useState } from 'react';
import { liveQuery } from 'dexie';
import { format } from 'date-fns';
import { Bell, Layers, LayoutGrid, Maximize2, Minimize2, Moon, Search, Sun, Terminal } from 'lucide-react';
import { getAppManifest } from '@/core/registry/appRegistry';
import { nexusDb } from '@/core/storage/db';
import { useViewportMode } from '@/core/kernel/responsiveHook';
import { useFullscreen } from '@/core/kernel/useFullscreen';
import { useWindowStore } from '@/stores/useWindowStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { useNotificationStore } from '@/stores/useNotificationStore';
import { useOverlayStore } from '@/stores/useOverlayStore';

interface MenuDropdownItem {
  id: string;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  dividerBefore?: boolean;
  onSelect: () => void;
}

export function MenuBar() {
  const [now, setNow] = useState(() => new Date());
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const barRef = useRef<HTMLElement>(null);

  const viewportMode = useViewportMode();
  const isMobile = viewportMode === 'mobile';
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const activeWindowId = useWindowStore((s) => s.activeWindowId);
  const windows = useWindowStore((s) => s.windows);
  const openWindow = useWindowStore((s) => s.openWindow);
  const minimizeWindow = useWindowStore((s) => s.minimizeWindow);
  const minimizeAllWindows = useWindowStore((s) => s.minimizeAllWindows);
  const toggleMaximizeWindow = useWindowStore((s) => s.toggleMaximizeWindow);
  const snapWindow = useWindowStore((s) => s.snapWindow);
  const closeWindow = useWindowStore((s) => s.closeWindow);

  const theme = useSettingsStore((s) => s.theme);
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);
  const setReduceMotion = useSettingsStore((s) => s.setReduceMotion);

  const openDropdown = useDesktopStore((s) => s.openMenuBarDropdown);
  const setOpenDropdown = useDesktopStore((s) => s.setOpenMenuBarDropdown);
  const toasts = useNotificationStore((s) => s.toasts);
  const clearToasts = useNotificationStore((s) => s.clearToasts);
  const openGlobalSearch = useOverlayStore((s) => s.openGlobalSearch);
  const openCommandPalette = useOverlayStore((s) => s.openCommandPalette);

  const activeWindow = activeWindowId ? windows[activeWindowId] : undefined;
  const activeManifest = activeWindow ? getAppManifest(activeWindow.appId) : null;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const sub = liveQuery(() =>
      nexusDb.notifications.filter((n) => !n.isRead).count()
    ).subscribe({
      next: (count) => setUnreadCount(count),
      error: () => {
        // Non-fatal
      },
    });
    return () => sub.unsubscribe();
  }, []);

  useEffect(() => {
    const handleOutside = (e: PointerEvent): void => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
        setNotifPopoverOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [setOpenDropdown]);

  const systemMenuItems: MenuDropdownItem[] = [
    {
      id: 'sys-about',
      label: 'System Information',
      onSelect: () => openWindow('system-info'),
    },
    {
      id: 'sys-search',
      label: 'Global Search',
      shortcut: 'Ctrl+K',
      onSelect: () => openGlobalSearch(),
    },
    {
      id: 'sys-palette',
      label: 'Command Palette',
      shortcut: 'Ctrl+Shift+P',
      onSelect: () => openCommandPalette(),
    },
    {
      id: 'sys-shortcuts',
      label: 'Keyboard Shortcuts',
      onSelect: () => openWindow('settings', { section: 'shortcuts' }),
    },
    {
      id: 'sys-launcher',
      label: 'App Launcher',
      dividerBefore: true,
      onSelect: () => openWindow('app-launcher'),
    },
    {
      id: 'sys-notifications',
      label: 'Notification Center',
      onSelect: () => openWindow('notification-center'),
    },
    {
      id: 'sys-settings',
      label: 'Settings',
      onSelect: () => openWindow('settings'),
    },
    {
      id: 'sys-tasks',
      label: 'Task Manager',
      onSelect: () => openWindow('task-manager'),
    },
    {
      id: 'sys-fullscreen',
      label: isFullscreen ? 'To‘liq ekrandan chiqish' : 'To‘liq ekran rejimi',
      shortcut: 'Esc',
      dividerBefore: true,
      onSelect: () => void toggleFullscreen(),
    },
    {
      id: 'sys-theme',
      label: theme === 'dark' ? 'Light rejimga o‘tish' : 'Dark rejimga o‘tish',
      onSelect: () => toggleTheme(),
    },
    {
      id: 'sys-motion',
      label: reduceMotion ? 'Animatsiyalarni yoqish' : 'Reduce Motion yoqish',
      onSelect: () => setReduceMotion(!reduceMotion),
    },
    {
      id: 'sys-min-all',
      label: 'Barcha oynalarni minimallashtirish',
      dividerBefore: true,
      disabled: Object.keys(windows).length === 0,
      onSelect: () => minimizeAllWindows(),
    },
  ];

  const windowMenuItems: MenuDropdownItem[] = [
    {
      id: 'win-min',
      label: 'Minimallashtirish',
      shortcut: 'Ctrl+M',
      disabled: !activeWindow,
      onSelect: () => activeWindow && minimizeWindow(activeWindow.id),
    },
    {
      id: 'win-max',
      label: activeWindow?.snapSide === 'maximized' ? 'Asl o‘lcham' : 'Kattalashtirish',
      disabled: !activeWindow || isMobile,
      onSelect: () => activeWindow && toggleMaximizeWindow(activeWindow.id),
    },
    {
      id: 'win-snap-l',
      label: 'Chapga mahkamlash',
      dividerBefore: true,
      disabled: !activeWindow || isMobile,
      onSelect: () => activeWindow && snapWindow(activeWindow.id, 'left'),
    },
    {
      id: 'win-snap-r',
      label: 'O‘ngga mahkamlash',
      disabled: !activeWindow || isMobile,
      onSelect: () => activeWindow && snapWindow(activeWindow.id, 'right'),
    },
    {
      id: 'win-close',
      label: 'Faol oynani yopish',
      shortcut: 'Ctrl+W',
      dividerBefore: true,
      disabled: !activeWindow,
      onSelect: () => activeWindow && closeWindow(activeWindow.id),
    },
  ];

  const toggleMenu = (key: string): void => {
    setNotifPopoverOpen(false);
    setOpenDropdown(openDropdown === key ? null : key);
  };

  const hasUnread = unreadCount > 0 || toasts.length > 0;

  return (
    <header
      ref={barRef}
      role="menubar"
      aria-label="Nexus OS Menu Bar"
      data-testid="nexus-menubar"
      className="nx-shell-surface fixed top-0 left-0 right-0 z-[160] flex items-center justify-between border-b px-3 select-none"
      style={{
        height: isMobile ? 36 : 32,
        borderColor: 'var(--nx-border-subtle)',
      }}
    >
      {/* Left: Brand + Active App + Window Menus */}
      <div className="relative flex items-center gap-1">
        <button
          type="button"
          role="menuitem"
          aria-expanded={openDropdown === 'system'}
          onClick={() => toggleMenu('system')}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
          style={{ color: 'var(--nx-text-primary)' }}
        >
          <Layers size={14} style={{ color: 'var(--nx-accent)' }} aria-hidden="true" />
          <span>Nexus OS</span>
        </button>

        <span
          className="px-1.5 text-xs font-semibold truncate max-w-[140px]"
          style={{ color: 'var(--nx-text-primary)' }}
        >
          {activeManifest ? activeManifest.title : 'Desktop'}
        </span>

        {!isMobile && (
          <button
            type="button"
            role="menuitem"
            aria-expanded={openDropdown === 'window'}
            onClick={() => toggleMenu('window')}
            className="rounded-md px-2 py-0.5 text-xs font-medium cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
            style={{ color: 'var(--nx-text-secondary)' }}
          >
            Window
          </button>
        )}

        {/* Dropdown Portal-like panel */}
        {openDropdown && (
          <div
            role="menu"
            className="nx-shell-surface absolute top-full left-0 mt-1 min-w-[220px] rounded-xl border p-1.5 z-[200]"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              boxShadow: 'var(--nx-shadow-popover)',
            }}
          >
            {(openDropdown === 'system' ? systemMenuItems : windowMenuItems).map((item) => (
              <div key={item.id}>
                {item.dividerBefore && (
                  <div className="my-1 h-px" style={{ backgroundColor: 'var(--nx-border-subtle)' }} />
                )}
                <button
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={() => {
                    setOpenDropdown(null);
                    item.onSelect();
                  }}
                  className="flex w-full items-center justify-between gap-4 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--nx-accent)] hover:text-white"
                  style={{ color: 'var(--nx-text-primary)' }}
                >
                  <span>{item.label}</span>
                  {item.shortcut && <span className="text-[10px] opacity-70">{item.shortcut}</span>}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right: Tray (Search, Palette, Launcher, Fullscreen, Theme, Notifications, Clock) */}
      <div className="relative flex items-center gap-1">
        <button
          type="button"
          data-testid="menubar-search-btn"
          aria-label="Global Search"
          title="Global Search (Ctrl+K)"
          onClick={() => openGlobalSearch()}
          className="flex h-6 w-6 items-center justify-center rounded-md cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
          style={{ color: 'var(--nx-text-secondary)' }}
        >
          <Search size={13} aria-hidden="true" />
        </button>

        <button
          type="button"
          data-testid="menubar-palette-btn"
          aria-label="Command Palette"
          title="Command Palette (Ctrl+Shift+P)"
          onClick={() => openCommandPalette()}
          className="hidden sm:flex h-6 w-6 items-center justify-center rounded-md cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
          style={{ color: 'var(--nx-text-secondary)' }}
        >
          <Terminal size={13} aria-hidden="true" />
        </button>

        <button
          type="button"
          data-testid="menubar-launcher-btn"
          aria-label="App Launcher"
          title="App Launcher"
          onClick={() => openWindow('app-launcher')}
          className="flex h-6 w-6 items-center justify-center rounded-md cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
          style={{ color: 'var(--nx-text-secondary)' }}
        >
          <LayoutGrid size={13} aria-hidden="true" />
        </button>

        <button
          type="button"
          data-testid="menubar-fullscreen-btn"
          aria-label={isFullscreen ? 'To‘liq ekrandan chiqish' : 'To‘liq ekran rejimi'}
          aria-pressed={isFullscreen}
          title={isFullscreen ? 'To‘liq ekrandan chiqish (Esc)' : 'To‘liq ekran rejimi'}
          onClick={() => void toggleFullscreen()}
          className="flex h-6 w-6 items-center justify-center rounded-md cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
          style={{ color: isFullscreen ? 'var(--nx-accent)' : 'var(--nx-text-secondary)' }}
        >
          {isFullscreen ? <Minimize2 size={13} aria-hidden="true" /> : <Maximize2 size={13} aria-hidden="true" />}
        </button>

        <button
          type="button"
          aria-label="Temani almashtirish"
          onClick={() => toggleTheme()}
          className="flex h-6 w-6 items-center justify-center rounded-md cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
          style={{ color: 'var(--nx-text-secondary)' }}
        >
          {theme === 'dark' ? <Sun size={13} aria-hidden="true" /> : <Moon size={13} aria-hidden="true" />}
        </button>

        <button
          type="button"
          data-testid="menubar-notifications-btn"
          aria-label="Bildirishnomalar"
          aria-expanded={notifPopoverOpen}
          onClick={() => {
            setOpenDropdown(null);
            setNotifPopoverOpen((v) => !v);
          }}
          className="relative flex h-6 w-6 items-center justify-center rounded-md cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
          style={{ color: 'var(--nx-text-secondary)' }}
        >
          <Bell size={13} aria-hidden="true" />
          {hasUnread && (
            <span
              data-testid="menubar-unread-dot"
              className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: 'var(--nx-accent)' }}
            />
          )}
        </button>

        <time
          dateTime={now.toISOString()}
          className="nx-tabular px-1.5 text-[11px] font-medium"
          style={{ color: 'var(--nx-text-primary)' }}
        >
          {format(now, isMobile ? 'HH:mm' : 'EEE, d MMM  HH:mm')}
        </time>

        {notifPopoverOpen && (
          <div
            role="dialog"
            aria-label="Tizim bildirishnomalari"
            className="nx-shell-surface absolute top-full right-0 mt-1 w-72 rounded-xl border p-3 z-[200]"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              boxShadow: 'var(--nx-shadow-popover)',
            }}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold">
                Bildirishnomalar {unreadCount > 0 ? `(${unreadCount})` : ''}
              </span>
              {toasts.length > 0 && (
                <button
                  type="button"
                  onClick={clearToasts}
                  className="text-[11px] cursor-pointer"
                  style={{ color: 'var(--nx-accent)' }}
                >
                  Tozalash
                </button>
              )}
            </div>
            {toasts.length === 0 ? (
              <p className="text-[11px] py-2" style={{ color: 'var(--nx-text-muted)' }}>
                Yangi bildirishnomalar yo‘q.
              </p>
            ) : (
              <ul className="space-y-1.5 max-h-48 overflow-y-auto">
                {toasts.map((t) => (
                  <li
                    key={t.id}
                    className="rounded-lg p-2 text-[11px]"
                    style={{ backgroundColor: 'var(--nx-bg-subtle)' }}
                  >
                    <div className="font-medium">{t.title}</div>
                    <div style={{ color: 'var(--nx-text-secondary)' }}>{t.body}</div>
                  </li>
                ))}
              </ul>
            )}

            <button
              type="button"
              data-testid="menubar-open-notifications"
              onClick={() => {
                setNotifPopoverOpen(false);
                openWindow('notification-center');
              }}
              className="mt-2 w-full rounded-lg py-1.5 text-center text-[11px] font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--nx-accent-soft)',
                color: 'var(--nx-accent)',
              }}
            >
              Notification Center’ni ochish
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
