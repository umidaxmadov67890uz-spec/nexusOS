import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Accessibility,
  AlertCircle,
  Bell,
  Calculator,
  Calendar,
  CheckSquare,
  Command,
  FileText,
  FolderOpen,
  HardDrive,
  Info,
  Keyboard,
  Layers,
  LayoutGrid,
  Maximize2,
  Minus,
  Monitor,
  Moon,
  PanelLeft,
  PanelRight,
  PlayCircle,
  Search,
  Settings,
  Sun,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { commandRegistry, type CommandCategory, type NexusCommand } from '@/core/registry/commandRegistry';
import { getShortcutHintById } from '@/core/kernel/shortcutCatalog';
import { useOverlayStore } from '@/stores/useOverlayStore';
import { useWindowStore } from '@/stores/useWindowStore';

const CATEGORY_ORDER: CommandCategory[] = [
  'productivity',
  'navigation',
  'window',
  'system',
  'app',
  'file',
];

const CATEGORY_LABELS: Record<CommandCategory, string> = {
  app: 'Applications',
  window: 'Window Management',
  system: 'System',
  productivity: 'Productivity',
  navigation: 'Navigation',
  file: 'Files',
};

function renderCommandIcon(iconName?: string) {
  const props = { size: 15, 'aria-hidden': true as const };
  switch (iconName) {
    case 'Search':
      return <Search {...props} />;
    case 'Terminal':
      return <Terminal {...props} />;
    case 'LayoutGrid':
      return <LayoutGrid {...props} />;
    case 'Bell':
      return <Bell {...props} />;
    case 'Info':
      return <Info {...props} />;
    case 'FileText':
      return <FileText {...props} />;
    case 'CheckSquare':
      return <CheckSquare {...props} />;
    case 'Calendar':
      return <Calendar {...props} />;
    case 'Calculator':
      return <Calculator {...props} />;
    case 'FolderOpen':
      return <FolderOpen {...props} />;
    case 'PlayCircle':
      return <PlayCircle {...props} />;
    case 'Trash2':
      return <Trash2 {...props} />;
    case 'Minus':
      return <Minus {...props} />;
    case 'Maximize2':
      return <Maximize2 {...props} />;
    case 'X':
      return <X {...props} />;
    case 'Layers':
      return <Layers {...props} />;
    case 'PanelLeft':
      return <PanelLeft {...props} />;
    case 'PanelRight':
      return <PanelRight {...props} />;
    case 'Moon':
      return <Moon {...props} />;
    case 'Sun':
      return <Sun {...props} />;
    case 'Monitor':
      return <Monitor {...props} />;
    case 'Settings':
      return <Settings {...props} />;
    case 'Keyboard':
      return <Keyboard {...props} />;
    case 'HardDrive':
      return <HardDrive {...props} />;
    case 'Accessibility':
      return <Accessibility {...props} />;
    default:
      return <Command {...props} />;
  }
}

