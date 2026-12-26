import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle } from 'lucide-react';
import { useDesktopStore } from '@/stores/useDesktopStore';

export function ConfirmDialog() {
  const dialog = useDesktopStore((s) => s.confirmDialog);
  const closeConfirmDialog = useDesktopStore((s) => s.closeConfirmDialog);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!dialog) return;
    cancelBtnRef.current?.focus();
  }, [dialog]);

  if (!dialog) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeConfirmDialog();
      return;
    }

    if (e.key === 'Tab') {
      const focusables = [cancelBtnRef.current, confirmBtnRef.current].filter(
        (el): el is HTMLButtonElement => Boolean(el)
      );
      if (focusables.length === 0) return;

      const currentIdx = focusables.indexOf(document.activeElement as HTMLButtonElement);
      e.preventDefault();
      const nextIdx = e.shiftKey
        ? (currentIdx - 1 + focusables.length) % focusables.length
        : (currentIdx + 1) % focusables.length;
      focusables[nextIdx]?.focus();
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          closeConfirmDialog();
        }
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="nx-confirm-title"
        aria-describedby="nx-confirm-message"
        data-testid="confirm-dialog"
        onKeyDown={handleKeyDown}
        className="w-full max-w-sm rounded-2xl border p-5"
        style={{
          backgroundColor: 'var(--nx-bg-elevated)',
          borderColor: 'var(--nx-border-subtle)',
          boxShadow: 'var(--nx-shadow-window-active)',
        }}
      >
        <div className="flex items-start gap-3">
          {dialog.destructive && (
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: 'rgba(220, 38, 38, 0.14)', color: 'var(--nx-danger)' }}
            >
              <AlertTriangle size={18} aria-hidden="true" />
            </span>
          )}
          <div className="space-y-1">
            <h2 id="nx-confirm-title" className="text-sm font-semibold" style={{ color: 'var(--nx-text-primary)' }}>
              {dialog.title}
            </h2>
            <p id="nx-confirm-message" className="text-xs leading-relaxed" style={{ color: 'var(--nx-text-secondary)' }}>
              {dialog.message}
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={closeConfirmDialog}
            className="rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--nx-bg-subtle)',
              color: 'var(--nx-text-primary)',
            }}
          >
            {dialog.cancelLabel ?? 'Bekor qilish'}
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            onClick={() => {
              const handler = dialog.onConfirm;
              closeConfirmDialog();
              void handler();
            }}
            className="rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors"
            style={{
              backgroundColor: dialog.destructive ? 'var(--nx-danger)' : 'var(--nx-accent)',
              color: '#ffffff',
            }}
          >
            {dialog.confirmLabel ?? 'Tasdiqlash'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
