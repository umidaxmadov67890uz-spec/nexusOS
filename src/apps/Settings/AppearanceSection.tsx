import { Check, Monitor, Moon, Sun } from 'lucide-react';
import type { AccentColorId, ThemeMode } from '@/core/types/system.types';
import { resolveEffectiveTheme } from '@/core/utils/formatters';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { WALLPAPERS } from '@/shell/shared/wallpapers';
import { SettingCard } from './SettingControls';

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string; Icon: typeof Sun }> = [
  { id: 'light', label: 'Light Mode', Icon: Sun },
  { id: 'dark', label: 'Dark Mode', Icon: Moon },
  { id: 'system', label: 'System Default', Icon: Monitor },
];

const ACCENT_OPTIONS: Array<{ id: AccentColorId; label: string; hex: string }> = [
  { id: 'blue', label: 'Blue', hex: '#2563eb' },
  { id: 'indigo', label: 'Indigo', hex: '#4f46e5' },
  { id: 'emerald', label: 'Emerald', hex: '#059669' },
  { id: 'amber', label: 'Amber', hex: '#d97706' },
  { id: 'slate', label: 'Slate', hex: '#475569' },
];

export function AppearanceSection() {
  const theme = useSettingsStore((s) => s.theme);
  const wallpaperId = useSettingsStore((s) => s.wallpaperId);
  const accentColor = useSettingsStore((s) => s.accentColor);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const setWallpaperId = useSettingsStore((s) => s.setWallpaperId);
  const setAccentColor = useSettingsStore((s) => s.setAccentColor);

  const effectiveTheme = resolveEffectiveTheme(theme);

  return (
    <div className="space-y-4">
      <SettingCard title="Tema rejimi" description="Yorug‘, qorong‘i yoki tizim standart ko‘rinishini tanlang">
        <div className="grid grid-cols-3 gap-2">
          {THEME_OPTIONS.map(({ id, label, Icon }) => {
            const active = theme === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`settings-theme-${id}`}
                aria-pressed={active}
                onClick={() => setTheme(id)}
                className="flex flex-col items-center gap-2 rounded-xl border p-3 text-xs font-medium cursor-pointer transition-colors"
                style={{
                  borderColor: active ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
                  backgroundColor: active ? 'var(--nx-accent-soft)' : 'var(--nx-bg-elevated)',
                  color: 'var(--nx-text-primary)',
                }}
              >
                <Icon size={18} style={{ color: active ? 'var(--nx-accent)' : 'var(--nx-text-secondary)' }} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </SettingCard>

      <SettingCard title="Urg‘u rangi (Accent)" description="Interfeys tugmalari va faol elementlar rangi">
        <div className="flex flex-wrap items-center gap-2.5">
          {ACCENT_OPTIONS.map((opt) => {
            const active = accentColor === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-label={opt.label}
                aria-pressed={active}
                data-testid={`settings-accent-${opt.id}`}
                onClick={() => setAccentColor(opt.id)}
                className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                style={{
                  borderColor: active ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
                  backgroundColor: 'var(--nx-bg-elevated)',
                }}
              >
                <span
                  className="flex h-4 w-4 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: opt.hex }}
                >
                  {active && <Check size={10} strokeWidth={3} />}
                </span>
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </SettingCard>

      <SettingCard title="Ish stoli foni (Wallpaper)" description="Tanlangan fon Desktop’da darhol aks etadi">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {WALLPAPERS.map((wp) => {
            const active = wallpaperId === wp.id;
            const bg = effectiveTheme === 'dark' ? wp.darkBackground : wp.lightBackground;
            return (
              <button
                key={wp.id}
                type="button"
                data-testid={`settings-wallpaper-${wp.id}`}
                aria-pressed={active}
                onClick={() => setWallpaperId(wp.id)}
                className="group overflow-hidden rounded-xl border text-left cursor-pointer transition-all"
                style={{
                  borderColor: active ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
                  boxShadow: active ? '0 0 0 1px var(--nx-accent)' : 'none',
                  backgroundColor: 'var(--nx-bg-elevated)',
                }}
              >
                <div className="relative h-16 w-full overflow-hidden" style={wp.imageUrl ? undefined : { background: bg }}>
                  {wp.imageUrl && (
                    <img
                      src={wp.imageUrl}
                      alt={wp.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  )}
                  {active && (
                    <span
                      className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full text-white shadow"
                      style={{ backgroundColor: 'var(--nx-accent)' }}
                    >
                      <Check size={11} strokeWidth={3} />
                    </span>
                  )}
                </div>
                <div className="px-2.5 py-1.5">
                  <div className="text-[11px] font-medium truncate">{wp.name}</div>
                  {wp.author && (
                    <div className="text-[10px] truncate" style={{ color: 'var(--nx-text-muted)' }}>
                      {wp.author} · Unsplash
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </SettingCard>
    </div>
  );
}
