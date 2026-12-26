import { X, AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { useNotificationStore } from '@/stores/useNotificationStore';

export function ToastStack() {
  const toasts = useNotificationStore((s) => s.toasts);
  const dismissToast = useNotificationStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Bildirishnomalar"
      className="pointer-events-none fixed top-10 right-3 z-[1800] flex w-80 max-w-[calc(100vw-24px)] flex-col gap-2"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.level === 'error'
            ? AlertCircle
            : toast.level === 'warning'
              ? AlertTriangle
              : toast.level === 'success'
                ? CheckCircle2
                : Info;

        const accent =
          toast.level === 'error'
            ? 'var(--nx-danger)'
            : toast.level === 'warning'
              ? 'var(--nx-warning)'
              : toast.level === 'success'
                ? 'var(--nx-success)'
                : 'var(--nx-accent)';

        return (
          <div
            key={toast.id}
            role="status"
            className="nx-shell-surface pointer-events-auto flex items-start gap-2.5 rounded-xl border p-3"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              boxShadow: 'var(--nx-shadow-popover)',
            }}
          >
            <Icon size={16} className="mt-0.5 shrink-0" style={{ color: accent }} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold" style={{ color: 'var(--nx-text-primary)' }}>
                {toast.title}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug" style={{ color: 'var(--nx-text-secondary)' }}>
                {toast.body}
              </p>
            </div>
            <button
              type="button"
              aria-label="Bildirishnomani yopish"
              onClick={() => dismissToast(toast.id)}
              className="rounded p-0.5 cursor-pointer"
              style={{ color: 'var(--nx-text-muted)' }}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
