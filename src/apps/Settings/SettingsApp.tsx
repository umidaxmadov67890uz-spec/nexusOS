import { useEffect, useState } from 'react';
import {
  Accessibility,
  Dock as DockIcon,
  HardDrive,
  Keyboard,
  Monitor,
  Palette,
  Sliders,
} from 'lucide-react';
import type { WindowState } from '@/core/types/window.types';
import { useViewportMode } from '@/core/kernel/responsiveHook';
import { AppearanceSection } from './AppearanceSection';
import { DockSection } from './DockSection';
import { DesktopSection } from './DesktopSection';
import { AccessibilitySection } from './AccessibilitySection';
import { StorageBackupSection } from './StorageBackupSection';
import { ShortcutsSection } from './ShortcutsSection';
import { GeneralSection } from './GeneralSection';

type SettingsSectionId =
  | 'general'
  | 'appearance'
  | 'dock'
  | 'desktop'
  | 'accessibility'
  | 'shortcuts'
  | 'storage';

const SECTIONS: Array<{
  id: SettingsSectionId;
  label: string;
  Icon: typeof Palette;
}> = [
  { id: 'appearance', label: 'Appearance', Icon: Palette },
  { id: 'dock', label: 'Dock', Icon: DockIcon },
  { id: 'desktop', label: 'Desktop', Icon: Monitor },
  { id: 'accessibility', label: 'Animations & A11y', Icon: Accessibility },
  { id: 'shortcuts', label: 'Keyboard Shortcuts', Icon: Keyboard },
  { id: 'storage', label: 'Storage & Backup', Icon: HardDrive },
  { id: 'general', label: 'General', Icon: Sliders },
];

interface SettingsAppProps {
  win: WindowState;
}

export function SettingsApp({ win }: SettingsAppProps) {
  const viewportMode = useViewportMode();
  const isMobile = viewportMode === 'mobile';

  const initialSection = ((): SettingsSectionId => {
    const req = win.launchParams?.section as SettingsSectionId | undefined;
    return SECTIONS.some((s) => s.id === req) ? req! : 'appearance';
  })();

  const [activeSection, setActiveSection] = useState<SettingsSectionId>(initialSection);

  useEffect(() => {
    const req = win.launchParams?.section as SettingsSectionId | undefined;
    if (req && SECTIONS.some((s) => s.id === req)) {
      setActiveSection(req);
    }
  }, [win.launchParams?.section]);

  const activeMeta = SECTIONS.find((s) => s.id === activeSection) ?? SECTIONS[0]!;

  return (
    <div
      data-testid="settings-app"
      className={`flex h-full w-full overflow-hidden ${isMobile ? 'flex-col' : 'flex-row'}`}
      style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
    >
      {/* Sidebar (Desktop/Tablet) or Compact Tabs (Mobile) */}
      {isMobile ? (
        <nav
          aria-label="Settings kategoriyalari"
          className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b px-3 py-2"
          style={{
            borderColor: 'var(--nx-border-subtle)',
            backgroundColor: 'var(--nx-bg-subtle)',
          }}
        >
          {SECTIONS.map(({ id, label, Icon }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`settings-nav-${id}`}
                onClick={() => setActiveSection(id)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--nx-accent)' : 'var(--nx-bg-elevated)',
                  color: active ? 'var(--nx-accent-contrast)' : 'var(--nx-text-primary)',
                }}
              >
                <Icon size={13} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      ) : (
        <aside
          aria-label="Settings kategoriyalari"
          className="w-48 shrink-0 border-r p-2.5 space-y-1 select-none"
          style={{
            borderColor: 'var(--nx-border-subtle)',
            backgroundColor: 'var(--nx-bg-subtle)',
          }}
        >
          <div
            className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--nx-text-muted)' }}
          >
            System Settings
          </div>
          {SECTIONS.map(({ id, label, Icon }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`settings-nav-${id}`}
                onClick={() => setActiveSection(id)}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--nx-accent)' : 'transparent',
                  color: active ? 'var(--nx-accent-contrast)' : 'var(--nx-text-primary)',
                }}
              >
                <Icon
                  size={15}
                  style={{ color: active ? 'var(--nx-accent-contrast)' : 'var(--nx-accent)' }}
                />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </aside>
      )}

      {/* Content Panel */}
      <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-5">
        <div className="mx-auto max-w-2xl space-y-4">
          <div className="border-b pb-2.5" style={{ borderColor: 'var(--nx-border-subtle)' }}>
            <h2 className="text-sm font-semibold">{activeMeta.label}</h2>
          </div>

          {activeSection === 'appearance' && <AppearanceSection />}
          {activeSection === 'dock' && <DockSection />}
          {activeSection === 'desktop' && <DesktopSection />}
          {activeSection === 'accessibility' && <AccessibilitySection />}
          {activeSection === 'shortcuts' && <ShortcutsSection />}
          {activeSection === 'storage' && <StorageBackupSection />}
          {activeSection === 'general' && <GeneralSection />}
        </div>
      </main>
    </div>
  );
}
