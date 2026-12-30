import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent } from 'react';
import { liveQuery } from 'dexie';
import { Copy, Download, Scissors, Trash2, Upload } from 'lucide-react';
import type { WindowState } from '@/core/types/window.types';
import type { VfsNode } from '@/core/types/vfs.types';
import { nexusDb } from '@/core/storage/db';
import { VFS_ROOT_IDS, seedDatabase } from '@/core/storage/seed';
import { vfsService } from '@/core/storage/vfsService';
import { openVfsNode } from '@/core/kernel/fileOpener';
import { normalizeNexusError } from '@/core/errors/nexusError';
import { useViewportMode } from '@/core/kernel/responsiveHook';
import { formatBytes, triggerBlobDownload } from '@/core/utils/formatters';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { useWindowStore } from '@/stores/useWindowStore';
import { useNotificationStore } from '@/stores/useNotificationStore';
import { useClipboardStore } from '@/stores/useClipboardStore';
import { FileManagerSidebar } from './FileManagerSidebar';
import { FileManagerToolbar } from './FileManagerToolbar';
import { FileManagerView } from './FileManagerView';
import { CreateNodeModal } from './CreateNodeModal';
import { FilePreviewModal } from './FilePreviewModal';
import { FileInfoModal } from './FileInfoModal';
import type { FileSortField, FileSortOrder, FileViewMode } from './types';

interface FileManagerAppProps {
  win: WindowState;
}

