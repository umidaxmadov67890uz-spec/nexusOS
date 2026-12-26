import { ArrowDown, ArrowUp } from 'lucide-react';
import { getAllAppManifests } from '@/core/registry/appRegistry';
import type { DockPosition, DockSize } from '@/core/types/system.types';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { AppIcon } from '@/shell/shared/AppIcon';
import { SettingCard, SettingToggleRow } from './SettingControls';

const DOCK_SIZES: Array<{ id: DockSize; label: string }> = [
  { id: 'sm', label: 'Kichik' },
  { id: 'md', label: 'O‘rtacha' },
  { id: 'lg', label: 'Katta' },
];

const DOCK_POSITIONS: Array<{ id: DockPosition; label: string }> = [
  { id: 'bottom', label: 'Pastda' },
  { id: 'left', label: 'Chapda' },
  { id: 'right', label: 'O‘ngda' },
];

export function DockSection() {
  const dockSize = useSettingsStore((s) => s.dockSize);
  const dockPosition = useSettingsStore((s) => s.dockPosition ?? 'bottom');
  const dockAutoHide = useSettingsStore((s) => s.dockAutoHide);
  const dockMagnification = useSettingsStore((s) => s.dockMagnification ?? true);
  const dockAnimation = useSettingsStore((s) => s.dockAnimation ?? true);
  const pinnedApps = useSettingsStore((s) => s.pinnedApps);

  const setDockSize = useSettingsStore((s) => s.setDockSize);
  const setDockPosition = useSettingsStore((s) => s.setDockPosition);
  const setDockAutoHide = useSettingsStore((s) => s.setDockAutoHide);
  const setDockMagnification = useSettingsStore((s) => s.setDockMagnification);
  const setDockAnimation = useSettingsStore((s) => s.setDockAnimation);
  const togglePinnedApp = useSettingsStore((s) => s.togglePinnedApp);
  const movePinnedApp = useSettingsStore((s) => s.movePinnedApp);

  const manageableApps = getAllAppManifests().filter((m) => m.id !== 'recycle-bin');

  return (
    <div className="space-y-4">
      <SettingCard title="Dock o‘lchami va joylashuvi" description="Barcha o‘zgarishlar Dock’da darhol qo‘llanadi">
        <div className="space-y-3">
          <div>
            <div className="mb-1.5 text-[11px] font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
              Ikonka o‘lchami
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DOCK_SIZES.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`settings-dock-size-${opt.id}`}
                  aria-pressed={dockSize === opt.id}
                  onClick={() => setDockSize(opt.id)}
                  className="rounded-lg border py-1.5 text-xs font-medium cursor-pointer"
                  style={{
                    borderColor: dockSize === opt.id ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
                    backgroundColor: dockSize === opt.id ? 'var(--nx-accent-soft)' : 'var(--nx-bg-elevated)',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
              Ekrandagi joylashuvi (Desktop / Tablet)
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DOCK_POSITIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`settings-dock-pos-${opt.id}`}
                  aria-pressed={dockPosition === opt.id}
                  onClick={() => setDockPosition(opt.id)}
                  className="rounded-lg border py-1.5 text-xs font-medium cursor-pointer"
                  style={{
                    borderColor: dockPosition === opt.id ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
                    backgroundColor: dockPosition === opt.id ? 'var(--nx-accent-soft)' : 'var(--nx-bg-elevated)',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </SettingCard>

      <SettingCard title="Xatti-harakat va effektlar">
        <div className="divide-y" style={{ borderColor: 'var(--nx-border-subtle)' }}>
          <SettingToggleRow
            id="dock-autohide-switch"
            testId="settings-dock-autohide"
            label="Dock’ni avtomatik yashirish (Auto Hide)"
            description="Kursor chetga borganda Dock ko‘rinadi"
            checked={dockAutoHide}
            onChange={setDockAutoHide}
          />
          <SettingToggleRow
            id="dock-magnification-switch"
            testId="settings-dock-magnification"
            label="Kattalashtirish (Magnification)"
            description="Kursor ustiga kelganda ikonka kattalashadi"
            checked={dockMagnification}
            onChange={setDockMagnification}
          />
          <SettingToggleRow
            id="dock-animation-switch"
            testId="settings-dock-animation"
            label="Dock animatsiyasi"
            description="Bosish va harakat animatsiyalari"
            checked={dockAnimation}
            onChange={setDockAnimation}
          />
        </div>
      </SettingCard>

      <SettingCard title="Dock’dagi ilovalar" description="Qaysi ilovalar Dock’da mahkamlanishini boshqaring">
        <div className="space-y-1.5">
          {manageableApps.map((app) => {
            const pinnedIdx = pinnedApps.indexOf(app.id);
            const isPinned = pinnedIdx !== -1;
            return (
              <div
                key={app.id}
                className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5"
                style={{
                  borderColor: 'var(--nx-border-subtle)',
                  backgroundColor: 'var(--nx-bg-elevated)',
                }}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <AppIcon appId={app.id} size="xs" />
                  <span className="truncate text-xs font-medium">{app.title}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {isPinned && (
                    <>
                      <button
                        type="button"
                        aria-label={`${app.title} yuqoriga`}
                        disabled={pinnedIdx <= 0}
                        onClick={() => movePinnedApp(app.id, -1)}
                        className="rounded p-1 cursor-pointer disabled:opacity-30"
                        style={{ backgroundColor: 'var(--nx-bg-subtle)' }}
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        aria-label={`${app.title} pastga`}
                        disabled={pinnedIdx >= pinnedApps.length - 1}
                        onClick={() => movePinnedApp(app.id, 1)}
                        className="rounded p-1 cursor-pointer disabled:opacity-30"
                        style={{ backgroundColor: 'var(--nx-bg-subtle)' }}
                      >
                        <ArrowDown size={12} />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    data-testid={`settings-dock-pin-${app.id}`}
                    onClick={() => togglePinnedApp(app.id)}
                    className="rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer"
                    style={{
                      backgroundColor: isPinned ? 'var(--nx-accent-soft)' : 'var(--nx-bg-subtle)',
                      color: isPinned ? 'var(--nx-accent)' : 'var(--nx-text-secondary)',
                    }}
                  >
                    {isPinned ? 'Ko‘rsatilmoqda' : 'Yashirilgan'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </SettingCard>
    </div>
  );
}
