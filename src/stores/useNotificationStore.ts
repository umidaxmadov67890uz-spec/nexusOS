import { create } from 'zustand';
import type { AppId } from '@/core/types/app.types';
import type { NotificationLevel, NotificationRecord } from '@/core/types/system.types';
import { nexusDb } from '@/core/storage/db';
import { useSettingsStore } from './useSettingsStore';

interface PushNotificationInput {
  title: string;
  body: string;
  level?: NotificationLevel;
  sourceAppId?: AppId;
  persist?: boolean;
}

interface NotificationStoreState {
  toasts: NotificationRecord[];
  pushNotification: (input: PushNotificationInput) => NotificationRecord;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
}

export const useNotificationStore = create<NotificationStoreState>((set) => ({
  toasts: [],

  pushNotification: ({ title, body, level = 'info', sourceAppId, persist = true }) => {
    const record: NotificationRecord = {
      id: crypto.randomUUID(),
      title,
      body,
      level,
      sourceAppId,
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
}));
