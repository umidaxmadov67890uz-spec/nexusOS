import { create } from 'zustand';
import type { AppId, AppLaunchParams } from '@/core/types/app.types';
import type {
  NotificationCategory,
  NotificationLevel,
  NotificationRecord,
} from '@/core/types/system.types';
import { nexusDb } from '@/core/storage/db';
import { useSettingsStore } from './useSettingsStore';

interface PushNotificationInput {
  title: string;
  body: string;
  level?: NotificationLevel;
  category?: NotificationCategory;
  sourceAppId?: AppId;
  actionLaunch?: {
    appId: AppId;
    params?: AppLaunchParams;
  };
  persist?: boolean;
}

interface NotificationStoreState {
  toasts: NotificationRecord[];
  pushNotification: (input: PushNotificationInput) => NotificationRecord;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  clearAllNotifications: () => Promise<void>;
}

export const useNotificationStore = create<NotificationStoreState>((set) => ({
  toasts: [],

  pushNotification: ({
    title,
    body,
    level = 'info',
    category = 'system',
    sourceAppId,
    actionLaunch,
    persist = true,
  }) => {
    const record: NotificationRecord = {
      id: crypto.randomUUID(),
      title,
      body,
      level,
      category,
      sourceAppId,
      actionLaunch,
      isRead: false,
      createdAt: Date.now(),
    };

    const dnd = useSettingsStore.getState().dndMode;
    if (!dnd || level === 'error') {
      set((state) => ({
        toasts: [...state.toasts.slice(-3), record],
      }));

      setTimeout(() => {
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== record.id),
        }));
      }, 4500);
    }

    if (persist) {
      void nexusDb.notifications.add(record).catch(() => {
        // Non-fatal if DB unavailable during bootstrap
      });
    }

    return record;
  },

  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),

  clearToasts: () => set({ toasts: [] }),

  markAsRead: async (id) => {
    try {
      await nexusDb.notifications.update(id, { isRead: true });
    } catch {
      // Non-fatal
    }
  },

  markAllAsRead: async () => {
    try {
      const all = await nexusDb.notifications.toArray();
      const unread = all.filter((n) => !n.isRead).map((n) => ({ ...n, isRead: true }));
      if (unread.length > 0) {
        await nexusDb.notifications.bulkPut(unread);
      }
    } catch {
      // Non-fatal
    }
  },

  deleteNotification: async (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
    try {
      await nexusDb.notifications.delete(id);
    } catch {
      // Non-fatal
    }
  },

  clearAllNotifications: async () => {
    set({ toasts: [] });
    try {
      await nexusDb.notifications.clear();
    } catch {
      // Non-fatal
    }
  },
}));
