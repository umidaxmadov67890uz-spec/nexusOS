import { useState, type FormEvent } from 'react';
import { format } from 'date-fns';
import { X } from 'lucide-react';
import type { TaskPriority, TaskRecord } from '@/core/types/system.types';

export const TASK_CATEGORIES = ['Ish', 'Shaxsiy', 'Tizim', 'O‘qish', 'Boshqa'];

interface TaskModalProps {
  initialTask?: TaskRecord | null;
  onCancel: () => void;
  onSave: (record: TaskRecord) => Promise<void> | void;
}

function parseDueEndOfDay(dateStr: string): number | null {
  if (!dateStr) return null;
  const [yStr, mStr, dStr] = dateStr.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
}

export function TaskModal({ initialTask, onCancel, onSave }: TaskModalProps) {
  const [title, setTitle] = useState(initialTask?.title ?? '');
  const [description, setDescription] = useState(initialTask?.description ?? '');
  const [priority, setPriority] = useState<TaskPriority>(initialTask?.priority ?? 'medium');
  const [category, setCategory] = useState<string>(initialTask?.category ?? TASK_CATEGORIES[0]!);
  const [dueDateStr, setDueDateStr] = useState<string>(
    initialTask?.dueAt ? format(new Date(initialTask.dueAt), 'yyyy-MM-dd') : ''
  );
  const [reminderMinutes, setReminderMinutes] = useState<string>(
    initialTask?.reminderMinutes !== null && initialTask?.reminderMinutes !== undefined
      ? String(initialTask.reminderMinutes)
      : ''
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) {
      setError('Vazifa nomi kiritilishi shart.');
      return;
    }

    setSaving(true);
    setError(null);
    const now = Date.now();
    const nextDueAt = parseDueEndOfDay(dueDateStr);
    const nextReminder = nextDueAt && reminderMinutes !== '' ? Number(reminderMinutes) : null;
    const reminderReset =
      !initialTask ||
      initialTask.dueAt !== nextDueAt ||
      initialTask.reminderMinutes !== nextReminder;

    const record: TaskRecord = {
      id: initialTask?.id ?? crypto.randomUUID(),
      title: clean,
      description: description.trim(),
      status: initialTask?.status ?? 'active',
      priority,
      category,
      dueAt: nextDueAt,
      reminderMinutes: nextReminder,
      notified: reminderReset ? false : Boolean(initialTask?.notified),
      createdAt: initialTask?.createdAt ?? now,
      updatedAt: now,
      completedAt: initialTask?.completedAt ?? null,
    };

    try {
      await onSave(record);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlashda xatolik yuz berdi.');
      setSaving(false);
    }
  };

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={initialTask ? 'Vazifani tahrirlash' : 'Yangi vazifa'}
        data-testid="task-modal"
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-md rounded-2xl border p-4 shadow-xl space-y-3"
        style={{
          backgroundColor: 'var(--nx-bg-elevated)',
          borderColor: 'var(--nx-border-subtle)',
          color: 'var(--nx-text-primary)',
        }}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">
            {initialTask ? 'Vazifani tahrirlash' : 'Yangi vazifa yaratish'}
          </h3>
          <button
            type="button"
            aria-label="Yopish"
            onClick={onCancel}
            className="rounded-lg p-1 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X size={15} />
          </button>
        </div>

        <div className="space-y-1">
          <label htmlFor="task-title" className="block text-xs font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
            Vazifa nomi
          </label>
          <input
            id="task-title"
            data-testid="task-title-input"
            type="text"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Masalan: Haftalik hisobotni tayyorlash"
            className="w-full rounded-lg border px-3 py-1.5 text-xs outline-none"
            style={{
              backgroundColor: 'var(--nx-bg-window)',
              borderColor: 'var(--nx-border-strong)',
              color: 'var(--nx-text-primary)',
            }}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="task-desc" className="block text-xs font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
            Tavsif
          </label>
          <textarea
            id="task-desc"
            data-testid="task-desc-input"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Izoh..."
            className="w-full rounded-lg border px-3 py-1.5 text-xs outline-none resize-none"
            style={{
              backgroundColor: 'var(--nx-bg-window)',
              borderColor: 'var(--nx-border-subtle)',
              color: 'var(--nx-text-primary)',
            }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label htmlFor="task-priority" className="block text-[11px] font-medium mb-1" style={{ color: 'var(--nx-text-secondary)' }}>
              Ustuvorlik
            </label>
            <select
              id="task-priority"
              data-testid="task-priority-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full rounded-lg border px-2 py-1.5 text-xs outline-none"
              style={{
                backgroundColor: 'var(--nx-bg-window)',
                borderColor: 'var(--nx-border-subtle)',
                color: 'var(--nx-text-primary)',
              }}
            >
              <option value="low">Past (Low)</option>
              <option value="medium">O‘rta (Medium)</option>
              <option value="high">Yuqori (High)</option>
            </select>
          </div>

          <div>
            <label htmlFor="task-category" className="block text-[11px] font-medium mb-1" style={{ color: 'var(--nx-text-secondary)' }}>
              Kategoriya
            </label>
            <select
              id="task-category"
              data-testid="task-category-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border px-2 py-1.5 text-xs outline-none"
              style={{
                backgroundColor: 'var(--nx-bg-window)',
                borderColor: 'var(--nx-border-subtle)',
                color: 'var(--nx-text-primary)',
              }}
            >
              {TASK_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="task-due" className="block text-[11px] font-medium mb-1" style={{ color: 'var(--nx-text-secondary)' }}>
              Muddat
            </label>
            <input
              id="task-due"
              data-testid="task-due-input"
              type="date"
              value={dueDateStr}
              onChange={(e) => setDueDateStr(e.target.value)}
              className="w-full rounded-lg border px-2 py-1.5 text-xs outline-none"
              style={{
                backgroundColor: 'var(--nx-bg-window)',
                borderColor: 'var(--nx-border-subtle)',
                color: 'var(--nx-text-primary)',
              }}
            />
          </div>
        </div>

        {dueDateStr && (
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="task-reminder" className="text-xs font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
              Muddat eslatmasi
            </label>
            <select
              id="task-reminder"
              data-testid="task-reminder-select"
              value={reminderMinutes}
              onChange={(e) => setReminderMinutes(e.target.value)}
              className="rounded-lg border px-2 py-1 text-xs outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--nx-bg-window)',
                borderColor: 'var(--nx-border-subtle)',
                color: 'var(--nx-text-primary)',
              }}
            >
              <option value="">Yo‘q</option>
              <option value="0">Muddat vaqtida</option>
              <option value="15">15 daqiqa oldin</option>
              <option value="60">1 soat oldin</option>
              <option value="1440">1 kun oldin</option>
            </select>
          </div>
        )}

        {error && (
          <p className="text-xs" style={{ color: 'var(--nx-danger)' }}>
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--nx-bg-subtle)', color: 'var(--nx-text-primary)' }}
          >
            Bekor qilish
          </button>
          <button
            type="submit"
            data-testid="task-save-btn"
            disabled={saving}
            className="rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--nx-accent)', color: 'var(--nx-accent-contrast)' }}
          >
            Saqlash
          </button>
        </div>
      </form>
    </div>
  );
}
