import { format } from 'date-fns';
import type { AppId, AppManifest } from '@/core/types/app.types';
import type { VfsNode } from '@/core/types/vfs.types';
import type {
  CalendarEventRecord,
  NotificationRecord,
  TaskRecord,
} from '@/core/types/system.types';
import { getAllAppManifests } from '@/core/registry/appRegistry';
import { ensureDbOpen, nexusDb, type NexusDatabase } from '@/core/storage/db';
import { formatBytes } from '@/core/utils/formatters';

export type SearchResultCategory =
  | 'app'
  | 'folder'
  | 'file'
  | 'note'
  | 'calendar'
  | 'task'
  | 'notification';

export type SearchFilterCategory =
  | 'all'
  | 'app'
  | 'file'
  | 'note'
  | 'calendar'
  | 'task'
  | 'notification';

export interface GlobalSearchResult {
  id: string;
  category: SearchResultCategory;
  title: string;
  subtitle: string;
  snippet?: string;
  badge: string;
  score: number;
  isTrashed?: boolean;
  appId?: AppId;
  node?: VfsNode;
  event?: CalendarEventRecord;
  task?: TaskRecord;
  notification?: NotificationRecord;
}

export interface GlobalSearchSnapshot {
  apps: AppManifest[];
  vfsNodes: VfsNode[];
  noteTextById: Map<string, string>;
  nodePathById: Map<string, string>;
  calendarEvents: CalendarEventRecord[];
  tasks: TaskRecord[];
  notifications: NotificationRecord[];
}

export type NoteTextCache = Map<string, { updatedAt: number; text: string }>;

export function isMarkdownNoteNode(node: VfsNode): boolean {
  return (
    node.kind === 'file' &&
    (node.extension === 'md' || node.extension === 'markdown' || node.mimeType === 'text/markdown')
  );
}

function buildNodePaths(nodes: VfsNode[]): Map<string, string> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const pathMap = new Map<string, string>();

  for (const node of nodes) {
    const parts: string[] = [];
    let cursor: string | null = node.parentId;
    const visited = new Set<string>();
    while (cursor && !visited.has(cursor)) {
      visited.add(cursor);
      const parent = byId.get(cursor);
      if (!parent) break;
      parts.unshift(parent.name);
      cursor = parent.parentId;
    }
    pathMap.set(node.id, parts.length > 0 ? `/${parts.join('/')}` : '/');
  }

  return pathMap;
}

/**
 * Loads the lightweight local search index.
 * Binary files are NEVER read from vfsBlobs; only Markdown notes' UTF-8 text is cached
 * by (nodeId, updatedAt) so repeated updates or keystrokes stay fast.
 */
export async function loadGlobalSearchSnapshot(
  db: NexusDatabase = nexusDb,
  noteCache?: NoteTextCache
): Promise<GlobalSearchSnapshot> {
  await ensureDbOpen(db);

  const [vfsNodes, calendarEvents, tasks, notifications] = await db.transaction(
    'r',
    [db.vfsNodes, db.calendarEvents, db.tasks, db.notifications],
    async () =>
      Promise.all([
        db.vfsNodes.toArray(),
        db.calendarEvents.toArray(),
        db.tasks.toArray(),
        db.notifications.orderBy('createdAt').reverse().toArray(),
      ])
  );

  const noteNodes = vfsNodes.filter((n) => !n.isTrashed && isMarkdownNoteNode(n));
  const noteTextById = new Map<string, string>();
  const staleIds: string[] = [];

  for (const note of noteNodes) {
    const cached = noteCache?.get(note.id);
    if (cached && cached.updatedAt === note.updatedAt) {
      noteTextById.set(note.id, cached.text);
    } else {
      staleIds.push(note.id);
    }
  }

  if (staleIds.length > 0) {
    const blobRecords = await db.vfsBlobs.bulkGet(staleIds);
    staleIds.forEach((id, idx) => {
      const rec = blobRecords[idx];
      const text = rec && typeof rec.content === 'string' ? rec.content : '';
      noteTextById.set(id, text);
      const node = noteNodes.find((n) => n.id === id);
      if (node && noteCache) {
        noteCache.set(id, { updatedAt: node.updatedAt, text });
      }
    });
  }

  return {
    apps: getAllAppManifests(),
    vfsNodes,
    noteTextById,
    nodePathById: buildNodePaths(vfsNodes),
    calendarEvents,
    tasks,
    notifications,
  };
}

