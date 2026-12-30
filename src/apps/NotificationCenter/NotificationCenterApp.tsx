import { useEffect, useMemo, useState } from 'react';
import { liveQuery } from 'dexie';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Info,
  Trash2,
} from 'lucide-react';
import type { WindowState } from '@/core/types/window.types';
import type { NotificationLevel, NotificationRecord } from '@/core/types/system.types';
import { ensureDbOpen, nexusDb } from '@/core/storage/db';
import { formatDateTime } from '@/core/utils/formatters';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { useNotificationStore } from '@/stores/useNotificationStore';
import { useWindowStore } from '@/stores/useWindowStore';

interface NotificationCenterAppProps {
  win?: WindowState;
}

export function NotificationCenterApp({ win }: NotificationCenterAppProps) {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [levelFilter, setLevelFilter] = useState<'all' | NotificationLevel>('all');
  const [highlightedId, setHighlightedId] = useState<string | null>(
    win?.launchParams?.notificationId ?? null
  );

  const markAsRead = useNotificationStore((s) => s.markAsRead);
  const markAllAsRead = useNotificationStore((s) => s.markAllAsRead);
  const deleteNotification = useNotificationStore((s) => s.deleteNotification);
  const clearAllNotifications = useNotificationStore((s) => s.clearAllNotifications);
  const openConfirmDialog = useDesktopStore((s) => s.openConfirmDialog);
  const openWindow = useWindowStore((s) => s.openWindow);

  useEffect(() => {
    let cancelled = false;
    let sub: { unsubscribe: () => void } | null = null;

    void ensureDbOpen(nexusDb)
      .then(() => {
        if (cancelled) return;
        sub = liveQuery(() =>
          nexusDb.notifications.orderBy('createdAt').reverse().toArray()
        ).subscribe({
          next: (items) => setNotifications(items),
        });
      })
      .catch(() => {
        // Non-fatal
      });

    return () => {
      cancelled = true;
      sub?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (win?.launchParams?.notificationId) {
      setUnreadOnly(false);
      setLevelFilter('all');
      setHighlightedId(win.launchParams.notificationId);
    }
  }, [win?.launchParams?.notificationId]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const visible = useMemo(() => {
    return notifications.filter((n) => {
      if (unreadOnly && n.isRead) return false;
      if (levelFilter !== 'all' && n.level !== levelFilter) return false;
      return true;
    });
  }, [notifications, unreadOnly, levelFilter]);

  const handleClearAll = (): void => {
    if (notifications.length === 0) return;
    openConfirmDialog({
      title: 'Barcha bildirishnomalarni tozalash',
      message: 'Barcha saqlangan bildirishnomalar o‘chiriladi. Davom etasizmi?',
      confirmLabel: 'Tozalash',
      destructive: true,
      onConfirm: () => clearAllNotifications(),
    });
  };

  return (
    <div
      data-testid="notification-center-app"
      className="flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
    >
      {/* Header Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5"
        style={{
          borderColor: 'var(--nx-border-subtle)',
          backgroundColor: 'var(--nx-bg-window-header)',
        }}
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold">Bildirishnomalar</span>
          <span
            data-testid="notif-unread-badge"
            className="nx-tabular rounded-full px-2 py-0.5 text-[10px] font-semibold"
            style={{
              backgroundColor: unreadCount > 0 ? 'var(--nx-accent-soft)' : 'var(--nx-bg-subtle)',
              color: unreadCount > 0 ? 'var(--nx-accent)' : 'var(--nx-text-muted)',
            }}
          >
            {unreadCount} ta o‘qilmagan
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="notif-mark-all-read"
            disabled={unreadCount === 0}
            onClick={() => void markAllAsRead()}
            className="inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium cursor-pointer disabled:opacity-40"
            style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
          >
            <CheckCheck size={13} />
            <span>Barchasini o‘qilgan qilish</span>
          </button>

          <button
            type="button"
            data-testid="notif-clear-all"
            disabled={notifications.length === 0}
            onClick={handleClearAll}
            className="inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium cursor-pointer disabled:opacity-40"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              backgroundColor: 'var(--nx-bg-elevated)',
              color: 'var(--nx-danger)',
            }}
          >
            <Trash2 size={13} />
            <span>Tozalash</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2"
        style={{ borderColor: 'var(--nx-border-subtle)' }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'info', 'success', 'warning', 'error'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              data-testid={`notif-filter-${lvl}`}
              onClick={() => setLevelFilter(lvl)}
              className="rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer"
              style={{
                backgroundColor: levelFilter === lvl ? 'var(--nx-accent)' : 'var(--nx-bg-subtle)',
                color: levelFilter === lvl ? 'var(--nx-accent-contrast)' : 'var(--nx-text-secondary)',
              }}
            >
              {lvl === 'all'
                ? 'Barchasi'
                : lvl === 'info'
                  ? 'Ma’lumot'
                  : lvl === 'success'
                    ? 'Muvaffaqiyat'
                    : lvl === 'warning'
                      ? 'Ogohlantirish'
                      : 'Xato'}
            </button>
          ))}
        </div>

        <button
          type="button"
          data-testid="notif-unread-toggle"
          onClick={() => setUnreadOnly((v) => !v)}
          className="rounded-lg border px-2 py-1 text-[11px] font-medium cursor-pointer"
          style={{
            borderColor: unreadOnly ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
            backgroundColor: unreadOnly ? 'var(--nx-accent-soft)' : 'var(--nx-bg-subtle)',
            color: unreadOnly ? 'var(--nx-accent)' : 'var(--nx-text-secondary)',
          }}
        >
          Faqat o‘qilmaganlar
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {visible.length === 0 ? (
          <div
            data-testid="notif-empty-state"
            className="flex h-full min-h-[180px] flex-col items-center justify-center gap-2 text-center"
          >
            <Bell size={24} style={{ color: 'var(--nx-text-muted)' }} />
            <p className="text-xs" style={{ color: 'var(--nx-text-muted)' }}>
              Bildirishnomalar mavjud emas
            </p>
          </div>
        ) : (
          visible.map((item) => {
            const Icon =
              item.level === 'error'
                ? AlertCircle
                : item.level === 'warning'
                  ? AlertTriangle
                  : item.level === 'success'
                    ? CheckCircle2
                    : Info;

            const iconColor =
              item.level === 'error'
                ? 'var(--nx-danger)'
                : item.level === 'warning'
                  ? 'var(--nx-warning)'
                  : item.level === 'success'
                    ? 'var(--nx-success)'
                    : 'var(--nx-accent)';

            const isHighlighted = highlightedId === item.id;
            return (
              <div
                key={item.id}
                data-testid={`notif-item-${item.id}`}
                data-read={item.isRead ? 'true' : 'false'}
                data-highlighted={isHighlighted ? 'true' : 'false'}
                className="flex items-start gap-3 rounded-xl border p-3 transition-colors"
                style={{
                  borderColor: !item.isRead || isHighlighted ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
                  backgroundColor: !item.isRead || isHighlighted ? 'var(--nx-accent-soft)' : 'var(--nx-bg-subtle)',
                }}
              >
                <Icon size={16} className="mt-0.5 shrink-0" style={{ color: iconColor }} />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold">{item.title}</span>
                    <span className="nx-tabular shrink-0 text-[10px]" style={{ color: 'var(--nx-text-muted)' }}>
                      {formatDateTime(item.createdAt)}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--nx-text-secondary)' }}>
                    {item.body}
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    {!item.isRead && (
                      <button
                        type="button"
                        onClick={() => void markAsRead(item.id)}
                        className="text-[10px] font-medium cursor-pointer hover:underline"
                        style={{ color: 'var(--nx-accent)' }}
                      >
                        O‘qilgan deb belgilash
                      </button>
                    )}
                    {item.actionLaunch && (
                      <button
                        type="button"
                        onClick={() =>
                          openWindow(item.actionLaunch!.appId, item.actionLaunch!.params)
                        }
                        className="text-[10px] font-medium cursor-pointer hover:underline"
                        style={{ color: 'var(--nx-accent)' }}
                      >
                        Ochish
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="Bildirishnomani o‘chirish"
                  data-testid={`notif-delete-${item.id}`}
                  onClick={() => void deleteNotification(item.id)}
                  className="rounded-lg p-1 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                  style={{ color: 'var(--nx-text-muted)' }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
