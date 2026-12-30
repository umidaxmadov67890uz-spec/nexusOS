import { useMemo, useState } from 'react';
import { Keyboard, Search, X } from 'lucide-react';
import {
  formatShortcutKeys,
  isMacPlatform,
  SHORTCUT_CATALOG,
  type ShortcutCategory,
} from '@/core/kernel/shortcutCatalog';
import { SettingCard } from './SettingControls';

const CATEGORY_TABS: Array<{ id: 'all' | ShortcutCategory; label: string }> = [
  { id: 'all', label: 'Barchasi' },
  { id: 'global', label: 'Global' },
  { id: 'window', label: 'Window Manager' },
  { id: 'app', label: 'Ilovalar' },
];

const CATEGORY_TITLES: Record<ShortcutCategory, string> = {
  global: 'Global Tizim Yorliqlari',
  window: 'Oyna Boshqaruvi (Window Manager)',
  app: 'Ilova Yorliqlari',
};

export function ShortcutsSection() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | ShortcutCategory>('all');
  const [platformView, setPlatformView] = useState<'auto' | 'win' | 'mac'>('auto');

  const detectedMac = useMemo(() => isMacPlatform(), []);
  const showMac = platformView === 'auto' ? detectedMac : platformView === 'mac';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SHORTCUT_CATALOG.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      const corpus = [
        item.title,
        item.description,
        item.winKeys,
        item.macKeys,
        item.appLabel ?? '',
        item.category,
      ]
        .join(' ')
        .toLowerCase();
      return corpus.includes(q);
    });
  }, [query, category]);

  const grouped = useMemo(() => {
    const order: ShortcutCategory[] = ['global', 'window', 'app'];
    return order
      .map((cat) => ({
        category: cat,
        items: filtered.filter((i) => i.category === cat),
      }))
      .filter((g) => g.items.length > 0);
  }, [filtered]);

  return (
    <div data-testid="settings-shortcuts-section" className="space-y-4">
      <SettingCard
        title="Klaviatura yorliqlari (Keyboard Shortcuts)"
        description="Nexus OS bo‘ylab tezkor navigatsiya va boshqaruv kombinatsiyalari"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex h-8 min-w-[180px] flex-1 items-center gap-2 rounded-lg border px-2.5"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              backgroundColor: 'var(--nx-bg-elevated)',
            }}
          >
            <Search size={13} style={{ color: 'var(--nx-text-muted)' }} aria-hidden="true" />
            <input
              type="text"
              data-testid="shortcuts-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Yorliq yoki amal qidirish..."
              aria-label="Klaviatura yorliqlarini qidirish"
              className="w-full bg-transparent text-xs outline-none"
              style={{ color: 'var(--nx-text-primary)' }}
            />
            {query && (
              <button
                type="button"
                aria-label="Tozalash"
                onClick={() => setQuery('')}
                className="cursor-pointer"
                style={{ color: 'var(--nx-text-muted)' }}
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Platform Preview Switch */}
          <div
            role="group"
            aria-label="Platforma ko‘rinishi"
            className="flex items-center rounded-lg border p-0.5 text-[11px]"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              backgroundColor: 'var(--nx-bg-elevated)',
            }}
          >
            {(
              [
                { id: 'auto', label: detectedMac ? 'Avto (Mac)' : 'Avto (Win/Linux)' },
                { id: 'win', label: 'Win / Linux' },
                { id: 'mac', label: 'macOS' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`shortcuts-platform-${opt.id}`}
                onClick={() => setPlatformView(opt.id)}
                className="rounded-md px-2 py-1 font-medium cursor-pointer"
                style={{
                  backgroundColor: platformView === opt.id ? 'var(--nx-accent)' : 'transparent',
                  color: platformView === opt.id ? 'var(--nx-accent-contrast)' : 'var(--nx-text-secondary)',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`shortcuts-cat-${tab.id}`}
              onClick={() => setCategory(tab.id)}
              className="rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer"
              style={{
                backgroundColor: category === tab.id ? 'var(--nx-accent)' : 'var(--nx-bg-elevated)',
                color: category === tab.id ? 'var(--nx-accent-contrast)' : 'var(--nx-text-secondary)',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </SettingCard>

      {grouped.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center gap-2 rounded-xl border p-8 text-center"
          style={{
            borderColor: 'var(--nx-border-subtle)',
            backgroundColor: 'var(--nx-bg-subtle)',
          }}
        >
          <Keyboard size={22} style={{ color: 'var(--nx-text-muted)' }} />
          <p className="text-xs" style={{ color: 'var(--nx-text-muted)' }}>
            Mos klaviatura yorlig‘i topilmadi
          </p>
        </div>
      ) : (
        grouped.map((group) => (
          <SettingCard key={group.category} title={CATEGORY_TITLES[group.category]}>
            <div className="divide-y" style={{ borderColor: 'var(--nx-border-subtle)' }}>
              {group.items.map((item) => (
                <div
                  key={item.id}
                  data-testid={`shortcut-row-${item.id}`}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-medium" style={{ color: 'var(--nx-text-primary)' }}>
                        {item.title}
                      </span>
                      {item.appLabel && (
                        <span
                          className="rounded-full px-1.5 py-0.5 text-[10px]"
                          style={{
                            backgroundColor: 'var(--nx-bg-elevated)',
                            color: 'var(--nx-text-muted)',
                          }}
                        >
                          {item.appLabel}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
                      {item.description}
                    </p>
                  </div>

                  <kbd
                    className="shrink-0 rounded-lg border px-2 py-1 font-mono text-[11px] font-medium"
                    style={{
                      borderColor: 'var(--nx-border-strong)',
                      backgroundColor: 'var(--nx-bg-elevated)',
                      color: 'var(--nx-text-primary)',
                    }}
                  >
                    {formatShortcutKeys(item, showMac)}
                  </kbd>
                </div>
              ))}
            </div>
          </SettingCard>
        ))
      )}
    </div>
  );
}
