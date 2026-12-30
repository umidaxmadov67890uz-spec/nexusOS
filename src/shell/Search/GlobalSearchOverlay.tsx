import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { liveQuery } from 'dexie';
import {
  Bell,
  Calendar,
  CheckSquare,
  File as FileIcon,
  FileText,
  Folder,
  Loader2,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { nexusDb } from '@/core/storage/db';
import { seedDatabase } from '@/core/storage/seed';
import { openVfsNode } from '@/core/kernel/fileOpener';
import {
  loadGlobalSearchSnapshot,
  searchGlobalSnapshot,
  splitHighlightParts,
  type GlobalSearchResult,
  type GlobalSearchSnapshot,
  type NoteTextCache,
  type SearchFilterCategory,
  type SearchResultCategory,
} from '@/core/search/globalSearchService';
import { useOverlayStore } from '@/stores/useOverlayStore';
import { useWindowStore } from '@/stores/useWindowStore';
import { AppIcon } from '@/shell/shared/AppIcon';

const FILTER_TABS: Array<{ id: SearchFilterCategory; label: string }> = [
  { id: 'all', label: 'Barchasi' },
  { id: 'app', label: 'Ilovalar' },
  { id: 'file', label: 'Fayl va papkalar' },
  { id: 'note', label: 'Notes' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'task', label: 'Vazifalar' },
  { id: 'notification', label: 'Bildirishnomalar' },
];

const CATEGORY_GROUP_LABEL: Record<SearchResultCategory, string> = {
  app: 'Ilovalar',
  note: 'Notes',
  folder: 'Papkalar',
  file: 'Fayllar',
  calendar: 'Calendar tadbirlari',
  task: 'Vazifalar',
  notification: 'Bildirishnomalar',
};

function HighlightedText({ text, query }: { text: string; query: string }) {
  const parts = useMemo(() => splitHighlightParts(text, query), [text, query]);
  return (
    <>
      {parts.map((part, idx) =>
        part.match ? (
          <mark
            key={idx}
            className="rounded px-0.5 font-semibold"
            style={{
              backgroundColor: 'var(--nx-accent-soft)',
              color: 'var(--nx-accent)',
            }}
          >
            {part.text}
          </mark>
        ) : (
          <span key={idx}>{part.text}</span>
        )
      )}
    </>
  );
}

function ResultIcon({ item }: { item: GlobalSearchResult }) {
  if (item.category === 'app' && item.appId) {
    return <AppIcon appId={item.appId} size="sm" />;
  }
  const boxStyle = {
    backgroundColor: 'var(--nx-bg-subtle)',
    color: item.isTrashed ? 'var(--nx-danger)' : 'var(--nx-accent)',
  };
  const Icon =
    item.category === 'folder'
      ? Folder
      : item.category === 'note'
        ? FileText
        : item.category === 'calendar'
          ? Calendar
          : item.category === 'task'
            ? CheckSquare
            : item.category === 'notification'
              ? Bell
              : FileIcon;

  return (
    <span
      aria-hidden="true"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
      style={boxStyle}
    >
      <Icon size={15} />
    </span>
  );
}

export function GlobalSearchOverlay() {
  const activeOverlay = useOverlayStore((s) => s.activeOverlay);
  const initialSearchQuery = useOverlayStore((s) => s.initialSearchQuery);
  const closeOverlays = useOverlayStore((s) => s.closeOverlays);
  const openWindow = useWindowStore((s) => s.openWindow);

  const isOpen = activeOverlay === 'global-search';

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [category, setCategory] = useState<SearchFilterCategory>('all');
  const [includeTrash, setIncludeTrash] = useState(false);
  const [loading, setLoading] = useState(false);
  const [snapshot, setSnapshot] = useState<GlobalSearchSnapshot | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const noteCacheRef = useRef<NoteTextCache>(new Map());

  // Reset & focus when opened
  useEffect(() => {
    if (!isOpen) return;
    setQuery(initialSearchQuery);
    setDebouncedQuery(initialSearchQuery);
    setCategory('all');
    setIncludeTrash(false);
    setActiveIndex(0);
    const raf = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(raf);
  }, [isOpen, initialSearchQuery]);

  // Debounce search text to stay responsive on large datasets
  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
    }, 100);
    return () => window.clearTimeout(timer);
  }, [query, isOpen]);

  // Live Dexie subscription ONLY while Global Search overlay is open
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    let sub: { unsubscribe: () => void } | null = null;
    setLoading(true);

    void seedDatabase()
      .then(() => {
        if (cancelled) return;
        sub = liveQuery(() =>
          loadGlobalSearchSnapshot(nexusDb, noteCacheRef.current)
        ).subscribe({
          next: (snap) => {
            if (cancelled) return;
            setSnapshot(snap);
            setLoading(false);
          },
          error: () => {
            if (!cancelled) setLoading(false);
          },
        });
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      sub?.unsubscribe();
    };
  }, [isOpen]);

  const results = useMemo(() => {
    if (!snapshot) return [];
    return searchGlobalSnapshot(snapshot, debouncedQuery, {
      category,
      includeTrash,
      limit: 60,
    });
  }, [snapshot, debouncedQuery, category, includeTrash]);

  useEffect(() => {
    setActiveIndex(0);
  }, [debouncedQuery, category, includeTrash]);

  useEffect(() => {
    if (!isOpen) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-result-index="${activeIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, isOpen]);

  if (!isOpen) return null;

  const groupedSections = (() => {
    const groups = new Map<SearchResultCategory, GlobalSearchResult[]>();
    for (const item of results) {
      const existing = groups.get(item.category);
      if (existing) existing.push(item);
      else groups.set(item.category, [item]);
    }
    return Array.from(groups.entries());
  })();

  // Flatten in visual render order so keyboard ArrowUp/ArrowDown matches displayed order
  const orderedResults = groupedSections.flatMap(([, items]) => items);

  const handleSelectResult = (item: GlobalSearchResult): void => {
    closeOverlays();

    if (item.category === 'app' && item.appId) {
      openWindow(item.appId);
      return;
    }

    if (item.node) {
      openVfsNode(item.node);
      return;
    }

    if (item.event) {
      openWindow('calendar', { eventId: item.event.id, dateMs: item.event.startAt });
      return;
    }

    if (item.task) {
      openWindow('task-manager', { taskId: item.task.id });
      return;
    }

    if (item.notification) {
      openWindow('notification-center', { notificationId: item.notification.id });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeOverlays();
      return;
    }

    if (orderedResults.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % orderedResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + orderedResults.length) % orderedResults.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      // If user hits Enter before debounce settles, compute fresh results for current input synchronously
      if (snapshot && query !== debouncedQuery) {
        const freshResults = searchGlobalSnapshot(snapshot, query, {
          category,
          includeTrash,
          limit: 60,
        });
        const freshGroups = new Map<SearchResultCategory, GlobalSearchResult[]>();
        for (const item of freshResults) {
          const existing = freshGroups.get(item.category);
          if (existing) existing.push(item);
          else freshGroups.set(item.category, [item]);
        }
        const firstFresh = Array.from(freshGroups.values()).flat()[0];
        if (firstFresh) {
          handleSelectResult(firstFresh);
        }
        return;
      }
      const target = orderedResults[activeIndex] ?? orderedResults[0];
      if (target) {
        handleSelectResult(target);
      }
    }
  };

  let flatCounter = -1;

  return createPortal(
    <div
      className="fixed inset-0 z-[1900] flex items-start justify-center bg-black/45 p-3 pt-12 sm:pt-20 backdrop-blur-[2px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          closeOverlays();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global Search"
        data-testid="global-search-overlay"
        onKeyDown={handleKeyDown}
        className="nx-shell-surface flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border"
        style={{
          borderColor: 'var(--nx-border-strong)',
          boxShadow: 'var(--nx-shadow-window-active)',
          color: 'var(--nx-text-primary)',
        }}
      >
        {/* Search Input Header */}
        <div
          className="flex items-center gap-2.5 border-b px-4 py-3"
          style={{ borderColor: 'var(--nx-border-subtle)' }}
        >
          {loading ? (
            <Loader2
              size={18}
              className="shrink-0 animate-spin"
              style={{ color: 'var(--nx-accent)' }}
              aria-hidden="true"
            />
          ) : (
            <Search size={18} className="shrink-0" style={{ color: 'var(--nx-accent)' }} aria-hidden="true" />
          )}
          <input
            ref={inputRef}
            type="text"
            data-testid="global-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ilova, fayl, eslatma, tadbir, vazifa yoki bildirishnoma qidirish..."
            aria-label="Global qidiruv maydoni"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            style={{ color: 'var(--nx-text-primary)' }}
          />
          {query && (
            <button
              type="button"
              data-testid="global-search-clear"
              aria-label="Qidiruvni tozalash"
              onClick={() => {
                setQuery('');
                setDebouncedQuery('');
                inputRef.current?.focus();
              }}
              className="rounded-lg p-1 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
              style={{ color: 'var(--nx-text-muted)' }}
            >
              <X size={15} />
            </button>
          )}
          <button
            type="button"
            aria-label="Yopish"
            onClick={closeOverlays}
            className="hidden sm:inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-medium cursor-pointer"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              color: 'var(--nx-text-muted)',
            }}
          >
            Esc
          </button>
        </div>

        {/* Category Filters & Trash Toggle */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2"
          style={{ borderColor: 'var(--nx-border-subtle)' }}
        >
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0">
            {FILTER_TABS.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`global-search-cat-${tab.id}`}
                  onClick={() => setCategory(tab.id)}
                  className="shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--nx-accent)' : 'var(--nx-bg-subtle)',
                    color: active ? 'var(--nx-accent-contrast)' : 'var(--nx-text-secondary)',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="global-search-trash-toggle"
            aria-pressed={includeTrash}
            onClick={() => setIncludeTrash((v) => !v)}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium cursor-pointer"
            style={{
              borderColor: includeTrash ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
              backgroundColor: includeTrash ? 'var(--nx-accent-soft)' : 'transparent',
              color: includeTrash ? 'var(--nx-accent)' : 'var(--nx-text-muted)',
            }}
          >
            <Trash2 size={11} />
            <span>Savatdagilar</span>
          </button>
        </div>

        {/* Results */}
        <div ref={listRef} className="min-h-[180px] flex-1 overflow-y-auto p-2.5 space-y-3">
          {loading && !snapshot ? (
            <div
              data-testid="global-search-loading"
              className="flex h-40 flex-col items-center justify-center gap-2 text-xs"
              style={{ color: 'var(--nx-text-muted)' }}
            >
              <Loader2 size={20} className="animate-spin" style={{ color: 'var(--nx-accent)' }} />
              <span>Indeks yuklanmoqda...</span>
            </div>
          ) : orderedResults.length === 0 ? (
            <div
              data-testid="global-search-empty"
              className="flex h-40 flex-col items-center justify-center gap-1.5 text-center px-4"
            >
              <Search size={22} style={{ color: 'var(--nx-text-muted)' }} />
              <p className="text-xs font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
                {debouncedQuery.trim()
                  ? `"${debouncedQuery.trim()}" bo‘yicha natija topilmadi`
                  : 'Ushbu kategoriyada natijalar yo‘q'}
              </p>
              <p className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
                Boshqa kalit so‘z kiriting yoki kategoriya filtrini o‘zgartiring.
              </p>
            </div>
          ) : (
            groupedSections.map(([groupCat, items]) => (
              <section key={groupCat} className="space-y-1">
                <div
                  className="px-2 text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--nx-text-muted)' }}
                >
                  {CATEGORY_GROUP_LABEL[groupCat]} ({items.length})
                </div>
                <div className="space-y-1">
                  {items.map((item) => {
                    flatCounter += 1;
                    const itemIdx = flatCounter;
                    const isSelected = itemIdx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`global-search-item-${item.id}`}
                        data-result-index={itemIdx}
                        data-selected={isSelected ? 'true' : 'false'}
                        onMouseEnter={() => setActiveIndex(itemIdx)}
                        onClick={() => handleSelectResult(item)}
                        className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left cursor-pointer transition-colors"
                        style={{
                          backgroundColor: isSelected ? 'var(--nx-accent-soft)' : 'transparent',
                          boxShadow: isSelected ? 'inset 0 0 0 1px var(--nx-accent)' : 'none',
                        }}
                      >
                        <ResultIcon item={item} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-xs font-semibold">
                              <HighlightedText text={item.title} query={debouncedQuery} />
                            </span>
                            <span
                              className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                              style={{
                                backgroundColor: 'var(--nx-bg-subtle)',
                                color: 'var(--nx-text-secondary)',
                              }}
                            >
                              {item.badge}
                            </span>
                          </div>
                          <div className="truncate text-[11px]" style={{ color: 'var(--nx-text-secondary)' }}>
                            <HighlightedText text={item.subtitle} query={debouncedQuery} />
                          </div>
                          {item.snippet && (
                            <div className="mt-0.5 truncate text-[10px]" style={{ color: 'var(--nx-text-muted)' }}>
                              <HighlightedText text={item.snippet} query={debouncedQuery} />
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        {/* Footer Hints */}
        <div
          className="flex items-center justify-between border-t px-4 py-2 text-[10px]"
          style={{
            borderColor: 'var(--nx-border-subtle)',
            color: 'var(--nx-text-muted)',
          }}
        >
          <span>↑↓ Tanlash · Enter Ochish · Esc Yopish</span>
          <span className="nx-tabular">{orderedResults.length} ta natija</span>
        </div>
      </div>
    </div>,
    document.body
  );
}
