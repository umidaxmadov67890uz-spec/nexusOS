import { useEffect, useMemo, useRef, useState } from 'react';
import { liveQuery } from 'dexie';
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from 'date-fns';
import { Calendar as CalendarIcon, CheckSquare, ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react';
import type { WindowState } from '@/core/types/window.types';
import type { CalendarEventRecord, TaskRecord } from '@/core/types/system.types';
import { ensureDbOpen, nexusDb } from '@/core/storage/db';
import { normalizeNexusError } from '@/core/errors/nexusError';
import { useViewportMode } from '@/core/kernel/responsiveHook';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { useNotificationStore } from '@/stores/useNotificationStore';
import { useWindowStore } from '@/stores/useWindowStore';
import { EventModal } from './EventModal';

type CalendarViewMode = 'month' | 'week' | 'day';

const WEEKDAY_LABELS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];

function eventOverlapsDay(ev: CalendarEventRecord, day: Date): boolean {
  const dayStart = startOfDay(day).getTime();
  const dayEnd = endOfDay(day).getTime();
  return ev.startAt <= dayEnd && ev.endAt >= dayStart;
}

interface CalendarAppProps {
  win?: WindowState;
}

export function CalendarApp({ win }: CalendarAppProps) {
  const viewportMode = useViewportMode();
  const isMobile = viewportMode === 'mobile';

  const [events, setEvents] = useState<CalendarEventRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [cursorDate, setCursorDate] = useState<Date>(() =>
    win?.launchParams?.dateMs ? new Date(win.launchParams.dateMs) : new Date()
  );
  const [selectedDate, setSelectedDate] = useState<Date>(() =>
    win?.launchParams?.dateMs ? new Date(win.launchParams.dateMs) : new Date()
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [modalState, setModalState] = useState<{
    open: boolean;
    event: CalendarEventRecord | null;
    defaultDate: Date;
  }>({ open: false, event: null, defaultDate: new Date() });

  const handledEventIdRef = useRef<string | undefined>(undefined);
  const handledActionNonceRef = useRef<number | undefined>(undefined);
  const handledDateMsRef = useRef<number | undefined>(undefined);

  const openConfirmDialog = useDesktopStore((s) => s.openConfirmDialog);
  const pushNotification = useNotificationStore((s) => s.pushNotification);
  const openWindow = useWindowStore((s) => s.openWindow);

  useEffect(() => {
    let cancelled = false;
    let evSub: { unsubscribe: () => void } | null = null;
    let taskSub: { unsubscribe: () => void } | null = null;

    void ensureDbOpen(nexusDb)
      .then(() => {
        if (cancelled) return;
        evSub = liveQuery(() => nexusDb.calendarEvents.orderBy('startAt').toArray()).subscribe({
          next: (items) => setEvents(items),
          error: (err) => {
            const norm = normalizeNexusError(err);
            pushNotification({ title: 'Calendar xatoligi', body: norm.userMessage, level: 'error' });
          },
        });
        taskSub = liveQuery(() => nexusDb.tasks.toArray()).subscribe({
          next: (items) => setTasks(items),
        });
      })
      .catch(() => {
        // Non-fatal
      });

    return () => {
      cancelled = true;
      evSub?.unsubscribe();
      taskSub?.unsubscribe();
    };
  }, [pushNotification]);

  // Deep-linking from Global Search / Notifications / Task Manager / Command Palette
  useEffect(() => {
    const reqDateMs = win?.launchParams?.dateMs;
    if (reqDateMs && reqDateMs !== handledDateMsRef.current) {
      handledDateMsRef.current = reqDateMs;
      const targetDate = new Date(reqDateMs);
      setCursorDate(targetDate);
      setSelectedDate(targetDate);
    }
    if (
      win?.launchParams?.action === 'new-event' &&
      win.launchParams.nonce !== handledActionNonceRef.current
    ) {
      handledActionNonceRef.current = win.launchParams.nonce;
      const defaultDate = reqDateMs ? new Date(reqDateMs) : new Date();
      setModalState({ open: true, event: null, defaultDate });
    }
  }, [win?.launchParams?.dateMs, win?.launchParams?.action, win?.launchParams?.nonce]);

  useEffect(() => {
    const targetEventId = win?.launchParams?.eventId;
    if (!targetEventId || handledEventIdRef.current === targetEventId) return;
    const found = events.find((e) => e.id === targetEventId);
    if (found) {
      handledEventIdRef.current = targetEventId;
      const d = new Date(found.startAt);
      setCursorDate(d);
      setSelectedDate(d);
      setModalState({ open: true, event: found, defaultDate: d });
    }
  }, [win?.launchParams?.eventId, events]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (ev) =>
        ev.title.toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q)
    );
  }, [events, searchQuery]);

  const dueTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (t.dueAt === null) return false;
      if (!q) return true;
      return t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q);
    });
  }, [tasks, searchQuery]);

  const todayTasks = useMemo(() => {
    const now = new Date();
    return dueTasks.filter((t) => t.dueAt !== null && isSameDay(new Date(t.dueAt), now));
  }, [dueTasks]);

  const todayEvents = useMemo(() => {
    const now = new Date();
    return filteredEvents.filter((ev) => eventOverlapsDay(ev, now));
  }, [filteredEvents]);

  const upcomingEvents = useMemo(() => {
    const nowMs = Date.now();
    return filteredEvents.filter((ev) => ev.endAt >= nowMs).slice(0, 8);
  }, [filteredEvents]);

  const monthDays = useMemo(() => {
    const monthStart = startOfMonth(cursorDate);
    const monthEnd = endOfMonth(cursorDate);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: gridStart, end: gridEnd });
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursorDate, { weekStartsOn: 1 });
    const end = endOfWeek(cursorDate, { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [cursorDate]);

  const navigatePrev = (): void => {
    if (viewMode === 'month') setCursorDate((d) => subMonths(d, 1));
    else if (viewMode === 'week') setCursorDate((d) => subWeeks(d, 1));
    else setCursorDate((d) => subDays(d, 1));
  };

  const navigateNext = (): void => {
    if (viewMode === 'month') setCursorDate((d) => addMonths(d, 1));
    else if (viewMode === 'week') setCursorDate((d) => addWeeks(d, 1));
    else setCursorDate((d) => addDays(d, 1));
  };

  const goToday = (): void => {
    const today = new Date();
    setCursorDate(today);
    setSelectedDate(today);
  };

  const handleSaveEvent = async (record: CalendarEventRecord): Promise<void> => {
    await ensureDbOpen(nexusDb);
    await nexusDb.calendarEvents.put(record);
    setModalState({ open: false, event: null, defaultDate: selectedDate });
    pushNotification({
      title: 'Tadbir saqlandi',
      body: `"${record.title}" taqvimga saqlandi.`,
      level: 'success',
      category: 'calendar',
      persist: false,
    });
  };

  const handleDeleteEvent = (id: string): void => {
    const target = events.find((e) => e.id === id);
    openConfirmDialog({
      title: 'Tadbirni o‘chirish',
      message: `"${target?.title ?? 'Tadbir'}" taqvimdan o‘chirilsinmi?`,
      confirmLabel: 'O‘chirish',
      destructive: true,
      onConfirm: async () => {
        await nexusDb.calendarEvents.delete(id);
        setModalState({ open: false, event: null, defaultDate: selectedDate });
      },
    });
  };

  const headerTitle =
    viewMode === 'month'
      ? format(cursorDate, 'MMMM yyyy')
      : viewMode === 'week'
        ? `${format(weekDays[0]!, 'd MMM')} – ${format(weekDays[6]!, 'd MMM yyyy')}`
        : format(cursorDate, 'd MMMM yyyy');

  const handleCalendarKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (modalState.open) return;
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const k = e.key.toLowerCase();
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      navigatePrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      navigateNext();
    } else if (k === 't') {
      e.preventDefault();
      goToday();
    } else if (k === 'm') {
      e.preventDefault();
      setViewMode('month');
    } else if (k === 'w') {
      e.preventDefault();
      setViewMode('week');
    } else if (k === 'd') {
      e.preventDefault();
      setViewMode('day');
    } else if (k === 'n') {
      e.preventDefault();
      setModalState({ open: true, event: null, defaultDate: selectedDate });
    }
  };

  return (
    <div
      tabIndex={-1}
      data-testid="calendar-app"
      onKeyDown={handleCalendarKeyDown}
      className="relative flex h-full w-full flex-col overflow-hidden outline-none"
      style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
    >
      {/* Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2"
        style={{
          borderColor: 'var(--nx-border-subtle)',
          backgroundColor: 'var(--nx-bg-window-header)',
        }}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="cal-prev-btn"
            aria-label="Oldingi"
            onClick={navigatePrev}
            className="flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            data-testid="cal-today-btn"
            onClick={goToday}
            className="h-7 rounded-lg border px-2.5 text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
          >
            Bugun
          </button>
          <button
            type="button"
            data-testid="cal-next-btn"
            aria-label="Keyingi"
            onClick={navigateNext}
            className="flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
          >
            <ChevronRight size={15} />
          </button>
          <h2 className="ml-1 text-xs sm:text-sm font-semibold" data-testid="cal-header-title">
            {headerTitle}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <div
            className="flex items-center rounded-lg border p-0.5"
            style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
          >
            {(['month', 'week', 'day'] as const).map((m) => (
              <button
                key={m}
                type="button"
                data-testid={`cal-view-${m}`}
                onClick={() => setViewMode(m)}
                className="rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer"
                style={{
                  backgroundColor: viewMode === m ? 'var(--nx-accent)' : 'transparent',
                  color: viewMode === m ? 'var(--nx-accent-contrast)' : 'var(--nx-text-secondary)',
                }}
              >
                {m === 'month' ? 'Oy' : m === 'week' ? 'Hafta' : 'Kun'}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="cal-new-event-btn"
            onClick={() => setModalState({ open: true, event: null, defaultDate: selectedDate })}
            className="inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--nx-accent)', color: 'var(--nx-accent-contrast)' }}
          >
            <Plus size={13} />
            <span className="hidden sm:inline">Yangi tadbir</span>
          </button>
        </div>
      </div>

      {/* Workspace */}
      <div className={`flex min-h-0 flex-1 overflow-hidden ${isMobile ? 'flex-col' : 'flex-row'}`}>
        {/* Main Calendar View */}
        <div className="min-w-0 flex-1 overflow-auto p-3">
          {viewMode === 'month' && (
            <div className="flex h-full min-h-[300px] flex-col">
              <div className="grid grid-cols-7 gap-1 pb-1.5 text-center text-[11px] font-semibold" style={{ color: 'var(--nx-text-muted)' }}>
                {WEEKDAY_LABELS.map((lbl) => (
                  <span key={lbl}>{lbl}</span>
                ))}
              </div>
              <div className="grid flex-1 grid-cols-7 gap-1 auto-rows-fr">
                {monthDays.map((day) => {
                  const inMonth = isSameMonth(day, cursorDate);
                  const isToday = isSameDay(day, new Date());
                  const isSel = isSameDay(day, selectedDate);
                  const dayEvents = filteredEvents.filter((ev) => eventOverlapsDay(ev, day));
                  const dayTasks = dueTasks.filter(
                    (t) => t.dueAt !== null && isSameDay(new Date(t.dueAt), day)
                  );

                  return (
                    <div
                      key={day.toISOString()}
                      onClick={() => setSelectedDate(day)}
                      onDoubleClick={() => setModalState({ open: true, event: null, defaultDate: day })}
                      className="flex min-h-[58px] flex-col gap-1 rounded-lg border p-1.5 cursor-pointer transition-colors"
                      style={{
                        opacity: inMonth ? 1 : 0.45,
                        borderColor: isSel ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
                        backgroundColor: isSel ? 'var(--nx-accent-soft)' : 'var(--nx-bg-subtle)',
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="nx-tabular inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold"
                          style={{
                            backgroundColor: isToday ? 'var(--nx-accent)' : 'transparent',
                            color: isToday ? 'var(--nx-accent-contrast)' : 'var(--nx-text-primary)',
                          }}
                        >
                          {format(day, 'd')}
                        </span>
                        {dayTasks.length > 0 && (
                          <span
                            data-testid={`cal-day-task-count-${format(day, 'yyyy-MM-dd')}`}
                            title={`${dayTasks.length} ta vazifa`}
                            className="inline-flex items-center gap-0.5 rounded px-1 text-[9px] font-semibold"
                            style={{ backgroundColor: 'var(--nx-accent-soft)', color: 'var(--nx-accent)' }}
                          >
                            <CheckSquare size={8} />
                            {dayTasks.length}
                          </span>
                        )}
                      </div>

                      <div className="space-y-0.5 overflow-hidden">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            data-event-title={ev.title}
                            onClick={(e) => {
                              e.stopPropagation();
                              setModalState({ open: true, event: ev, defaultDate: day });
                            }}
                            className="block w-full truncate rounded px-1 py-0.5 text-left text-[10px] font-medium text-white cursor-pointer"
                            style={{ backgroundColor: ev.color }}
                          >
                            {ev.title}
                          </button>
                        ))}
                        {dayEvents.length === 0 &&
                          dayTasks.slice(0, 1).map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              data-cal-task-title={t.title}
                              onClick={(e) => {
                                e.stopPropagation();
                                openWindow('task-manager', { taskId: t.id });
                              }}
                              className="block w-full truncate rounded border px-1 py-0.5 text-left text-[10px] font-medium cursor-pointer"
                              style={{
                                borderColor: 'var(--nx-border-strong)',
                                backgroundColor: 'var(--nx-bg-elevated)',
                                color: 'var(--nx-text-primary)',
                                textDecoration: t.status === 'completed' ? 'line-through' : 'none',
                              }}
                            >
                              ✓ {t.title}
                            </button>
                          ))}
                        {dayEvents.length + dayTasks.length > 2 && (
                          <span className="block text-[9px]" style={{ color: 'var(--nx-text-muted)' }}>
                            +{dayEvents.length + dayTasks.length - 2} ta
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === 'week' && (
            <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
              {weekDays.map((day) => {
                const isToday = isSameDay(day, new Date());
                const dayEvents = filteredEvents.filter((ev) => eventOverlapsDay(ev, day));
                return (
                  <div
                    key={day.toISOString()}
                    className="flex flex-col gap-2 rounded-xl border p-2.5 min-h-[140px]"
                    style={{
                      borderColor: isToday ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
                      backgroundColor: 'var(--nx-bg-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between border-b pb-1.5" style={{ borderColor: 'var(--nx-border-subtle)' }}>
                      <span className="text-xs font-semibold">{format(day, 'EEE, d')}</span>
                      <button
                        type="button"
                        aria-label="Qo‘shish"
                        onClick={() => setModalState({ open: true, event: null, defaultDate: day })}
                        className="rounded p-0.5 cursor-pointer"
                        style={{ color: 'var(--nx-accent)' }}
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {dayEvents.length === 0 ? (
                        <p className="text-[10px]" style={{ color: 'var(--nx-text-muted)' }}>
                          Bo‘sh
                        </p>
                      ) : (
                        dayEvents.map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => setModalState({ open: true, event: ev, defaultDate: day })}
                            className="w-full rounded-lg p-1.5 text-left text-[11px] text-white cursor-pointer"
                            style={{ backgroundColor: ev.color }}
                          >
                            <div className="font-semibold truncate">{ev.title}</div>
                            <div className="text-[10px] opacity-85">
                              {ev.allDay ? 'Kun bo‘yi' : format(new Date(ev.startAt), 'HH:mm')}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {viewMode === 'day' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold">{format(cursorDate, 'EEEE, d MMMM yyyy')}</h3>
                <button
                  type="button"
                  onClick={() => setModalState({ open: true, event: null, defaultDate: cursorDate })}
                  className="text-xs font-medium cursor-pointer"
                  style={{ color: 'var(--nx-accent)' }}
                >
                  + Tadbir qo‘shish
                </button>
              </div>
              {filteredEvents.filter((ev) => eventOverlapsDay(ev, cursorDate)).length === 0 ? (
                <div
                  className="flex flex-col items-center justify-center rounded-xl border p-8 text-center"
                  style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-subtle)' }}
                >
                  <CalendarIcon size={24} style={{ color: 'var(--nx-text-muted)' }} />
                  <p className="mt-2 text-xs" style={{ color: 'var(--nx-text-muted)' }}>
                    Bu kunda tadbirlar yo‘q
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredEvents
                    .filter((ev) => eventOverlapsDay(ev, cursorDate))
                    .map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setModalState({ open: true, event: ev, defaultDate: cursorDate })}
                        className="flex w-full items-start gap-3 rounded-xl border p-3 text-left cursor-pointer"
                        style={{
                          borderColor: 'var(--nx-border-subtle)',
                          backgroundColor: 'var(--nx-bg-subtle)',
                        }}
                      >
                        <span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: ev.color }} />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold">{ev.title}</div>
                          <div className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
                            {ev.allDay
                              ? 'Kun bo‘yi'
                              : `${format(new Date(ev.startAt), 'HH:mm')} – ${format(new Date(ev.endAt), 'HH:mm')}`}
                          </div>
                          {ev.description && (
                            <p className="mt-1 text-xs" style={{ color: 'var(--nx-text-secondary)' }}>
                              {ev.description}
                            </p>
                          )}
                        </div>
                      </button>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right / Bottom Agenda Panel */}
        <aside
          aria-label="Tadbirlar paneli"
          className={`flex shrink-0 flex-col gap-3 overflow-y-auto border-t sm:border-t-0 sm:border-l p-3 ${
            isMobile ? 'max-h-48' : 'w-56'
          }`}
          style={{
            borderColor: 'var(--nx-border-subtle)',
            backgroundColor: 'var(--nx-bg-subtle)',
          }}
        >
          <div
            className="flex h-7 items-center gap-1.5 rounded-lg border px-2"
            style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
          >
            <Search size={12} style={{ color: 'var(--nx-text-muted)' }} />
            <input
              type="text"
              data-testid="cal-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tadbir qidirish..."
              aria-label="Tadbir qidirish"
              className="w-full bg-transparent text-xs outline-none"
              style={{ color: 'var(--nx-text-primary)' }}
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery('')} className="cursor-pointer">
                <X size={12} />
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--nx-text-muted)' }}>
              Bugungi tadbirlar ({todayEvents.length})
            </h3>
            {todayEvents.length === 0 ? (
              <p className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
                Bugun tadbir yo‘q
              </p>
            ) : (
              todayEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setModalState({ open: true, event: ev, defaultDate: new Date(ev.startAt) })}
                  className="flex w-full items-center gap-2 rounded-lg border p-2 text-left text-xs cursor-pointer"
                  style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: ev.color }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{ev.title}</div>
                    <div className="text-[10px]" style={{ color: 'var(--nx-text-muted)' }}>
                      {ev.allDay ? 'Kun bo‘yi' : format(new Date(ev.startAt), 'HH:mm')}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="space-y-1.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--nx-text-muted)' }}>
              Bugungi vazifalar ({todayTasks.length})
            </h3>
            {todayTasks.length === 0 ? (
              <p className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
                Bugungi muddatli vazifa yo‘q
              </p>
            ) : (
              todayTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  data-testid={`cal-task-item-${task.id}`}
                  data-cal-task-title={task.title}
                  onClick={() => openWindow('task-manager', { taskId: task.id })}
                  className="flex w-full items-center gap-2 rounded-lg border p-2 text-left text-xs cursor-pointer"
                  style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
                >
                  <CheckSquare size={13} className="shrink-0" style={{ color: 'var(--nx-accent)' }} />
                  <div className="min-w-0 flex-1">
                    <div
                      className={`truncate font-medium ${task.status === 'completed' ? 'line-through opacity-70' : ''}`}
                    >
                      {task.title}
                    </div>
                    <div className="text-[10px]" style={{ color: 'var(--nx-text-muted)' }}>
                      {task.category} · {task.status === 'completed' ? 'Bajarilgan' : 'Faol'}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="space-y-1.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--nx-text-muted)' }}>
              Yaqinlashayotgan ({upcomingEvents.length})
            </h3>
            {upcomingEvents.length === 0 ? (
              <p className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
                Rejalashtirilgan tadbir yo‘q
              </p>
            ) : (
              upcomingEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  data-testid={`cal-event-item-${ev.id}`}
                  data-event-title={ev.title}
                  onClick={() => setModalState({ open: true, event: ev, defaultDate: new Date(ev.startAt) })}
                  className="flex w-full items-center gap-2 rounded-lg border p-2 text-left text-xs cursor-pointer"
                  style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: ev.color }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{ev.title}</div>
                    <div className="text-[10px]" style={{ color: 'var(--nx-text-muted)' }}>
                      {format(new Date(ev.startAt), 'd MMM, HH:mm')}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>
      </div>

      {modalState.open && (
        <EventModal
          initialEvent={modalState.event}
          defaultDate={modalState.defaultDate}
          onCancel={() => setModalState({ open: false, event: null, defaultDate: selectedDate })}
          onSave={handleSaveEvent}
          onDelete={handleDeleteEvent}
        />
      )}
    </div>
  );
}
