import { useEffect, useMemo, useRef, useState } from 'react';
import { liveQuery } from 'dexie';
import { format, isSameDay } from 'date-fns';
import { Calendar as CalendarIcon, Check, Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import type { WindowState } from '@/core/types/window.types';
import type { TaskPriority, TaskRecord } from '@/core/types/system.types';
import { ensureDbOpen, nexusDb } from '@/core/storage/db';
import { normalizeNexusError } from '@/core/errors/nexusError';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { useNotificationStore } from '@/stores/useNotificationStore';
import { useWindowStore } from '@/stores/useWindowStore';
import { TASK_CATEGORIES, TaskModal } from './TaskModal';

type TaskFilter = 'all' | 'active' | 'completed' | 'today' | 'overdue';
type TaskSort = 'priority' | 'dueAt' | 'updatedAt' | 'title';

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

const PRIORITY_BADGE: Record<TaskPriority, { label: string; color: string; bg: string }> = {
  high: { label: 'Yuqori', color: '#dc2626', bg: 'rgba(220,38,38,0.14)' },
  medium: { label: 'O‘rta', color: '#d97706', bg: 'rgba(217,119,6,0.14)' },
  low: { label: 'Past', color: '#059669', bg: 'rgba(5,150,105,0.14)' },
};

interface TaskManagerAppProps {
  win?: WindowState;
}

export function TaskManagerApp({ win }: TaskManagerAppProps) {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<TaskSort>('priority');
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedTaskId, setHighlightedTaskId] = useState<string | null>(
    win?.launchParams?.taskId ?? null
  );
  const [modalState, setModalState] = useState<{ open: boolean; task: TaskRecord | null }>({
    open: false,
    task: null,
  });

  const handledActionNonceRef = useRef<number | undefined>(undefined);

  const openConfirmDialog = useDesktopStore((s) => s.openConfirmDialog);
  const pushNotification = useNotificationStore((s) => s.pushNotification);
  const openWindow = useWindowStore((s) => s.openWindow);

  useEffect(() => {
    let cancelled = false;
    let sub: { unsubscribe: () => void } | null = null;

    void ensureDbOpen(nexusDb)
      .then(() => {
        if (cancelled) return;
        sub = liveQuery(() => nexusDb.tasks.toArray()).subscribe({
          next: (items) => setTasks(items),
          error: (err) => {
            const norm = normalizeNexusError(err);
            pushNotification({ title: 'Task Manager xatoligi', body: norm.userMessage, level: 'error' });
          },
        });
      })
      .catch(() => {
        // Non-fatal
      });

    return () => {
      cancelled = true;
      sub?.unsubscribe();
    };
  }, [pushNotification]);

  useEffect(() => {
    if (win?.launchParams?.taskId) {
      setFilter('all');
      setCategoryFilter('all');
      setSearchQuery('');
      setHighlightedTaskId(win.launchParams.taskId);
    }
    if (win?.launchParams?.action === 'new-task' && win.launchParams.nonce !== handledActionNonceRef.current) {
      handledActionNonceRef.current = win.launchParams.nonce;
      setModalState({ open: true, task: null });
    }
  }, [win?.launchParams?.taskId, win?.launchParams?.action, win?.launchParams?.nonce]);

  const nowMs = Date.now();
  const todayDate = new Date(nowMs);

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'completed').length;
    const active = total - completed;
    const today = tasks.filter((t) => t.dueAt !== null && isSameDay(new Date(t.dueAt), todayDate)).length;
    const overdue = tasks.filter(
      (t) => t.status === 'active' && t.dueAt !== null && t.dueAt < nowMs
    ).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, active, today, overdue, percent };
  }, [tasks, nowMs, todayDate]);

  const visibleTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = tasks.filter((t) => {
      if (q && !t.title.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q)) {
        return false;
      }
      if (categoryFilter !== 'all' && t.category !== categoryFilter) {
        return false;
      }
      if (filter === 'active') return t.status === 'active';
      if (filter === 'completed') return t.status === 'completed';
      if (filter === 'today') return t.dueAt !== null && isSameDay(new Date(t.dueAt), todayDate);
      if (filter === 'overdue') return t.status === 'active' && t.dueAt !== null && t.dueAt < nowMs;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
      if (sortBy === 'priority') {
        const diff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
        if (diff !== 0) return diff;
      } else if (sortBy === 'dueAt') {
        const da = a.dueAt ?? Number.MAX_SAFE_INTEGER;
        const db = b.dueAt ?? Number.MAX_SAFE_INTEGER;
        if (da !== db) return da - db;
      } else if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      return b.updatedAt - a.updatedAt;
    });
  }, [tasks, searchQuery, categoryFilter, filter, sortBy, nowMs, todayDate]);

  const handleSaveTask = async (record: TaskRecord): Promise<void> => {
    await ensureDbOpen(nexusDb);
    await nexusDb.tasks.put(record);
    setModalState({ open: false, task: null });
    pushNotification({
      title: 'Vazifa saqlandi',
      body: `"${record.title}" ro‘yxatga saqlandi.`,
      level: 'success',
      category: 'tasks',
      persist: false,
    });
  };

  const handleToggleStatus = async (task: TaskRecord): Promise<void> => {
    const nextStatus = task.status === 'completed' ? 'active' : 'completed';
    await nexusDb.tasks.update(task.id, {
      status: nextStatus,
      completedAt: nextStatus === 'completed' ? Date.now() : null,
      updatedAt: Date.now(),
    });
  };

  const handleDeleteTask = (task: TaskRecord): void => {
    openConfirmDialog({
      title: 'Vazifani o‘chirish',
      message: `"${task.title}" vazifasini o‘chirishni tasdiqlaysizmi?`,
      confirmLabel: 'O‘chirish',
      destructive: true,
      onConfirm: async () => {
        await nexusDb.tasks.delete(task.id);
      },
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (modalState.open) return;
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
      return;
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'n') {
      e.preventDefault();
      setModalState({ open: true, task: null });
    }
  };

  return (
    <div
      tabIndex={-1}
      data-testid="task-manager-app"
      onKeyDown={handleKeyDown}
      className="relative flex h-full w-full flex-col overflow-hidden outline-none"
      style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
    >
      {/* Top Stats & Progress */}
      <div
        className="border-b px-4 py-3 space-y-2.5"
        style={{
          borderColor: 'var(--nx-border-subtle)',
          backgroundColor: 'var(--nx-bg-window-header)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold">
              Bajarildi: <span className="nx-tabular">{stats.completed}/{stats.total}</span> ({stats.percent}%)
            </span>
            <span style={{ color: 'var(--nx-text-muted)' }}>Bugun: {stats.today}</span>
            {stats.overdue > 0 && (
              <span style={{ color: 'var(--nx-danger)' }}>Muddati o‘tgan: {stats.overdue}</span>
            )}
          </div>

          <button
            type="button"
            data-testid="task-new-btn"
            onClick={() => setModalState({ open: true, task: null })}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--nx-accent)', color: 'var(--nx-accent-contrast)' }}
          >
            <Plus size={13} />
            <span>Yangi vazifa</span>
          </button>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--nx-bg-subtle)' }}>
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${stats.percent}%`, backgroundColor: 'var(--nx-accent)' }}
          />
        </div>

        {/* Search, Filters, Sort */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex h-7 min-w-[160px] flex-1 items-center gap-1.5 rounded-lg border px-2"
            style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
          >
            <Search size={12} style={{ color: 'var(--nx-text-muted)' }} />
            <input
              type="text"
              data-testid="task-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Vazifa qidirish..."
              aria-label="Vazifa qidirish"
              className="w-full bg-transparent text-xs outline-none"
              style={{ color: 'var(--nx-text-primary)' }}
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery('')} className="cursor-pointer">
                <X size={12} />
              </button>
            )}
          </div>

          <select
            aria-label="Kategoriya bo‘yicha filtr"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-7 rounded-lg border px-2 text-xs outline-none cursor-pointer"
            style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
          >
            <option value="all">Barcha kategoriyalar</option>
            {TASK_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Saralash"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as TaskSort)}
            className="h-7 rounded-lg border px-2 text-xs outline-none cursor-pointer"
            style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
          >
            <option value="priority">Ustuvorlik</option>
            <option value="dueAt">Muddat</option>
            <option value="updatedAt">Yangilangan</option>
            <option value="title">Nomi</option>
          </select>
        </div>

        {/* Status Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `Barchasi (${stats.total})` },
              { id: 'active', label: `Faol (${stats.active})` },
              { id: 'completed', label: `Bajarilgan (${stats.completed})` },
              { id: 'today', label: `Bugun (${stats.today})` },
              { id: 'overdue', label: `Muddati o‘tgan (${stats.overdue})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`task-filter-${tab.id}`}
              onClick={() => setFilter(tab.id)}
              className="rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer"
              style={{
                backgroundColor: filter === tab.id ? 'var(--nx-accent)' : 'var(--nx-bg-subtle)',
                color: filter === tab.id ? 'var(--nx-accent-contrast)' : 'var(--nx-text-secondary)',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Task List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {visibleTasks.length === 0 ? (
          <div className="flex h-full min-h-[180px] items-center justify-center text-xs" style={{ color: 'var(--nx-text-muted)' }}>
            Vazifalar topilmadi
          </div>
        ) : (
          visibleTasks.map((task) => {
            const pStyle = PRIORITY_BADGE[task.priority];
            const isOverdue = task.status === 'active' && task.dueAt !== null && task.dueAt < nowMs;
            const isHighlighted = highlightedTaskId === task.id;
            return (
              <div
                key={task.id}
                data-testid={`task-item-${task.id}`}
                data-task-title={task.title}
                data-task-status={task.status}
                data-highlighted={isHighlighted ? 'true' : 'false'}
                className="flex items-start gap-3 rounded-xl border p-3 transition-colors"
                style={{
                  borderColor: isHighlighted ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
                  backgroundColor: isHighlighted ? 'var(--nx-accent-soft)' : 'var(--nx-bg-subtle)',
                  opacity: task.status === 'completed' ? 0.72 : 1,
                }}
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={task.status === 'completed'}
                  aria-label={`${task.title} holatini almashtirish`}
                  data-testid={`task-toggle-${task.id}`}
                  onClick={() => void handleToggleStatus(task)}
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border cursor-pointer"
                  style={{
                    borderColor: task.status === 'completed' ? 'var(--nx-accent)' : 'var(--nx-border-strong)',
                    backgroundColor: task.status === 'completed' ? 'var(--nx-accent)' : 'var(--nx-bg-elevated)',
                    color: '#ffffff',
                  }}
                >
                  {task.status === 'completed' && <Check size={12} strokeWidth={3} />}
                </button>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-xs font-semibold ${task.status === 'completed' ? 'line-through' : ''}`}
                    >
                      {task.title}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                      style={{ backgroundColor: pStyle.bg, color: pStyle.color }}
                    >
                      {pStyle.label}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px]"
                      style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-secondary)' }}
                    >
                      {task.category}
                    </span>
                  </div>

                  {task.description && (
                    <p className="text-[11px]" style={{ color: 'var(--nx-text-secondary)' }}>
                      {task.description}
                    </p>
                  )}

                  {task.dueAt !== null && (
                    <div
                      className="nx-tabular text-[10px] font-medium"
                      style={{ color: isOverdue ? 'var(--nx-danger)' : 'var(--nx-text-muted)' }}
                    >
                      Muddat: {format(new Date(task.dueAt), 'dd MMM yyyy')}
                      {isOverdue ? ' (Muddati o‘tgan)' : ''}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {task.dueAt !== null && (
                    <button
                      type="button"
                      title="Taqvimda ko‘rish"
                      aria-label={`${task.title} taqvimda ko‘rish`}
                      onClick={() => openWindow('calendar', { dateMs: task.dueAt! })}
                      className="rounded-lg p-1.5 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                      style={{ color: 'var(--nx-accent)' }}
                    >
                      <CalendarIcon size={13} />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`${task.title} tahrirlash`}
                    onClick={() => setModalState({ open: true, task })}
                    className="rounded-lg p-1.5 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                    style={{ color: 'var(--nx-text-secondary)' }}
                  >
                    <Edit3 size={13} />
                  </button>
                  <button
                    type="button"
                    aria-label={`${task.title} o‘chirish`}
                    data-testid={`task-delete-${task.id}`}
                    onClick={() => handleDeleteTask(task)}
                    className="rounded-lg p-1.5 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                    style={{ color: 'var(--nx-danger)' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {modalState.open && (
        <TaskModal
          initialTask={modalState.task}
          onCancel={() => setModalState({ open: false, task: null })}
          onSave={handleSaveTask}
        />
      )}
    </div>
  );
}
