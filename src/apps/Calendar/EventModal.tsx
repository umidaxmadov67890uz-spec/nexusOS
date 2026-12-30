import { useState, type FormEvent } from 'react';
import { format } from 'date-fns';
import { Trash2, X } from 'lucide-react';
import type { CalendarEventRecord } from '@/core/types/system.types';

export const CALENDAR_COLORS = [
  { id: '#2563eb', label: 'Ko‘k' },
  { id: '#059669', label: 'Yashil' },
  { id: '#d97706', label: 'Sariq' },
  { id: '#dc2626', label: 'Qizil' },
  { id: '#7c3aed', label: 'Binafsha' },
];

interface EventModalProps {
  initialEvent?: CalendarEventRecord | null;
  defaultDate: Date;
  onCancel: () => void;
  onSave: (record: CalendarEventRecord) => Promise<void> | void;
  onDelete?: (id: string) => void;
}

function parseLocalDateAndTime(dateStr: string, timeStr: string): number {
  const [yStr, mStr, dStr] = dateStr.split('-');
  const [hStr, minStr] = timeStr.split(':');
  const y = Number(yStr) || new Date().getFullYear();
  const m = Number(mStr) || 1;
  const d = Number(dStr) || 1;
  const h = Number(hStr) || 0;
  const min = Number(minStr) || 0;
  return new Date(y, m - 1, d, h, min, 0, 0).getTime();
}

