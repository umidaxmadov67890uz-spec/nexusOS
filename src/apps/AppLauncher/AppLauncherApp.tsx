import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Sparkles, X } from 'lucide-react';
import type { AppCategory, AppId } from '@/core/types/app.types';
import type { WindowState } from '@/core/types/window.types';
import { getAllAppManifests } from '@/core/registry/appRegistry';
import { useWindowStore } from '@/stores/useWindowStore';
import { AppIcon } from '@/shell/shared/AppIcon';

const USAGE_STORAGE_KEY = 'nexus-os:app-usage:v1';

const CATEGORY_LABELS: Record<'all' | AppCategory, string> = {
  all: 'Barchasi',
  system: 'Tizim',
  productivity: 'Samaradorlik',
  utilities: 'Vositalar',
  media: 'Media',
};

function loadUsageCounts(): Record<string, number> {
  try {
    const raw = localStorage.getItem(USAGE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function recordAppLaunch(appId: AppId): Record<string, number> {
  const counts = loadUsageCounts();
  const next = { ...counts, [appId]: (counts[appId] ?? 0) + 1 };
  try {
    localStorage.setItem(USAGE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Non-fatal
  }
  return next;
}

interface AppLauncherAppProps {
  win: WindowState;
}

export function AppLauncherApp({ win }: AppLauncherAppProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | AppCategory>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [usageCounts, setUsageCounts] = useState<Record<string, number>>(() => loadUsageCounts());
  const searchRef = useRef<HTMLInputElement>(null);

  const openWindow = useWindowStore((s) => s.openWindow);
  const closeWindow = useWindowStore((s) => s.closeWindow);

  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  const allApps = useMemo(
    () => getAllAppManifests().filter((app) => app.id !== 'app-launcher'),
    []
  );

  const frequentApps = useMemo(() => {
    const used = allApps.filter((a) => (usageCounts[a.id] ?? 0) > 0);
    if (used.length > 0) {
      return [...used]
        .sort((a, b) => (usageCounts[b.id] ?? 0) - (usageCounts[a.id] ?? 0))
        .slice(0, 4);
    }
    return allApps.filter((a) => a.pinnedByDefault).slice(0, 4);
  }, [allApps, usageCounts]);

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allApps.filter((app) => {
      if (category !== 'all' && app.category !== category) return false;
      if (!q) return true;
      return (
        app.title.toLowerCase().includes(q) ||
        (app.shortTitle?.toLowerCase().includes(q) ?? false) ||
        app.description.toLowerCase().includes(q)
      );
    });
  }, [allApps, category, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, category]);

  const launchApp = (appId: AppId): void => {
    setUsageCounts(recordAppLaunch(appId));
    openWindow(appId);
    closeWindow(win.id);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeWindow(win.id);
      return;
    }

    if (filteredApps.length === 0) return;

    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filteredApps.length);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filteredApps.length) % filteredApps.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredApps[activeIndex] ?? filteredApps[0];
      if (target) {
        launchApp(target.id);
      }
    }
  };

  return (
    <div
      data-testid="app-launcher-app"
      onKeyDown={handleKeyDown}
      className="flex h-full w-full flex-col overflow-hidden p-4 gap-4"
      style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
    >
      {/* Search Bar */}
      <div
        className="flex h-9 items-center gap-2 rounded-xl border px-3"
        style={{
          borderColor: 'var(--nx-border-strong)',
          backgroundColor: 'var(--nx-bg-subtle)',
        }}
      >
        <Search size={15} style={{ color: 'var(--nx-text-muted)' }} aria-hidden="true" />
        <input
          ref={searchRef}
          type="text"
          data-testid="launcher-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ilova qidirish (Enter — ochish, Esc — yopish)..."
          aria-label="Ilova qidirish"
          className="w-full bg-transparent text-xs outline-none"
          style={{ color: 'var(--nx-text-primary)' }}
        />
        {query && (
          <button
            type="button"
            aria-label="Qidiruvni tozalash"
            onClick={() => setQuery('')}
            className="cursor-pointer"
            style={{ color: 'var(--nx-text-muted)' }}
          >
            <X size={13} />
          </button>
        )}
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(Object.keys(CATEGORY_LABELS) as Array<'all' | AppCategory>).map((cat) => (
          <button
            key={cat}
            type="button"
            data-testid={`launcher-cat-${cat}`}
            onClick={() => setCategory(cat)}
            className="rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer"
            style={{
              backgroundColor: category === cat ? 'var(--nx-accent)' : 'var(--nx-bg-subtle)',
              color: category === cat ? 'var(--nx-accent-contrast)' : 'var(--nx-text-secondary)',
            }}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto space-y-4 pr-1">
        {/* Frequent Apps */}
        {!query && category === 'all' && frequentApps.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--nx-text-muted)' }}>
              <Sparkles size={12} style={{ color: 'var(--nx-accent)' }} />
              <span>Tez-tez ishlatiladigan</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {frequentApps.map((app) => (
                <button
                  key={`freq-${app.id}`}
                  type="button"
                  onClick={() => launchApp(app.id)}
                  className="flex items-center gap-2.5 rounded-xl border p-2.5 text-left cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                  style={{
                    borderColor: 'var(--nx-border-subtle)',
                    backgroundColor: 'var(--nx-bg-subtle)',
                  }}
                >
                  <AppIcon appId={app.id} size="sm" />
                  <span className="truncate text-xs font-medium">{app.title}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* All Apps Grid */}
        <section className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--nx-text-muted)' }}>
            Barcha ilovalar ({filteredApps.length})
          </div>

          {filteredApps.length === 0 ? (
            <div className="rounded-xl border p-8 text-center text-xs" style={{ borderColor: 'var(--nx-border-subtle)', color: 'var(--nx-text-muted)' }}>
              Mos ilova topilmadi
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {filteredApps.map((app, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={app.id}
                    type="button"
                    data-testid={`launcher-app-${app.id}`}
                    data-selected={isSelected ? 'true' : 'false'}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => launchApp(app.id)}
                    className="flex flex-col items-center gap-2 rounded-2xl border p-3 text-center cursor-pointer transition-colors"
                    style={{
                      borderColor: isSelected ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
                      backgroundColor: isSelected ? 'var(--nx-accent-soft)' : 'var(--nx-bg-subtle)',
                    }}
                  >
                    <AppIcon appId={app.id} size="md" />
                    <div className="w-full min-w-0">
                      <div className="truncate text-xs font-semibold">{app.title}</div>
                      <div className="line-clamp-2 mt-0.5 text-[10px]" style={{ color: 'var(--nx-text-muted)' }}>
                        {app.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
