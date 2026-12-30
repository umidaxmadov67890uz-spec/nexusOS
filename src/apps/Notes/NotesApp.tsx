import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { liveQuery } from 'dexie';
import {
  Bold,
  Code,
  Edit3,
  Eye,
  FolderOpen,
  Heading,
  Italic,
  Link as LinkIcon,
  List,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { WindowState } from '@/core/types/window.types';
import type { VfsNode } from '@/core/types/vfs.types';
import { notesService } from '@/core/storage/notesService';
import { VFS_ROOT_IDS, seedDatabase } from '@/core/storage/seed';
import { normalizeNexusError } from '@/core/errors/nexusError';
import { formatDateTime } from '@/core/utils/formatters';
import { useViewportMode } from '@/core/kernel/responsiveHook';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { useWindowStore } from '@/stores/useWindowStore';
import { useNotificationStore } from '@/stores/useNotificationStore';
import { MarkdownRenderer } from './MarkdownRenderer';

interface NotesAppProps {
  win: WindowState;
}

export function NotesApp({ win }: NotesAppProps) {
  const viewportMode = useViewportMode();
  const isMobile = viewportMode === 'mobile';

  const [notes, setNotes] = useState<VfsNode[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(win.launchParams?.nodeId ?? null);
  const [content, setContent] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'edit' | 'split' | 'preview'>(isMobile ? 'edit' : 'split');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [mobileShowEditor, setMobileShowEditor] = useState(Boolean(win.launchParams?.nodeId));

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dirtyRef = useRef<{ nodeId: string; text: string } | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const handledActionNonceRef = useRef<number | undefined>(undefined);

  const openConfirmDialog = useDesktopStore((s) => s.openConfirmDialog);
  const openWindow = useWindowStore((s) => s.openWindow);
  const pushNotification = useNotificationStore((s) => s.pushNotification);

  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = dirtyRef.current;
    if (!pending) return;
    dirtyRef.current = null;
    setSaveState('saving');
    try {
      await notesService.updateNoteContent(pending.nodeId, pending.text);
      setSaveState('saved');
    } catch (err) {
      const norm = normalizeNexusError(err);
      pushNotification({ title: 'Saqlash xatoligi', body: norm.userMessage, level: 'error' });
      setSaveState('idle');
    }
  }, [pushNotification]);

  useEffect(() => {
    let cancelled = false;
    let sub: { unsubscribe: () => void } | null = null;

    void seedDatabase()
      .then(() => {
        if (cancelled) return;
        sub = liveQuery(() => notesService.listNotes()).subscribe({
          next: (items) => {
            setNotes(items);
            setSelectedId((prev) => {
              if (prev && items.some((n) => n.id === prev)) return prev;
              return items[0]?.id ?? null;
            });
          },
          error: (err) => {
            const norm = normalizeNexusError(err);
            pushNotification({ title: 'Notes xatoligi', body: norm.userMessage, level: 'error' });
          },
        });
      })
      .catch((err) => {
        if (cancelled) return;
        const norm = normalizeNexusError(err);
        pushNotification({ title: 'Bazani ochib bo‘lmadi', body: norm.userMessage, level: 'error' });
      });

    return () => {
      cancelled = true;
      sub?.unsubscribe();
    };
  }, [pushNotification]);

  useEffect(() => {
    if (win.launchParams?.nodeId) {
      setSelectedId(win.launchParams.nodeId);
      setMobileShowEditor(true);
    }
  }, [win.launchParams?.nodeId]);

  // Load selected note content when selectedId changes
  useEffect(() => {
    let active = true;
    if (!selectedId) {
      setContent('');
      setSaveState('idle');
      return;
    }

    void notesService
      .getNote(selectedId)
      .then((res) => {
        if (!active) return;
        // Do not overwrite active unsaved typing for the same note
        if (dirtyRef.current?.nodeId === selectedId) return;
        setContent(res.content);
        setSaveState('idle');
      })
      .catch(() => {
        if (!active) return;
        setContent('');
      });

    return () => {
      active = false;
    };
  }, [selectedId]);

  useEffect(() => {
    return () => {
      void flushPendingSave();
    };
  }, [flushPendingSave]);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedId) ?? null,
    [notes, selectedId]
  );

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) => n.name.toLowerCase().includes(q));
  }, [notes, searchQuery]);

  const handleSelectNote = async (nextId: string): Promise<void> => {
    if (nextId !== selectedId) {
      await flushPendingSave();
      setIsRenaming(false);
      setSelectedId(nextId);
    }
    if (isMobile) setMobileShowEditor(true);
  };

  const handleContentChange = (nextText: string): void => {
    setContent(nextText);
    if (!selectedId) return;
    dirtyRef.current = { nodeId: selectedId, text: nextText };
    setSaveState('saving');

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      void flushPendingSave();
    }, 400);
  };

  const handleCreateNote = useCallback(async (): Promise<void> => {
    await flushPendingSave();
    try {
      const created = await notesService.createNote({
        title: 'Yangi eslatma',
        content: '# Yangi eslatma\n\n',
      });
      setSelectedId(created.node.id);
      setContent(created.content);
      setMobileShowEditor(true);
      setIsRenaming(false);
      window.setTimeout(() => textareaRef.current?.focus(), 50);
    } catch (err) {
      const norm = normalizeNexusError(err);
      pushNotification({ title: 'Yaratish xatoligi', body: norm.userMessage, level: 'error' });
    }
  }, [flushPendingSave, pushNotification]);

  useEffect(() => {
    if (
      win.launchParams?.action === 'new-note' &&
      win.launchParams.nonce !== handledActionNonceRef.current
    ) {
      handledActionNonceRef.current = win.launchParams.nonce;
      void handleCreateNote();
    }
  }, [win.launchParams?.action, win.launchParams?.nonce, handleCreateNote]);

  const handleTogglePin = async (): Promise<void> => {
    if (!selectedNote) return;
    try {
      await notesService.updateNoteMeta(selectedNote.id, {
        isPinned: !selectedNote.noteMeta?.isPinned,
      });
    } catch (err) {
      const norm = normalizeNexusError(err);
      pushNotification({ title: 'Xatolik', body: norm.userMessage, level: 'error' });
    }
  };

  const handleDeleteNote = (): void => {
    if (!selectedNote) return;
    openConfirmDialog({
      title: 'Eslatmani o‘chirish',
      message: `"${selectedNote.name}" eslatmasi Recycle Bin’ga yuboriladi. Davom etasizmi?`,
      confirmLabel: 'O‘chirish',
      destructive: true,
      onConfirm: async () => {
        try {
          dirtyRef.current = null;
          if (saveTimerRef.current !== null) {
            window.clearTimeout(saveTimerRef.current);
            saveTimerRef.current = null;
          }
          await notesService.deleteNote(selectedNote.id);
          setSelectedId(null);
          setMobileShowEditor(false);
          pushNotification({
            title: 'Eslatma o‘chirildi',
            body: `"${selectedNote.name}" Recycle Bin’ga o‘tkazildi.`,
            level: 'info',
            category: 'files',
          });
        } catch (err) {
          const norm = normalizeNexusError(err);
          pushNotification({ title: 'O‘chirish xatoligi', body: norm.userMessage, level: 'error' });
        }
      },
    });
  };

  const handleCommitRename = async (): Promise<void> => {
    if (!selectedNote) {
      setIsRenaming(false);
      return;
    }
    const trimmed = renameDraft.trim();
    setIsRenaming(false);
    if (!trimmed) return;
    try {
      await notesService.renameNote(selectedNote.id, trimmed);
    } catch (err) {
      const norm = normalizeNexusError(err);
      pushNotification({ title: 'Nomlash xatoligi', body: norm.userMessage, level: 'error' });
    }
  };

  const insertMarkdown = (prefix: string, suffix = '', placeholder = 'matn'): void => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const selected = content.slice(start, end) || placeholder;
    const updated = `${content.slice(0, start)}${prefix}${selected}${suffix}${content.slice(end)}`;
    handleContentChange(updated);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    });
  };

  const showListPane = !isMobile || !mobileShowEditor;
  const showEditorPane = !isMobile || mobileShowEditor;

  const handleNotesKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();

    if (mod && key === 's') {
      e.preventDefault();
      void flushPendingSave();
      return;
    }

    if (e.altKey && !mod && key === 'n') {
      e.preventDefault();
      void handleCreateNote();
      return;
    }

    if (e.target === textareaRef.current && mod && !e.shiftKey) {
      if (key === 'b') {
        e.preventDefault();
        insertMarkdown('**', '**', 'qalin');
      } else if (key === 'i') {
        e.preventDefault();
        insertMarkdown('*', '*', 'kursiv');
      }
    }
  };

  return (
    <div
      data-testid="notes-app"
      onKeyDown={handleNotesKeyDown}
      className="flex h-full w-full overflow-hidden"
      style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
    >
      {/* Notes List Sidebar */}
      {showListPane && (
        <aside
          aria-label="Eslatmalar ro‘yxati"
          className={`flex shrink-0 flex-col border-r ${isMobile ? 'w-full' : 'w-60'}`}
          style={{
            borderColor: 'var(--nx-border-subtle)',
            backgroundColor: 'var(--nx-bg-subtle)',
          }}
        >
          <div className="space-y-2 border-b p-2.5" style={{ borderColor: 'var(--nx-border-subtle)' }}>
            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                data-testid="notes-new-btn"
                onClick={() => void handleCreateNote()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--nx-accent)', color: 'var(--nx-accent-contrast)' }}
              >
                <Plus size={14} />
                <span>Yangi eslatma</span>
              </button>
              <button
                type="button"
                data-testid="notes-open-folder-btn"
                title="Notes papkasini File Manager’da ochish"
                aria-label="Notes papkasini File Manager’da ochish"
                onClick={() => openWindow('file-manager', { folderId: VFS_ROOT_IDS.NOTES })}
                className="flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer"
                style={{
                  borderColor: 'var(--nx-border-subtle)',
                  backgroundColor: 'var(--nx-bg-elevated)',
                  color: 'var(--nx-text-secondary)',
                }}
              >
                <FolderOpen size={14} />
              </button>
            </div>

            <div
              className="flex h-7 items-center gap-1.5 rounded-lg border px-2"
              style={{
                borderColor: 'var(--nx-border-subtle)',
                backgroundColor: 'var(--nx-bg-elevated)',
              }}
            >
              <Search size={12} style={{ color: 'var(--nx-text-muted)' }} aria-hidden="true" />
              <input
                type="text"
                data-testid="notes-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Eslatma qidirish..."
                aria-label="Eslatma qidirish"
                className="w-full bg-transparent text-xs outline-none"
                style={{ color: 'var(--nx-text-primary)' }}
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Tozalash"
                  onClick={() => setSearchQuery('')}
                  className="cursor-pointer"
                  style={{ color: 'var(--nx-text-muted)' }}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
            {filteredNotes.length === 0 ? (
              <p className="p-4 text-center text-xs" style={{ color: 'var(--nx-text-muted)' }}>
                Eslatmalar topilmadi
              </p>
            ) : (
              filteredNotes.map((note) => {
                const active = note.id === selectedId;
                return (
                  <button
                    key={note.id}
                    type="button"
                    data-testid={`notes-item-${note.id}`}
                    data-note-name={note.name}
                    onClick={() => void handleSelectNote(note.id)}
                    className="flex w-full flex-col gap-0.5 rounded-xl px-2.5 py-2 text-left cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--nx-accent-soft)' : 'transparent',
                      boxShadow: active ? 'inset 0 0 0 1px var(--nx-accent)' : 'none',
                    }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-semibold">{note.name.replace(/\.(md|markdown)$/i, '')}</span>
                      {note.noteMeta?.isPinned && (
                        <Pin size={11} style={{ color: 'var(--nx-accent)' }} aria-label="Mahkamlangan" />
                      )}
                    </div>
                    <span className="nx-tabular text-[10px]" style={{ color: 'var(--nx-text-muted)' }}>
                      {formatDateTime(note.updatedAt)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>
      )}

      {/* Editor & Preview Pane */}
      {showEditorPane && (
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {!selectedNote ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
              <p className="text-xs" style={{ color: 'var(--nx-text-muted)' }}>
                Tahrirlash uchun eslatma tanlang yoki yangisini yarating
              </p>
            </div>
          ) : (
            <>
              {/* Note Header */}
              <div
                className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2"
                style={{
                  borderColor: 'var(--nx-border-subtle)',
                  backgroundColor: 'var(--nx-bg-window-header)',
                }}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  {isMobile && (
                    <button
                      type="button"
                      onClick={() => setMobileShowEditor(false)}
                      className="rounded-lg border px-2 py-1 text-[11px] font-medium cursor-pointer"
                      style={{ borderColor: 'var(--nx-border-subtle)' }}
                    >
                      Ro‘yxat
                    </button>
                  )}

                  {isRenaming ? (
                    <input
                      type="text"
                      autoFocus
                      data-testid="notes-rename-input"
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleCommitRename();
                        } else if (e.key === 'Escape') {
                          setIsRenaming(false);
                        }
                      }}
                      onBlur={() => void handleCommitRename()}
                      className="min-w-0 flex-1 rounded border px-2 py-0.5 text-xs font-semibold outline-none"
                      style={{
                        borderColor: 'var(--nx-accent)',
                        backgroundColor: 'var(--nx-bg-elevated)',
                      }}
                    />
                  ) : (
                    <div className="flex min-w-0 items-center gap-1.5">
                      <h2 className="truncate text-xs font-semibold" data-testid="notes-active-title">
                        {selectedNote.name}
                      </h2>
                      <button
                        type="button"
                        data-testid="notes-rename-btn"
                        aria-label="Nomini o‘zgartirish"
                        onClick={() => {
                          setRenameDraft(selectedNote.name.replace(/\.(md|markdown)$/i, ''));
                          setIsRenaming(true);
                        }}
                        className="rounded p-1 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                        style={{ color: 'var(--nx-text-muted)' }}
                      >
                        <Edit3 size={12} />
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    data-testid="notes-save-status"
                    className="text-[10px]"
                    style={{ color: 'var(--nx-text-muted)' }}
                  >
                    {saveState === 'saving'
                      ? 'Saqlanmoqda...'
                      : saveState === 'saved'
                        ? 'Saqlandi'
                        : formatDateTime(selectedNote.updatedAt)}
                  </span>

                  <div
                    className="flex items-center rounded-lg border p-0.5"
                    style={{
                      borderColor: 'var(--nx-border-subtle)',
                      backgroundColor: 'var(--nx-bg-elevated)',
                    }}
                  >
                    {(['edit', 'split', 'preview'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        data-testid={`notes-mode-${m}`}
                        onClick={() => setViewMode(m)}
                        className="rounded px-1.5 py-0.5 text-[10px] font-medium cursor-pointer"
                        style={{
                          backgroundColor: viewMode === m ? 'var(--nx-accent)' : 'transparent',
                          color: viewMode === m ? 'var(--nx-accent-contrast)' : 'var(--nx-text-secondary)',
                        }}
                      >
                        {m === 'edit' ? 'Yozish' : m === 'split' ? 'Ikkalasi' : 'Ko‘rish'}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    aria-label="Mahkamlash"
                    onClick={() => void handleTogglePin()}
                    className="flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer"
                    style={{
                      color: selectedNote.noteMeta?.isPinned ? 'var(--nx-accent)' : 'var(--nx-text-muted)',
                      backgroundColor: selectedNote.noteMeta?.isPinned ? 'var(--nx-accent-soft)' : 'transparent',
                    }}
                  >
                    <Pin size={13} />
                  </button>

                  <button
                    type="button"
                    data-testid="notes-delete-btn"
                    aria-label="Eslatmani o‘chirish"
                    onClick={handleDeleteNote}
                    className="flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer"
                    style={{ color: 'var(--nx-danger)' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {/* Markdown Formatting Bar */}
              {viewMode !== 'preview' && (
                <div
                  className="flex flex-wrap items-center gap-1 border-b px-3 py-1.5"
                  style={{ borderColor: 'var(--nx-border-subtle)' }}
                >
                  <button
                    type="button"
                    title="Qalin (Bold)"
                    onClick={() => insertMarkdown('**', '**', 'qalin')}
                    className="rounded p-1.5 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <Bold size={13} />
                  </button>
                  <button
                    type="button"
                    title="Kursiv (Italic)"
                    onClick={() => insertMarkdown('*', '*', 'kursiv')}
                    className="rounded p-1.5 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <Italic size={13} />
                  </button>
                  <button
                    type="button"
                    title="Sarlavha"
                    onClick={() => insertMarkdown('## ', '', 'Sarlavha')}
                    className="rounded p-1.5 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <Heading size={13} />
                  </button>
                  <button
                    type="button"
                    title="Ro‘yxat"
                    onClick={() => insertMarkdown('- ', '', 'Element')}
                    className="rounded p-1.5 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <List size={13} />
                  </button>
                  <button
                    type="button"
                    title="Kod"
                    onClick={() => insertMarkdown('`', '`', 'kod')}
                    className="rounded p-1.5 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <Code size={13} />
                  </button>
                  <button
                    type="button"
                    title="Havola"
                    onClick={() => insertMarkdown('[', '](https://example.com)', 'havola')}
                    className="rounded p-1.5 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <LinkIcon size={13} />
                  </button>
                  <span className="ml-auto inline-flex items-center gap-1 text-[10px]" style={{ color: 'var(--nx-text-muted)' }}>
                    <Eye size={11} />
                    VFS Markdown (.md)
                  </span>
                </div>
              )}

              {/* Split / Single Workspace */}
              <div className="flex min-h-0 flex-1 overflow-hidden">
                {viewMode !== 'preview' && (
                  <textarea
                    ref={textareaRef}
                    data-testid="notes-editor-textarea"
                    aria-label="Eslatma matni"
                    value={content}
                    onChange={(e) => handleContentChange(e.target.value)}
                    onBlur={() => void flushPendingSave()}
                    placeholder="Markdown formatida yozing..."
                    className={`h-full resize-none bg-transparent p-4 font-mono text-xs leading-relaxed outline-none ${
                      viewMode === 'split' ? 'w-1/2 border-r' : 'w-full'
                    }`}
                    style={{
                      borderColor: 'var(--nx-border-subtle)',
                      color: 'var(--nx-text-primary)',
                    }}
                  />
                )}
                {viewMode !== 'edit' && (
                  <div
                    data-testid="notes-preview-pane"
                    className={`h-full overflow-y-auto p-4 ${viewMode === 'split' ? 'w-1/2' : 'w-full'}`}
                  >
                    <MarkdownRenderer content={content} />
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
