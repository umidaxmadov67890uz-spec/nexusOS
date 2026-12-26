import { X, Layers } from 'lucide-react';
import { useWindowStore } from '@/stores/useWindowStore';
import { AppIcon } from '@/shell/shared/AppIcon';

export function MobileAppSwitcher() {
  const isOpen = useWindowStore((s) => s.mobileSwitcherOpen);
  const windows = useWindowStore((s) => s.windows);
  const zOrder = useWindowStore((s) => s.zOrder);
  const activeWindowId = useWindowStore((s) => s.activeWindowId);
  const focusWindow = useWindowStore((s) => s.focusWindow);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const setMobileSwitcherOpen = useWindowStore((s) => s.setMobileSwitcherOpen);

  if (!isOpen) return null;

  const orderedWindows = [...zOrder]
    .reverse()
    .map((id) => windows[id])
    .filter((w): w is NonNullable<typeof w> => Boolean(w));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mobil ilovalar almashinuvchisi"
      data-testid="mobile-app-switcher"
      className="nx-shell-surface fixed inset-0 z-[1000] flex flex-col p-4 pt-12 pb-20"
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers size={18} style={{ color: 'var(--nx-accent)' }} aria-hidden="true" />
          <h2 className="text-sm font-semibold">Ochiq ilovalar ({orderedWindows.length})</h2>
        </div>
        <button
          type="button"
          onClick={() => setMobileSwitcherOpen(false)}
          className="rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
          style={{ backgroundColor: 'var(--nx-bg-subtle)', color: 'var(--nx-text-primary)' }}
        >
          Yopish
        </button>
      </div>

      {orderedWindows.length === 0 ? (
        <div className="flex flex-1 items-center justify-center text-xs" style={{ color: 'var(--nx-text-muted)' }}>
          Hozircha ochiq ilovalar yo‘q.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 overflow-y-auto">
          {orderedWindows.map((win) => {
            const isCurrent = win.id === activeWindowId && !win.isMinimized;
            return (
              <div
                key={win.id}
                className="flex flex-col justify-between rounded-2xl border p-3.5"
                style={{
                  backgroundColor: 'var(--nx-bg-window)',
                  borderColor: isCurrent ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
                  boxShadow: 'var(--nx-shadow-popover)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <AppIcon appId={win.appId} size="md" />
                  <button
                    type="button"
                    aria-label={`${win.title} yopish`}
                    onClick={() => closeWindow(win.id)}
                    className="rounded-full p-1 cursor-pointer"
                    style={{ backgroundColor: 'var(--nx-bg-subtle)', color: 'var(--nx-text-secondary)' }}
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => focusWindow(win.id)}
                  className="mt-4 text-left cursor-pointer"
                >
                  <div className="truncate text-xs font-semibold">{win.title}</div>
                  <div className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
                    {win.isMinimized ? 'Minimallashtirilgan' : isCurrent ? 'Faol' : 'Fonda'}
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