function scoreMatch(
  terms: string[],
  primaryTitle: string,
  secondaryFields: string[],
  bodyText = ''
): number {
  if (terms.length === 0) return 10;

  const titleLower = primaryTitle.toLowerCase();
  const secondaryJoined = secondaryFields.join(' ').toLowerCase();
  const bodyLower = bodyText.toLowerCase();
  const fullCorpus = `${titleLower} ${secondaryJoined} ${bodyLower}`;

  for (const term of terms) {
    if (!fullCorpus.includes(term)) {
      return 0;
    }
  }

  const fullQuery = terms.join(' ');
  let score = 0;

  if (titleLower === fullQuery) {
    score += 120;
  } else if (titleLower.startsWith(fullQuery)) {
    score += 95;
  } else if (titleLower.includes(fullQuery)) {
    score += 75;
  }

  for (const term of terms) {
    if (titleLower.startsWith(term)) {
      score += 45;
    } else if (titleLower.includes(` ${term}`) || titleLower.includes(`-${term}`)) {
      score += 35;
    } else if (titleLower.includes(term)) {
      score += 25;
    } else if (secondaryJoined.includes(term)) {
      score += 15;
    } else if (bodyLower.includes(term)) {
      score += 10;
    }
  }

  return score;
}

function extractSnippet(text: string, query: string): string | undefined {
  if (!text.trim()) return undefined;
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!query.trim()) {
    return clean.length > 90 ? `${clean.slice(0, 90)}…` : clean;
  }
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const lower = clean.toLowerCase();
  let matchIdx = -1;
  for (const term of terms) {
    const idx = lower.indexOf(term);
    if (idx !== -1 && (matchIdx === -1 || idx < matchIdx)) {
      matchIdx = idx;
    }
  }
  if (matchIdx === -1) {
    return clean.length > 90 ? `${clean.slice(0, 90)}…` : clean;
  }
  const start = Math.max(0, matchIdx - 28);
  const end = Math.min(clean.length, matchIdx + 72);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < clean.length ? '…' : '';
  return `${prefix}${clean.slice(start, end)}${suffix}`;
}