export function EventModal({
  initialEvent,
  defaultDate,
  onCancel,
  onSave,
  onDelete,
}: EventModalProps) {
  const initStart = initialEvent ? new Date(initialEvent.startAt) : defaultDate;
  const initEnd = initialEvent
    ? new Date(initialEvent.endAt)
    : new Date(defaultDate.getFullYear(), defaultDate.getMonth(), defaultDate.getDate(), 10, 0);

  const [title, setTitle] = useState(initialEvent?.title ?? '');
  const [description, setDescription] = useState(initialEvent?.description ?? '');
  const [dateStr, setDateStr] = useState(format(initStart, 'yyyy-MM-dd'));
  const [startTime, setStartTime] = useState(
    initialEvent ? format(initStart, 'HH:mm') : '09:00'
  );
  const [endTime, setEndTime] = useState(
    initialEvent ? format(initEnd, 'HH:mm') : '10:00'
  );
  const [allDay, setAllDay] = useState(initialEvent?.allDay ?? false);
  const [color, setColor] = useState(initialEvent?.color ?? CALENDAR_COLORS[0]!.id);
  const [reminderMinutes, setReminderMinutes] = useState<string>(
    initialEvent?.reminderMinutes !== null && initialEvent?.reminderMinutes !== undefined
      ? String(initialEvent.reminderMinutes)
      : ''
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Tadbir nomi kiritilishi shart.');
      return;
    }

    const startAt = allDay
      ? parseLocalDateAndTime(dateStr, '00:00')
      : parseLocalDateAndTime(dateStr, startTime);
    const endAtRaw = allDay
      ? parseLocalDateAndTime(dateStr, '23:59')
      : parseLocalDateAndTime(dateStr, endTime);

    if (endAtRaw < startAt) {
      setError('Tugash vaqti boshlanish vaqtidan oldin bo‘lmasligi kerak.');
      return;
    }

    setSaving(true);
    setError(null);
    const parsedReminder = reminderMinutes === '' ? null : Number(reminderMinutes);
    const timeOrReminderChanged =
      !initialEvent ||
      initialEvent.startAt !== startAt ||
      initialEvent.reminderMinutes !== parsedReminder;

    const record: CalendarEventRecord = {
      id: initialEvent?.id ?? crypto.randomUUID(),
      title: cleanTitle,
      description: description.trim(),
      startAt,
      endAt: endAtRaw,
      allDay,
      color,
      reminderMinutes: parsedReminder,
      notified: timeOrReminderChanged ? false : initialEvent.notified,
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
        aria-label={initialEvent ? 'Tadbirni tahrirlash' : 'Yangi tadbir'}
        data-testid="calendar-event-modal"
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
            {initialEvent ? 'Tadbirni tahrirlash' : 'Yangi tadbir yaratish'}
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
          <label htmlFor="cal-title" className="block text-xs font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
            Nomi
          </label>
          <input
            id="cal-title"
            data-testid="cal-event-title"
            type="text"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tadbir nomi..."
            className="w-full rounded-lg border px-3 py-1.5 text-xs outline-none"
            style={{
              backgroundColor: 'var(--nx-bg-window)',
              borderColor: 'var(--nx-border-strong)',
              color: 'var(--nx-text-primary)',
            }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label htmlFor="cal-date" className="block text-[11px] font-medium mb-1" style={{ color: 'var(--nx-text-secondary)' }}>
              Sana
            </label>
            <input
              id="cal-date"
              data-testid="cal-event-date"
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="w-full rounded-lg border px-2 py-1.5 text-xs outline-none"
              style={{
                backgroundColor: 'var(--nx-bg-window)',
                borderColor: 'var(--nx-border-subtle)',
                color: 'var(--nx-text-primary)',
              }}
            />
          </div>

          {!allDay && (
            <>
              <div>
                <label htmlFor="cal-start" className="block text-[11px] font-medium mb-1" style={{ color: 'var(--nx-text-secondary)' }}>
                  Boshlanishi
                </label>
                <input
                  id="cal-start"
                  data-testid="cal-event-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full rounded-lg border px-2 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--nx-bg-window)',
                    borderColor: 'var(--nx-border-subtle)',
                    color: 'var(--nx-text-primary)',
                  }}
                />
              </div>
              <div>
                <label htmlFor="cal-end" className="block text-[11px] font-medium mb-1" style={{ color: 'var(--nx-text-secondary)' }}>
                  Tugashi
                </label>
                <input
                  id="cal-end"
                  data-testid="cal-event-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-lg border px-2 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--nx-bg-window)',
                    borderColor: 'var(--nx-border-subtle)',
                    color: 'var(--nx-text-primary)',
                  }}
                />
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={allDay}
              onChange={(e) => setAllDay(e.target.checked)}
            />
            <span>Kun bo‘yi</span>
          </label>

          <div className="flex items-center gap-2">
            <label htmlFor="cal-reminder" className="text-[11px] font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
              Eslatma
            </label>
            <select
              id="cal-reminder"
              data-testid="cal-event-reminder"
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
              <option value="0">O‘z vaqtida</option>
              <option value="5">5 daqiqa oldin</option>
              <option value="15">15 daqiqa oldin</option>
              <option value="30">30 daqiqa oldin</option>
              <option value="60">1 soat oldin</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="cal-desc" className="block text-xs font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
            Tavsif
          </label>
          <textarea
            id="cal-desc"
            data-testid="cal-event-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Qo‘shimcha ma’lumot..."
            className="w-full rounded-lg border px-3 py-1.5 text-xs outline-none resize-none"
            style={{
              backgroundColor: 'var(--nx-bg-window)',
              borderColor: 'var(--nx-border-subtle)',
              color: 'var(--nx-text-primary)',
            }}
          />
        </div>

        <div className="space-y-1">
          <div className="text-xs font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
            Kategoriya rangi
          </div>
          <div className="flex items-center gap-2">
            {CALENDAR_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-label={c.label}
                aria-pressed={color === c.id}
                onClick={() => setColor(c.id)}
                className="h-6 w-6 rounded-full cursor-pointer transition-transform"
                style={{
                  backgroundColor: c.id,
                  boxShadow: color === c.id ? '0 0 0 2px var(--nx-bg-elevated), 0 0 0 4px var(--nx-accent)' : 'none',
                  transform: color === c.id ? 'scale(1.1)' : 'scale(1)',
                }}
              />
            ))}
          </div>
        </div>

        {error && (
          <p className="text-xs" style={{ color: 'var(--nx-danger)' }}>
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          {initialEvent && onDelete ? (
            <button
              type="button"
              data-testid="cal-event-delete-btn"
              onClick={() => onDelete(initialEvent.id)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-white cursor-pointer"
              style={{ backgroundColor: 'var(--nx-danger)' }}
            >
              <Trash2 size={12} />
              O‘chirish
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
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
              data-testid="cal-event-save-btn"
              disabled={saving}
              className="rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--nx-accent)', color: 'var(--nx-accent-contrast)' }}
            >
              Saqlash
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