export function CommandPaletteOverlay() {
  const activeOverlay = useOverlayStore((s) => s.activeOverlay);
  const closeOverlays = useOverlayStore((s) => s.closeOverlays);
  const windows = useWindowStore((s) => s.windows);
  const zOrder = useWindowStore((s) => s.zOrder);
  const focusWindow = useWindowStore((s) => s.focusWindow);

  const isOpen = activeOverlay === 'command-palette';

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | CommandCategory>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setSelectedCategory('all');
    setActiveIndex(0);
    setErrorMsg(null);
    const raf = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(raf);
  }, [isOpen]);

  // Combine registered commands + live open-window focus commands (safe, predefined)
  const allCommands = useMemo(() => {
    if (!isOpen) return [];
    const base = commandRegistry.list();
    const openWindowCommands: NexusCommand[] = [...zOrder]
      .reverse()
      .map((id) => windows[id])
      .filter((w): w is NonNullable<typeof w> => Boolean(w))
      .map((w) => ({
        id: `window.focus.${w.id}`,
        title: `Oynaga o‘tish: ${w.title}`,
        description: w.isMinimized ? 'Minimallashtirilgan oynani tiklash va fokuslash' : 'Ochiq oynani oldinga chiqarish',
        category: 'window',
        iconName: 'Layers',
        keywords: ['switch', 'focus', w.title, w.appId],
        execute: () => focusWindow(w.id),
      }));

    return [...base, ...openWindowCommands];
  }, [isOpen, windows, zOrder, focusWindow]);

  const filteredCommands = useMemo(() => {
    const q = query.trim().toLowerCase();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];

    return allCommands.filter((cmd) => {
      if (selectedCategory !== 'all' && cmd.category !== selectedCategory) return false;
      if (terms.length === 0) return true;

      const corpus = [
        cmd.title,
        cmd.description ?? '',
        cmd.category,
        CATEGORY_LABELS[cmd.category],
        cmd.id,
        ...(cmd.keywords ?? []),
      ]
        .join(' ')
        .toLowerCase();

      return terms.every((t) => corpus.includes(t));
    });
  }, [allCommands, query, selectedCategory]);

  const groupedSections = useMemo(() => {
    const map = new Map<CommandCategory, NexusCommand[]>();
    for (const cat of CATEGORY_ORDER) {
      const items = filteredCommands.filter((c) => c.category === cat);
      if (items.length > 0) {
        map.set(cat, items);
      }
    }
    return Array.from(map.entries());
  }, [filteredCommands]);

  const orderedCommands = useMemo(
    () => groupedSections.flatMap(([, items]) => items),
    [groupedSections]
  );

  useEffect(() => {
    setActiveIndex(0);
    setErrorMsg(null);
  }, [query, selectedCategory]);

  useEffect(() => {
    if (!isOpen) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-cmd-index="${activeIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, isOpen]);

  if (!isOpen) return null;

  const runCommand = async (cmd: NexusCommand): Promise<void> => {
    setErrorMsg(null);

    if (cmd.id.startsWith('window.focus.')) {
      try {
        await cmd.execute();
        closeOverlays();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Oynaga o‘tib bo‘lmadi.');
      }
      return;
    }

    const res = await commandRegistry.executeWithResult(cmd.id);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Buyruqni bajarib bo‘lmadi.');
      return;
    }
    closeOverlays();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeOverlays();
      return;
    }

    if (e.key === 'ArrowDown' && orderedCommands.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % orderedCommands.length);
    } else if (e.key === 'ArrowUp' && orderedCommands.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + orderedCommands.length) % orderedCommands.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = orderedCommands[activeIndex] ?? orderedCommands[0];
      if (!target) {
        setErrorMsg(
          query.trim()
            ? `"${query.trim()}" buyrug‘i topilmadi yoki tizimda ro‘yxatdan o‘tmagan.`
            : 'Bajarish uchun buyruq tanlang.'
        );
        return;
      }
      void runCommand(target);
    }
  };

  let flatCounter = -1;

  return createPortal(
    <div
      className="fixed inset-0 z-[1910] flex items-start justify-center bg-black/45 p-3 pt-12 sm:pt-20 backdrop-blur-[2px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          closeOverlays();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
        data-testid="command-palette-overlay"
        onKeyDown={handleKeyDown}
        className="nx-shell-surface flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border"
        style={{
          borderColor: 'var(--nx-border-strong)',
          boxShadow: 'var(--nx-shadow-window-active)',
          color: 'var(--nx-text-primary)',
        }}
      >
        {/* Header Input */}
        <div
          className="flex items-center gap-2.5 border-b px-4 py-3"
          style={{ borderColor: 'var(--nx-border-subtle)' }}
        >
          <Terminal size={18} className="shrink-0" style={{ color: 'var(--nx-accent)' }} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            data-testid="command-palette-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buyruq qidirish (masalan: theme, new note, settings, minimize)..."
            aria-label="Buyruq qidirish maydoni"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            style={{ color: 'var(--nx-text-primary)' }}
          />
          {query && (
            <button
              type="button"
              aria-label="Matnni tozalash"
              onClick={() => {
                setQuery('');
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

        {/* Category Filter Tabs */}
        <div
          className="flex items-center gap-1 overflow-x-auto border-b px-3 py-2"
          style={{ borderColor: 'var(--nx-border-subtle)' }}
        >
          <button
            type="button"
            data-testid="command-palette-cat-all"
            onClick={() => setSelectedCategory('all')}
            className="shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer"
            style={{
              backgroundColor: selectedCategory === 'all' ? 'var(--nx-accent)' : 'var(--nx-bg-subtle)',
              color: selectedCategory === 'all' ? 'var(--nx-accent-contrast)' : 'var(--nx-text-secondary)',
            }}
          >
            Barchasi
          </button>
          {(['productivity', 'navigation', 'window', 'system', 'app'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              data-testid={`command-palette-cat-${cat}`}
              onClick={() => setSelectedCategory(cat)}
              className="shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer"
              style={{
                backgroundColor: selectedCategory === cat ? 'var(--nx-accent)' : 'var(--nx-bg-subtle)',
                color: selectedCategory === cat ? 'var(--nx-accent-contrast)' : 'var(--nx-text-secondary)',
              }}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        {/* Error Banner for Unavailable / Unknown Commands */}
        {errorMsg && (
          <div
            role="alert"
            data-testid="command-palette-error"
            className="mx-3 mt-2.5 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs"
            style={{
              borderColor: 'var(--nx-danger)',
              backgroundColor: 'rgba(220, 38, 38, 0.12)',
              color: 'var(--nx-danger)',
            }}
          >
            <AlertCircle size={14} className="shrink-0" />
            <span className="flex-1">{errorMsg}</span>
            <button
              type="button"
              aria-label="Xatoni yopish"
              onClick={() => setErrorMsg(null)}
              className="cursor-pointer"
            >
              <X size={13} />
            </button>
          </div>
        )}

        {/* Command List */}
        <div ref={listRef} className="min-h-[180px] flex-1 overflow-y-auto p-2.5 space-y-3">
          {orderedCommands.length === 0 ? (
            <div
              data-testid="command-palette-empty"
              className="flex h-40 flex-col items-center justify-center gap-1.5 text-center px-4"
            >
              <Terminal size={22} style={{ color: 'var(--nx-text-muted)' }} />
              <p className="text-xs font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
                Mos buyruq topilmadi
              </p>
              <p className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
                Faqat ro‘yxatdan o‘tgan xavfsiz Nexus OS buyruqlarini qidirishingiz mumkin.
              </p>
            </div>
          ) : (
            groupedSections.map(([cat, items]) => (
              <section key={cat} className="space-y-1">
                <div
                  className="px-2 text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--nx-text-muted)' }}
                >
                  {CATEGORY_LABELS[cat]}
                </div>
                <div className="space-y-1">
                  {items.map((cmd) => {
                    flatCounter += 1;
                    const idx = flatCounter;
                    const isSelected = idx === activeIndex;
                    const unavailable = cmd.isAvailable ? !cmd.isAvailable() : false;
                    const shortcutLabel = getShortcutHintById(cmd.shortcutId) ?? cmd.shortcutHint;

                    return (
                      <button
                        key={cmd.id}
                        type="button"
                        data-testid={`command-palette-item-${cmd.id}`}
                        data-cmd-index={idx}
                        data-selected={isSelected ? 'true' : 'false'}
                        data-unavailable={unavailable ? 'true' : 'false'}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => void runCommand(cmd)}
                        className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left cursor-pointer transition-colors"
                        style={{
                          opacity: unavailable ? 0.6 : 1,
                          backgroundColor: isSelected ? 'var(--nx-accent-soft)' : 'transparent',
                          boxShadow: isSelected ? 'inset 0 0 0 1px var(--nx-accent)' : 'none',
                        }}
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                          style={{
                            backgroundColor: 'var(--nx-bg-subtle)',
                            color: 'var(--nx-accent)',
                          }}
                        >
                          {renderCommandIcon(cmd.iconName)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold">{cmd.title}</div>
                          {cmd.description && (
                            <div className="truncate text-[11px]" style={{ color: 'var(--nx-text-secondary)' }}>
                              {cmd.description}
                            </div>
                          )}
                        </div>
                        {shortcutLabel && (
                          <kbd
                            className="shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[10px]"
                            style={{
                              borderColor: 'var(--nx-border-subtle)',
                              backgroundColor: 'var(--nx-bg-subtle)',
                              color: 'var(--nx-text-secondary)',
                            }}
                          >
                            {shortcutLabel}
                          </kbd>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between border-t px-4 py-2 text-[10px]"
          style={{
            borderColor: 'var(--nx-border-subtle)',
            color: 'var(--nx-text-muted)',
          }}
        >
          <span>↑↓ Tanlash · Enter Bajarish · Esc Yopish</span>
          <span className="nx-tabular">{orderedCommands.length} ta buyruq</span>
        </div>
      </div>
    </div>,
    document.body
  );
}