export function searchGlobalSnapshot(
  snapshot: GlobalSearchSnapshot,
  rawQuery: string,
  options?: {
    category?: SearchFilterCategory;
    includeTrash?: boolean;
    limit?: number;
  }
): GlobalSearchResult[] {
  const category = options?.category ?? 'all';
  const includeTrash = options?.includeTrash ?? false;
  const limit = options?.limit ?? 60;
  const query = rawQuery.trim();
  const terms = query ? query.toLowerCase().split(/\s+/).filter(Boolean) : [];
  const results: GlobalSearchResult[] = [];

  // 1. Applications
  if (category === 'all' || category === 'app') {
    for (const app of snapshot.apps) {
      const score = scoreMatch(terms, app.title, [
        app.shortTitle ?? '',
        app.description,
        app.category,
        app.id,
      ]);
      if (score > 0) {
        results.push({
          id: `app:${app.id}`,
          category: 'app',
          title: app.title,
          subtitle: app.description,
          badge: 'Ilova',
          score: score + 5,
          appId: app.id,
        });
      }
    }
  }

  // 2. Notes & VFS Files / Folders
  for (const node of snapshot.vfsNodes) {
    if (!includeTrash && node.isTrashed) continue;
    // Skip internal root system folders when query is empty
    if (!query && node.isSystem) continue;

    const isNote = !node.isTrashed && isMarkdownNoteNode(node);
    const resultCat: SearchResultCategory = isNote
      ? 'note'
      : node.kind === 'folder'
        ? 'folder'
        : 'file';

    if (category === 'note' && resultCat !== 'note') continue;
    if (category === 'file' && resultCat !== 'file' && resultCat !== 'folder') continue;
    if (
      category !== 'all' &&
      category !== 'note' &&
      category !== 'file'
    ) {
      continue;
    }

    const path = snapshot.nodePathById.get(node.id) ?? '/';
    const noteText = isNote ? snapshot.noteTextById.get(node.id) ?? '' : '';
    const tagsText = node.noteMeta?.tags?.join(' ') ?? '';
    const typeLabel =
      node.kind === 'folder'
        ? 'Papka'
        : isNote
          ? 'Eslatma'
          : node.extension
            ? node.extension.toUpperCase()
            : 'Fayl';

    const score = scoreMatch(
      terms,
      node.name,
      [path, node.extension, node.mimeType, tagsText, node.isTrashed ? 'trash savat' : ''],
      noteText
    );

    if (score > 0) {
      const sizeStr = node.kind === 'file' ? ` · ${formatBytes(node.size)}` : '';
      const trashPrefix = node.isTrashed ? '[Recycle Bin] ' : '';
      results.push({
        id: `${resultCat}:${node.id}`,
        category: resultCat,
        title: node.name,
        subtitle: `${trashPrefix}${path}${sizeStr}`,
        snippet: isNote ? extractSnippet(noteText, query) : undefined,
        badge: node.isTrashed ? 'Savat' : typeLabel,
        score: score + (isNote && node.noteMeta?.isPinned ? 6 : 0),
        isTrashed: node.isTrashed,
        node,
      });
    }
  }

  // 3. Calendar Events
  if (category === 'all' || category === 'calendar') {
    for (const ev of snapshot.calendarEvents) {
      const dateStr = format(new Date(ev.startAt), 'dd MMM yyyy HH:mm');
      const isoDate = format(new Date(ev.startAt), 'yyyy-MM-dd');
      const score = scoreMatch(terms, ev.title, [ev.description, dateStr, isoDate, 'calendar tadbir']);
      if (score > 0) {
        results.push({
          id: `calendar:${ev.id}`,
          category: 'calendar',
          title: ev.title,
          subtitle: `${ev.allDay ? format(new Date(ev.startAt), 'dd MMM yyyy') + ' (Kun bo‘yi)' : dateStr}${
            ev.description ? ` · ${ev.description}` : ''
          }`,
          badge: 'Calendar',
          score,
          event: ev,
        });
      }
    }
  }

  // 4. Tasks
  if (category === 'all' || category === 'task') {
    for (const task of snapshot.tasks) {
      const dueStr = task.dueAt ? format(new Date(task.dueAt), 'dd MMM yyyy') : '';
      const score = scoreMatch(terms, task.title, [
        task.description,
        task.category,
        task.priority,
        task.status,
        dueStr,
        'vazifa task',
      ]);
      if (score > 0) {
        results.push({
          id: `task:${task.id}`,
          category: 'task',
          title: task.title,
          subtitle: `${task.category} · ${task.status === 'completed' ? 'Bajarilgan' : 'Faol'}${
            dueStr ? ` · Muddat: ${dueStr}` : ''
          }`,
          snippet: task.description ? extractSnippet(task.description, query) : undefined,
          badge: 'Vazifa',
          score: score + (task.status === 'active' ? 3 : 0),
          task,
        });
      }
    }
  }

  // 5. Notifications
  if (category === 'all' || category === 'notification') {
    for (const notif of snapshot.notifications) {
      const score = scoreMatch(terms, notif.title, [
        notif.body,
        notif.level,
        notif.category ?? '',
      ]);
      if (score > 0) {
        results.push({
          id: `notification:${notif.id}`,
          category: 'notification',
          title: notif.title,
          subtitle: notif.body,
          badge: notif.isRead ? 'Bildirishnoma' : 'Yangi xabar',
          score,
          notification: notif,
        });
      }
    }
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.title.localeCompare(b.title);
  });

  return results.slice(0, limit);
}

export interface HighlightPart {
  text: string;
  match: boolean;
}

export function splitHighlightParts(text: string, rawQuery: string): HighlightPart[] {
  const query = rawQuery.trim();
  if (!query || !text) {
    return [{ text, match: false }];
  }

  const terms = Array.from(
    new Set(
      query
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length > 0)
    )
  );
  if (terms.length === 0) {
    return [{ text, match: false }];
  }

  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const rawParts = text.split(regex);
  const lowerTerms = new Set(terms.map((t) => t.toLowerCase()));

  return rawParts
    .filter((part) => part.length > 0)
    .map((part) => ({
      text: part,
      match: lowerTerms.has(part.toLowerCase()),
    }));
}
