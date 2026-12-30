import { useEffect } from 'react';
import { format } from 'date-fns';
import { ensureDbOpen, nexusDb, type NexusDatabase } from '@/core/storage/db';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useNotificationStore } from '@/stores/useNotificationStore';

let reminderCheckInFlight = false;

/**
 * Checks Calendar events and Tasks for due reminders and dispatches
 * deduplicated notifications. Marks `notified = true` atomically in IndexedDB
 * before pushing the notification so duplicates never occur.
 */
export async function checkDueReminders(
  db: NexusDatabase = nexusDb,
  nowMs: number = Date.now()
): Promise<number> {
  if (!useSettingsStore.getState().remindersEnabled) {
    return 0;
  }
  if (reminderCheckInFlight) {
    return 0;
  }

  reminderCheckInFlight = true;
  let triggered = 0;

  try {
    await ensureDbOpen(db);
    const pushNotification = useNotificationStore.getState().pushNotification;

    // 1. Calendar event reminders
    const events = await db.calendarEvents.toArray();
    for (const ev of events) {
      if (ev.notified || ev.reminderMinutes === null || ev.reminderMinutes === undefined) {
        continue;
      }
      const triggerAt = ev.startAt - ev.reminderMinutes * 60_000;
      const staleCutoff = ev.endAt + 24 * 60 * 60_000;
      if (nowMs >= triggerAt && nowMs <= staleCutoff) {
        const claimed = await db.transaction('rw', db.calendarEvents, async () => {
          const fresh = await db.calendarEvents.get(ev.id);
          if (!fresh || fresh.notified) return false;
          await db.calendarEvents.update(ev.id, { notified: true });
          return true;
        });

        if (claimed) {
          triggered += 1;
          pushNotification({
            title: `Tadbir eslatmasi: ${ev.title}`,
            body: ev.allDay
              ? `${format(new Date(ev.startAt), 'dd MMM yyyy')} · Kun bo‘yi`
              : `${format(new Date(ev.startAt), 'dd MMM, HH:mm')} da boshlanadi`,
            level: 'info',
            category: 'calendar',
            sourceAppId: 'calendar',
            actionLaunch: {
              appId: 'calendar',
              params: { eventId: ev.id, dateMs: ev.startAt },
            },
            persist: true,
          });
        }
      }
    }

    // 2. Task deadline reminders
    const tasks = await db.tasks.toArray();
    for (const task of tasks) {
      if (
        task.status !== 'active' ||
        task.notified ||
        task.dueAt === null ||
        task.reminderMinutes === null ||
        task.reminderMinutes === undefined
      ) {
        continue;
      }
      const triggerAt = task.dueAt - task.reminderMinutes * 60_000;
      if (nowMs >= triggerAt) {
        const claimed = await db.transaction('rw', db.tasks, async () => {
          const fresh = await db.tasks.get(task.id);
          if (!fresh || fresh.notified || fresh.status !== 'active') return false;
          await db.tasks.update(task.id, { notified: true });
          return true;
        });

        if (claimed) {
          triggered += 1;
          pushNotification({
            title: `Vazifa eslatmasi: ${task.title}`,
            body: `Muddat: ${format(new Date(task.dueAt), 'dd MMM yyyy, HH:mm')} · ${task.category}`,
            level: nowMs > task.dueAt ? 'warning' : 'info',
            category: 'tasks',
            sourceAppId: 'task-manager',
            actionLaunch: {
              appId: 'task-manager',
              params: { taskId: task.id },
            },
            persist: true,
          });
        }
      }
    }

    return triggered;
  } catch {
    return triggered;
  } finally {
    reminderCheckInFlight = false;
  }
}

export function useReminderMonitor(): void {
  const remindersEnabled = useSettingsStore((s) => s.remindersEnabled ?? true);

  useEffect(() => {
    if (!remindersEnabled) return;

    const initialTimer = window.setTimeout(() => {
      void checkDueReminders();
    }, 1200);

    const interval = window.setInterval(() => {
      void checkDueReminders();
    }, 30_000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [remindersEnabled]);
}
