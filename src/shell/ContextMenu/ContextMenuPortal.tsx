import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDesktopStore } from '@/stores/useDesktopStore';

export function ContextMenuPortal() {
  const contextMenu = useDesktopStore((s) => s.contextMenu);
  const closeContextMenu = useDesktopStore((s) => s.closeContextMenu);

  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const [focusedIndex, setFocusedIndex] = useState<number>(0);

  useLayoutEffect(() => {
    if (!contextMenu || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const pad = 8;
    const left = Math.min(Math.max(pad, contextMenu.x), window.innerWidth - rect.width - pad);
    const top = Math.min(Math.max(pad, contextMenu.y), window.innerHeight - rect.height - pad);
    setCoords({ left, top });
    setFocusedIndex(0);
  }, [contextMenu]);

  useEffect(() => {
    if (!contextMenu) return;

    const handlePointerDown = (e: PointerEvent): void => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        closeContextMenu();
      }
    };
    const handleBlur = (): void => closeContextMenu();

    window.addEventListener('pointerdown', handlePointerDown, { capture: true });
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      window.removeEventListener('blur', handleBlur);
    };
  }, [contextMenu, closeContextMenu]);

  useEffect(() => {
    if (!contextMenu || !menuRef.current) return;
    const buttons = menuRef.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
    buttons[focusedIndex]?.focus();
  }, [contextMenu, focusedIndex]);

  if (!contextMenu) return null;

  const enabledItems = contextMenu.items.filter((item) => !item.disabled);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeContextMenu();
      return;
    }
    if (enabledItems.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusedIndex((prev) => (prev + 1) % enabledItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusedIndex((prev) => (prev - 1 + enabledItems.length) % enabledItems.length);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setFocusedIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setFocusedIndex(enabledItems.length - 1);
    }
  };

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={contextMenu.ariaLabel}
      data-testid="context-menu"
      onKeyDown={handleKeyDown}
      className="nx-shell-surface fixed z-[2000] min-w-[208px] max-w-[280px] rounded-xl border p-1.5"
      style={{
        left: coords.left,
        top: coords.top,
        borderColor: 'var(--nx-border-subtle)',
        boxShadow: 'var(--nx-shadow-popover)',
      }}
    >
      {contextMenu.items.map((item) => (
        <div key={item.id}>
          {item.dividerBefore && (
            <div className="my-1 h-px" style={{ backgroundColor: 'var(--nx-border-subtle)' }} />
          )}
          <button
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              closeContextMenu();
              void item.onSelect();
            }}
            className="flex w-full items-center justify-between gap-4 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--nx-accent)] hover:text-white"
            style={{
              color: item.destructive ? 'var(--nx-danger)' : 'var(--nx-text-primary)',
            }}
          >
            <span className="truncate">{item.label}</span>
            {item.shortcutHint && (
              <span className="shrink-0 text-[10px] opacity-70">{item.shortcutHint}</span>
            )}
          </button>
        </div>
      ))}
    </div>,
    document.body
  );
}
