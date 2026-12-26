import { Grid } from 'lucide-react';
import type { DesktopIconSize, DesktopSortBy } from '@/core/types/system.types';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { SettingCard, SettingToggleRow } from './SettingControls';

const ICON_SIZES: Array<{ id: DesktopIconSize; label: string }> = [
  { id: 'sm', label: 'Kichik' },
  { id: 'md', label: 'O‘rtacha' },
  { id: 'lg', label: 'Katta' },
];

const SORT_MODES: Array<{ id: DesktopSortBy; label: string }> = [
  { id: 'manual', label: 'Qo‘lda (Erkin)' },
  { id: 'name', label: 'Nomi bo‘yicha' },
  { id: 'kind', label: 'Turi bo‘yicha' },
];

export function DesktopSection() {
  const showDesktopIcons = useSettingsStore((s) => s.showDesktopIcons ?? true);
  const desktopIconSize = useSettingsStore((s) => s.desktopIconSize ?? 'md');
  const desktopSortBy = useSettingsStore((s) => s.desktopSortBy ?? 'manual');

  const setShowDesktopIcons = useSettingsStore((s) => s.setShowDesktopIcons);
  const setDesktopIconSize = useSettingsStore((s) => s.setDesktopIconSize);
  const setDesktopSortBy = useSettingsStore((s) => s.setDesktopSortBy);
  const iconPositions = useDesktopStore((s) => s.iconPositions);
  const autoArrangeIcons = useDesktopStore((s) => s.autoArrangeIcons);

  return (
    <div className="space-y-4">
      <SettingCard title="Desktop ikonkalari" description="Ish stolidagi yorliq va fayl ko‘rinishi">
        <SettingToggleRow
          id="desktop-icons-visible"
          testId="settings-desktop-icons"
          label="Desktop ikonkalarini ko‘rsatish"
          description="O‘chirilsa, Desktop toza fon ko‘rinishida bo‘ladi"
          checked={showDesktopIcons}
          onChange={setShowDesktopIcons}
        />

        <div className="pt-2">
          <div className="mb-1.5 text-[11px] font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
            Ikonka o‘lchami
          </div>
          <div className="grid grid-cols-3 gap-2">
            {ICON_SIZES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`settings-desktop-size-${opt.id}`}
                onClick={() => setDesktopIconSize(opt.id)}
                className="rounded-lg border py-1.5 text-xs font-medium cursor-pointer"
                style={{
                  borderColor: desktopIconSize === opt.id ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
                  backgroundColor: desktopIconSize === opt.id ? 'var(--nx-accent-soft)' : 'var(--nx-bg-elevated)',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </SettingCard>

      <SettingCard title="Tartiblash va panjara (Grid)" description="Desktop elementlarini joylashtirish tartibi">
        <div className="grid grid-cols-3 gap-2">
          {SORT_MODES.map((opt) => (
            <button
              key={opt.id}
              type="button"
              data-testid={`settings-desktop-sort-${opt.id}`}
              onClick={() => setDesktopSortBy(opt.id)}
              className="rounded-lg border py-1.5 text-xs font-medium cursor-pointer"
              style={{
                borderColor: desktopSortBy === opt.id ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
                backgroundColor: desktopSortBy === opt.id ? 'var(--nx-accent-soft)' : 'var(--nx-bg-elevated)',
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={() => autoArrangeIcons(Object.keys(iconPositions))}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              backgroundColor: 'var(--nx-bg-elevated)',
            }}
          >
            <Grid size={13} />
            Ikonlarni panjara bo‘yicha tekislash
          </button>
        </div>
      </SettingCard>
    </div>
  );
}