export function FileManagerApp({ win }: FileManagerAppProps) {
  const viewportMode = useViewportMode();
  const isMobile = viewportMode === 'mobile';
  const containerRef = useRef<HTMLDivElement>(null);

  const initialFolderId = win.launchParams?.folderId ?? VFS_ROOT_IDS.DOCUMENTS;
  const [history, setHistory] = useState<string[]>([initialFolderId]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const currentFolderId = history[historyIndex] ?? VFS_ROOT_IDS.DOCUMENTS;

  const [folderNodes, setFolderNodes] = useState<VfsNode[]>([]);
  const [allActiveNodes, setAllActiveNodes] = useState<VfsNode[]>([]);
  const [breadcrumbs, setBreadcrumbs] = useState<VfsNode[]>([]);
  const [refreshTick, setRefreshTick] = useState(0);

  const [viewMode, setViewMode] = useState<FileViewMode>('grid');
  const [sortField, setSortField] = useState<FileSortField>('name');
  const [sortOrder, setSortOrder] = useState<FileSortOrder>('asc');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchAllFolders, setSearchAllFolders] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(!isMobile);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [anchorIndex, setAnchorIndex] = useState<number | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);

  const [createModalKind, setCreateModalKind] = useState<'folder' | 'file' | null>(null);
  const [previewNode, setPreviewNode] = useState<VfsNode | null>(null);
  const [infoNode, setInfoNode] = useState<VfsNode | null>(null);
  const [isDraggingExternal, setIsDraggingExternal] = useState(false);

  const openContextMenu = useDesktopStore((s) => s.openContextMenu);
  const openWindow = useWindowStore((s) => s.openWindow);
  const pushNotification = useNotificationStore((s) => s.pushNotification);
  const clipboard = useClipboardStore((s) => s.clipboard);
  const setClipboard = useClipboardStore((s) => s.setClipboard);
  const clearClipboard = useClipboardStore((s) => s.clearClipboard);

  // Sync launchParams folderId / nodeId when launched externally
  useEffect(() => {
    if (win.launchParams?.folderId && win.launchParams.folderId !== currentFolderId) {
      setHistory((prev) => [...prev.slice(0, historyIndex + 1), win.launchParams!.folderId!]);
      setHistoryIndex((idx) => idx + 1);
    }
    if (win.launchParams?.nodeId) {
      void vfsService.getNode(win.launchParams.nodeId).then((node) => {
        if (!node || node.isTrashed) return;
        setSelectedIds([node.id]);
        if (node.kind === 'file') {
          setPreviewNode(node);
        }
      });
    }
    // Only react to launchParams changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.launchParams?.folderId, win.launchParams?.nodeId]);

  // Subscribe to current folder via Dexie liveQuery
  useEffect(() => {
    let cancelled = false;
    let sub: { unsubscribe: () => void } | null = null;

    void seedDatabase()
      .then(() => {
        if (cancelled) return;
        sub = liveQuery(async () => {
          const [children, crumbs] = await Promise.all([
            vfsService.listFolder(currentFolderId),
            vfsService.getBreadcrumbs(currentFolderId),
          ]);
          return { children, crumbs };
        }).subscribe({
          next: ({ children, crumbs }) => {
            setFolderNodes(children);
            setBreadcrumbs(crumbs);
            setSelectedIds((prev) => prev.filter((id) => children.some((c) => c.id === id)));
          },
          error: (err) => {
            const norm = normalizeNexusError(err);
            pushNotification({ title: 'File Manager xatoligi', body: norm.userMessage, level: 'error' });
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
  }, [currentFolderId, refreshTick, pushNotification]);

  // Subscribe to all active nodes only when global search is toggled on
  useEffect(() => {
    if (!searchAllFolders || !searchQuery.trim()) {
      setAllActiveNodes([]);
      return;
    }
    const sub = liveQuery(() => nexusDb.vfsNodes.filter((n) => !n.isTrashed).toArray()).subscribe({
      next: (nodes) => setAllActiveNodes(nodes),
    });
    return () => sub.unsubscribe();
  }, [searchAllFolders, searchQuery]);

  const navigateToFolder = useCallback(
    (folderId: string) => {
      if (folderId === currentFolderId) return;
      setHistory((prev) => [...prev.slice(0, historyIndex + 1), folderId]);
      setHistoryIndex((idx) => idx + 1);
      setSelectedIds([]);
      setAnchorIndex(null);
      setRenamingId(null);
      setSearchQuery('');
      setSearchAllFolders(false);
    },
    [currentFolderId, historyIndex]
  );

  const canGoBack = historyIndex > 0;
  const canGoForward = historyIndex < history.length - 1;

  const goBack = useCallback(() => {
    if (!canGoBack) return;
    setHistoryIndex((i) => i - 1);
    setSelectedIds([]);
    setRenamingId(null);
  }, [canGoBack]);

  const goForward = useCallback(() => {
    if (!canGoForward) return;
    setHistoryIndex((i) => i + 1);
    setSelectedIds([]);
    setRenamingId(null);
  }, [canGoForward]);

  const displayedNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base =
      q && searchAllFolders
        ? allActiveNodes.filter((n) => n.parentId !== null && n.name.toLowerCase().includes(q))
        : q
          ? folderNodes.filter((n) => n.name.toLowerCase().includes(q))
          : folderNodes;

    return [...base].sort((a, b) => {
      if (a.kind !== b.kind && sortField !== 'kind') {
        return a.kind === 'folder' ? -1 : 1;
      }
      let cmp = 0;
      if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else if (sortField === 'kind') {
        const typeA = a.kind === 'folder' ? '0-folder' : `1-${a.extension}`;
        const typeB = b.kind === 'folder' ? '0-folder' : `1-${b.extension}`;
        cmp = typeA.localeCompare(typeB) || a.name.localeCompare(b.name);
      } else if (sortField === 'updatedAt') {
        cmp = a.updatedAt - b.updatedAt;
      } else if (sortField === 'size') {
        cmp = a.size - b.size;
      }
      return sortOrder === 'asc' ? cmp : -cmp;
    });
  }, [folderNodes, allActiveNodes, searchQuery, searchAllFolders, sortField, sortOrder]);

  const cutNodeIds = useMemo(
    () => new Set(clipboard?.mode === 'cut' ? clipboard.nodeIds : []),
    [clipboard]
  );

  const selectedNodes = useMemo(
    () => displayedNodes.filter((n) => selectedIds.includes(n.id)),
    [displayedNodes, selectedIds]
  );

  const totalSelectedSize = useMemo(
    () => selectedNodes.reduce((sum, n) => sum + (n.kind === 'file' ? n.size : 0), 0),
    [selectedNodes]
  );

  const handleCopy = useCallback(
    (ids: string[]) => {
      const validIds = ids.filter((id) => {
        const node = displayedNodes.find((n) => n.id === id);
        return node && !node.isSystem;
      });
      if (validIds.length === 0) return;
      setClipboard({ mode: 'copy', nodeIds: validIds, sourceFolderId: currentFolderId });
      pushNotification({
        title: 'Nusxalandi',
        body: `${validIds.length} ta element buferga nusxalandi.`,
        level: 'info',
        persist: false,
      });
    },
    [displayedNodes, currentFolderId, setClipboard, pushNotification]
  );

  const handleCut = useCallback(
    (ids: string[]) => {
      const validIds = ids.filter((id) => {
        const node = displayedNodes.find((n) => n.id === id);
        return node && !node.isSystem;
      });
      if (validIds.length === 0) return;
      setClipboard({ mode: 'cut', nodeIds: validIds, sourceFolderId: currentFolderId });
      pushNotification({
        title: 'Kesildi',
        body: `${validIds.length} ta element ko‘chirishga tayyor.`,
        level: 'info',
        persist: false,
      });
    },
    [displayedNodes, currentFolderId, setClipboard, pushNotification]
  );

  const handlePaste = useCallback(
    async (targetFolderId = currentFolderId) => {
      if (!clipboard || clipboard.nodeIds.length === 0) return;
      try {
        if (clipboard.mode === 'copy') {
          const created = await vfsService.copyNodes(clipboard.nodeIds, targetFolderId);
          pushNotification({
            title: 'Joylashtirildi',
            body: `${created.length} ta element nusxalandi.`,
            level: 'success',
            persist: false,
          });
        } else {
          const moved = await vfsService.moveNodes(clipboard.nodeIds, targetFolderId, 'rename');
          clearClipboard();
          pushNotification({
            title: 'Ko‘chirildi',
            body: `${moved.length} ta element ko‘chirildi.`,
            level: 'success',
            persist: false,
          });
        }
      } catch (err) {
        const norm = normalizeNexusError(err);
        pushNotification({ title: 'Joylashtirish xatoligi', body: norm.userMessage, level: 'error' });
      }
    },
    [clipboard, currentFolderId, clearClipboard, pushNotification]
  );

  const handleMoveToTrash = useCallback(
    async (ids: string[]) => {
      if (ids.length === 0) return;
      try {
        const trashed = await vfsService.moveToTrash(ids);
        setSelectedIds([]);
        if (trashed.length > 0) {
          pushNotification({
            title: 'Recycle Bin’ga yuborildi',
            body: `${trashed.filter((n) => !n.trashedByAncestor).length} ta element savatga o‘tkazildi.`,
            level: 'info',
            persist: false,
          });
        }
      } catch (err) {
        const norm = normalizeNexusError(err);
        pushNotification({ title: 'O‘chirish xatoligi', body: norm.userMessage, level: 'error' });
      }
    },
    [pushNotification]
  );

  const handleDownloadNodes = useCallback(
    async (nodes: VfsNode[]) => {
      const files = nodes.filter((n) => n.kind === 'file');
      if (files.length === 0) return;
      try {
        for (const file of files) {
          const exported = await vfsService.exportFile(file.id);
          triggerBlobDownload(exported.blob, exported.filename);
        }
      } catch (err) {
        const norm = normalizeNexusError(err);
        pushNotification({ title: 'Yuklab olish xatoligi', body: norm.userMessage, level: 'error' });
      }
    },
    [pushNotification]
  );

  const handleDropNodesToFolder = useCallback(
    async (nodeIds: string[], targetFolderId: string) => {
      if (nodeIds.length === 0) return;
      try {
        const moved = await vfsService.moveNodes(nodeIds, targetFolderId, 'rename');
        setSelectedIds([]);
        pushNotification({
          title: 'Ko‘chirildi',
          body: `${moved.length} ta element ko‘chirildi.`,
          level: 'success',
          persist: false,
        });
      } catch (err) {
        const norm = normalizeNexusError(err);
        pushNotification({ title: 'Ko‘chirish xatoligi', body: norm.userMessage, level: 'error' });
      }
    },
    [pushNotification]
  );

  const handleImportFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      try {
        const imported = await vfsService.importFiles(currentFolderId, files);
        pushNotification({
          title: 'Import yakunlandi',
          body: `${imported.length} ta fayl saqlandi.`,
          level: 'success',
        });
      } catch (err) {
        const norm = normalizeNexusError(err);
        pushNotification({ title: 'Import xatoligi', body: norm.userMessage, level: 'error' });
      }
    },
    [currentFolderId, pushNotification]
  );

  const handleItemClick = (node: VfsNode, index: number, e: MouseEvent): void => {
    if (e.shiftKey && anchorIndex !== null) {
      const start = Math.min(anchorIndex, index);
      const end = Math.max(anchorIndex, index);
      const rangeIds = displayedNodes.slice(start, end + 1).map((n) => n.id);
      setSelectedIds(rangeIds);
      return;
    }
    if (e.ctrlKey || e.metaKey) {
      setSelectedIds((prev) =>
        prev.includes(node.id) ? prev.filter((id) => id !== node.id) : [...prev, node.id]
      );
      setAnchorIndex(index);
      return;
    }
    setSelectedIds([node.id]);
    setAnchorIndex(index);
  };

  const handleOpenNode = (node: VfsNode): void => {
    openVfsNode(node, {
      onOpenFolder: navigateToFolder,
      onPreviewFile: setPreviewNode,
    });
  };

  const handleItemContextMenu = (node: VfsNode, x: number, y: number): void => {
    const activeSelection = selectedIds.includes(node.id) ? selectedIds : [node.id];
    if (!selectedIds.includes(node.id)) {
      setSelectedIds([node.id]);
    }
    const targetPasteFolder = node.kind === 'folder' ? node.id : currentFolderId;
    const isProtected = node.isSystem;

    openContextMenu({
      x,
      y,
      ariaLabel: `${node.name} amallari`,
      items: [
        {
          id: 'fm-ctx-open',
          label: 'Ochish',
          onSelect: () => handleOpenNode(node),
        },
        {
          id: 'fm-ctx-preview',
          label: 'Ko‘rish (Preview)',
          disabled: node.kind === 'folder',
          onSelect: () => setPreviewNode(node),
        },
        {
          id: 'fm-ctx-rename',
          label: 'Qayta nomlash',
          shortcutHint: 'F2',
          dividerBefore: true,
          disabled: isProtected || activeSelection.length > 1,
          onSelect: () => setRenamingId(node.id),
        },
        {
          id: 'fm-ctx-copy',
          label: 'Nusxalash',
          shortcutHint: 'Ctrl+C',
          disabled: isProtected,
          onSelect: () => handleCopy(activeSelection),
        },
        {
          id: 'fm-ctx-cut',
          label: 'Kesish',
          shortcutHint: 'Ctrl+X',
          disabled: isProtected,
          onSelect: () => handleCut(activeSelection),
        },
        {
          id: 'fm-ctx-paste',
          label: 'Joylashtirish',
          shortcutHint: 'Ctrl+V',
          disabled: !clipboard || clipboard.nodeIds.length === 0,
          onSelect: () => void handlePaste(targetPasteFolder),
        },
        {
          id: 'fm-ctx-download',
          label: 'Yuklab olish',
          dividerBefore: true,
          disabled: node.kind === 'folder',
          onSelect: () => void handleDownloadNodes(selectedNodes.length ? selectedNodes : [node]),
        },
        {
          id: 'fm-ctx-info',
          label: 'Ma’lumot (Get Info)',
          onSelect: () => setInfoNode(node),
        },
        {
          id: 'fm-ctx-trash',
          label: 'Recycle Bin’ga yuborish',
          destructive: true,
          dividerBefore: true,
          disabled: isProtected,
          onSelect: () => void handleMoveToTrash(activeSelection),
        },
      ],
    });
  };

  const handleEmptyContextMenu = (x: number, y: number): void => {
    openContextMenu({
      x,
      y,
      ariaLabel: 'Papka menyusi',
      items: [
        {
          id: 'fm-empty-new-folder',
          label: 'Yangi papka',
          onSelect: () => setCreateModalKind('folder'),
        },
        {
          id: 'fm-empty-new-file',
          label: 'Yangi matnli fayl',
          onSelect: () => setCreateModalKind('file'),
        },
        {
          id: 'fm-empty-paste',
          label: 'Joylashtirish',
          shortcutHint: 'Ctrl+V',
          dividerBefore: true,
          disabled: !clipboard || clipboard.nodeIds.length === 0,
          onSelect: () => void handlePaste(currentFolderId),
        },
        {
          id: 'fm-empty-select-all',
          label: 'Barchasini tanlash',
          shortcutHint: 'Ctrl+A',
          disabled: displayedNodes.length === 0,
          onSelect: () => setSelectedIds(displayedNodes.map((n) => n.id)),
        },
        {
          id: 'fm-empty-refresh',
          label: 'Yangilash',
          dividerBefore: true,
          onSelect: () => setRefreshTick((t) => t + 1),
        },
      ],
    });
  };

  const handleCommitRename = async (nodeId: string, newName: string): Promise<void> => {
    setRenamingId(null);
    const trimmed = newName.trim();
    const original = displayedNodes.find((n) => n.id === nodeId);
    if (!trimmed || (original && trimmed === original.name)) return;
    try {
      await vfsService.renameNode(nodeId, trimmed);
    } catch (err) {
      const norm = normalizeNexusError(err);
      pushNotification({ title: 'Nomlash xatoligi', body: norm.userMessage, level: 'error' });
    }
  };

  // File Manager keyboard shortcuts (Copy, Cut, Paste, Select All, Rename, Delete)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    const target = e.target as HTMLElement;
    if (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.isContentEditable
    ) {
      return;
    }

    const ctrlOrMeta = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();

    if (ctrlOrMeta && key === 'a') {
      e.preventDefault();
      setSelectedIds(displayedNodes.map((n) => n.id));
    } else if (ctrlOrMeta && key === 'c' && selectedIds.length > 0) {
      e.preventDefault();
      handleCopy(selectedIds);
    } else if (ctrlOrMeta && key === 'x' && selectedIds.length > 0) {
      e.preventDefault();
      handleCut(selectedIds);
    } else if (ctrlOrMeta && key === 'v' && clipboard) {
      e.preventDefault();
      void handlePaste(currentFolderId);
    } else if (e.key === 'F2' && selectedIds.length === 1) {
      const single = displayedNodes.find((n) => n.id === selectedIds[0]);
      if (single && !single.isSystem) {
        e.preventDefault();
        setRenamingId(single.id);
      }
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
      e.preventDefault();
      void handleMoveToTrash(selectedIds);
    } else if (e.altKey && e.shiftKey && key === 'n') {
      e.preventDefault();
      setCreateModalKind('folder');
    } else if (e.key === 'Escape') {
      setSelectedIds([]);
      setRenamingId(null);
    }
  };

  const handleExternalDragOver = (e: DragEvent<HTMLDivElement>): void => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!isDraggingExternal) setIsDraggingExternal(true);
    }
  };

  const handleExternalDrop = (e: DragEvent<HTMLDivElement>): void => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    setIsDraggingExternal(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      void handleImportFiles(files);
    }
  };

  const pathLabel = `/${breadcrumbs.map((b) => b.name).join('/')}`;

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      data-testid="file-manager-app"
      onKeyDown={handleKeyDown}
      onDragOver={handleExternalDragOver}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingExternal(false);
      }}
      onDrop={handleExternalDrop}
      className="relative flex h-full w-full flex-col overflow-hidden outline-none"
      style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
    >
      <FileManagerToolbar
        breadcrumbs={breadcrumbs}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        searchQuery={searchQuery}
        searchAllFolders={searchAllFolders}
        viewMode={viewMode}
        sortField={sortField}
        sortOrder={sortOrder}
        showSidebarToggle={!isMobile}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onGoBack={goBack}
        onGoForward={goForward}
        onNavigateFolder={navigateToFolder}
        onDropNodesToFolder={(ids, folderId) => void handleDropNodesToFolder(ids, folderId)}
        onSearchChange={setSearchQuery}
        onToggleSearchAll={() => setSearchAllFolders((v) => !v)}
        onViewModeChange={setViewMode}
        onSortFieldChange={setSortField}
        onToggleSortOrder={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
        onNewFolder={() => setCreateModalKind('folder')}
        onNewFile={() => setCreateModalKind('file')}
        onImportFiles={(files) => void handleImportFiles(files)}
      />

      {/* Mobile Compact Sidebar */}
      {isMobile && (
        <FileManagerSidebar
          compact
          currentFolderId={currentFolderId}
          onSelectFolder={navigateToFolder}
          onDropNodesToFolder={(ids, folderId) => void handleDropNodesToFolder(ids, folderId)}
          onOpenRecycleBin={() => openWindow('recycle-bin')}
        />
      )}

      {/* Multi-select Bulk Actions Bar */}
      {selectedIds.length > 0 && (
        <div
          data-testid="fm-selection-bar"
          className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5 text-xs"
          style={{
            borderColor: 'var(--nx-border-subtle)',
            backgroundColor: 'var(--nx-accent-soft)',
          }}
        >
          <span className="font-medium">
            {selectedIds.length} ta tanlandi
            {totalSelectedSize > 0 ? ` (${formatBytes(totalSelectedSize)})` : ''}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="fm-bulk-copy"
              onClick={() => handleCopy(selectedIds)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
            >
              <Copy size={12} />
              Nusxalash
            </button>
            <button
              type="button"
              data-testid="fm-bulk-cut"
              onClick={() => handleCut(selectedIds)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
            >
              <Scissors size={12} />
              Kesish
            </button>
            {selectedNodes.some((n) => n.kind === 'file') && (
              <button
                type="button"
                data-testid="fm-bulk-download"
                onClick={() => void handleDownloadNodes(selectedNodes)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
              >
                <Download size={12} />
                Yuklab olish
              </button>
            )}
            <button
              type="button"
              data-testid="fm-bulk-trash"
              onClick={() => void handleMoveToTrash(selectedIds)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-white cursor-pointer"
              style={{ backgroundColor: 'var(--nx-danger)' }}
            >
              <Trash2 size={12} />
              O‘chirish
            </button>
          </div>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {!isMobile && sidebarOpen && (
          <FileManagerSidebar
            currentFolderId={currentFolderId}
            onSelectFolder={navigateToFolder}
            onDropNodesToFolder={(ids, folderId) => void handleDropNodesToFolder(ids, folderId)}
            onOpenRecycleBin={() => openWindow('recycle-bin')}
          />
        )}

        <div className="min-w-0 flex-1 overflow-hidden">
          <FileManagerView
            nodes={displayedNodes}
            viewMode={viewMode}
            selectedIds={selectedIds}
            cutNodeIds={cutNodeIds}
            renamingId={renamingId}
            isMobile={isMobile}
            onItemClick={handleItemClick}
            onItemDoubleClick={handleOpenNode}
            onItemContextMenu={handleItemContextMenu}
            onEmptyContextMenu={handleEmptyContextMenu}
            onEmptyClick={() => {
              setSelectedIds([]);
              setRenamingId(null);
            }}
            onCommitRename={(id, name) => void handleCommitRename(id, name)}
            onCancelRename={() => setRenamingId(null)}
            onDropNodesToFolder={(ids, folderId) => void handleDropNodesToFolder(ids, folderId)}
          />
        </div>
      </div>

      {/* Status Bar */}
      <footer
        data-testid="fm-status-bar"
        className="flex items-center justify-between gap-2 border-t px-3 py-1.5 text-[11px]"
        style={{
          borderColor: 'var(--nx-border-subtle)',
          backgroundColor: 'var(--nx-bg-window-header)',
          color: 'var(--nx-text-muted)',
        }}
      >
        <div className="flex items-center gap-3 truncate">
          <span className="nx-tabular">{displayedNodes.length} ta element</span>
          <span className="hidden sm:inline truncate">{pathLabel}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {clipboard && (
            <button
              type="button"
              data-testid="fm-status-paste-btn"
              onClick={() => void handlePaste(currentFolderId)}
              className="rounded px-1.5 py-0.5 text-[11px] font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--nx-accent-soft)', color: 'var(--nx-accent)' }}
            >
              Joylashtirish ({clipboard.nodeIds.length})
            </button>
          )}
        </div>
      </footer>

      {/* External File Drag Overlay */}
      {isDraggingExternal && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 z-40 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed"
          style={{
            backgroundColor: 'var(--nx-bg-shell)',
            borderColor: 'var(--nx-accent)',
          }}
        >
          <Upload size={28} style={{ color: 'var(--nx-accent)' }} />
          <span className="text-sm font-semibold">Fayllarni joriy papkaga import qilish</span>
        </div>
      )}

      {/* Modals */}
      {createModalKind && (
        <CreateNodeModal
          kind={createModalKind}
          onCancel={() => setCreateModalKind(null)}
          onSubmit={async (name, initialContent) => {
            if (createModalKind === 'folder') {
              await vfsService.createFolder({
                parentId: currentFolderId,
                name,
                conflictStrategy: 'throw',
              });
            } else {
              await vfsService.createFile({
                parentId: currentFolderId,
                name,
                content: initialContent ?? '',
                conflictStrategy: 'throw',
              });
            }
            setCreateModalKind(null);
          }}
        />
      )}

      {previewNode && (
        <FilePreviewModal node={previewNode} onClose={() => setPreviewNode(null)} />
      )}

      {infoNode && (
        <FileInfoModal
          node={infoNode}
          pathLabel={pathLabel}
          onClose={() => setInfoNode(null)}
        />
      )}
    </div>
  );
}
