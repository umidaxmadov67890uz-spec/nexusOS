import { useRef, useState, type DragEvent } from 'react';
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  FilePlus,
  FolderPlus,
  LayoutGrid,
  List,
  PanelLeft,
  Search,
  Upload,
  X,
} from 'lucide-react';
import type { VfsNode } from '@/core/types/vfs.types';
import type { FileSortField, FileSortOrder, FileViewMode } from './types';
import { VFS_DRAG_MIME } from './types';

interface FileManagerToolbarProps {
  breadcrumbs: VfsNode[];
  canGoBack: boolean;
  canGoForward: boolean;
  searchQuery: string;
  searchAllFolders: boolean;
  viewMode: FileViewMode;
  sortField: FileSortField;
  sortOrder: FileSortOrder;
  showSidebarToggle?: boolean;
  onToggleSidebar?: () => void;
  onGoBack: () => void;
  onGoForward: () => void;
  onNavigateFolder: (folderId: string) => void;
  onDropNodesToFolder: (nodeIds: string[], targetFolderId: string) => void;
  onSearchChange: (q: string) => void;
  onToggleSearchAll: () => void;
  onViewModeChange: (mode: FileViewMode) => void;
  onSortFieldChange: (field: FileSortField) => void;
  onToggleSortOrder: () => void;
  onNewFolder: () => void;
  onNewFile: () => void;
  onImportFiles: (files: File[]) => void;
}

export function FileManagerToolbar({
  breadcrumbs,
  canGoBack,
  canGoForward,
  searchQuery,
  searchAllFolders,
  viewMode,
  sortField,
  sortOrder,
  showSidebarToggle,
  onToggleSidebar,
  onGoBack,
  onGoForward,
  onNavigateFolder,
  onDropNodesToFolder,
  onSearchChange,
  onToggleSearchAll,
  onViewModeChange,
  onSortFieldChange,
  onToggleSortOrder,
  onNewFolder,
  onNewFile,
  onImportFiles,
}: FileManagerToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dropBreadcrumbId, setDropBreadcrumbId] = useState<string | null>(null);

  const handleBreadcrumbDragOver = (e: DragEvent<HTMLButtonElement>, folderId: string): void => {
    if (!e.dataTransfer.types.includes(VFS_DRAG_MIME)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDropBreadcrumbId(folderId);
  };

  const handleBreadcrumbDrop = (e: DragEvent<HTMLButtonElement>, folderId: string): void => {
    e.preventDefault();
    setDropBreadcrumbId(null);
    const raw = e.dataTransfer.getData(VFS_DRAG_MIME);
    if (!raw) return;
    try {
      const ids = JSON.parse(raw) as unknown;
      if (Array.isArray(ids) && ids.every((id) => typeof id === 'string')) {
        onDropNodesToFolder(ids, folderId);
      }
    } catch {
      // Ignore
    }
  };

  return (
    <div
      className="flex flex-col gap-2 border-b px-3 py-2"
      style={{
        borderColor: 'var(--nx-border-subtle)',
        backgroundColor: 'var(--nx-bg-window-header)',
      }}
    >
      {/* Top Row: Nav, Breadcrumbs, Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {showSidebarToggle && onToggleSidebar && (
            <button
              type="button"
              aria-label="Yon panelni almashtirish"
              onClick={onToggleSidebar}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
              style={{ color: 'var(--nx-text-secondary)' }}
            >
              <PanelLeft size={15} />
            </button>
          )}

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              aria-label="Orqaga"
              data-testid="fm-back-btn"
              disabled={!canGoBack}
              onClick={onGoBack}
              className="flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:bg-black/5 dark:hover:bg-white/10"
              style={{ color: 'var(--nx-text-primary)' }}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              aria-label="Oldinga"
              data-testid="fm-forward-btn"
              disabled={!canGoForward}
              onClick={onGoForward}
              className="flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:bg-black/5 dark:hover:bg-white/10"
              style={{ color: 'var(--nx-text-primary)' }}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Breadcrumb navigation */}
          <nav
            aria-label="Joylashuv yo‘li"
            data-testid="fm-breadcrumbs"
            className="flex min-w-0 items-center gap-1 overflow-x-auto rounded-lg px-2 py-1 text-xs"
            style={{ backgroundColor: 'var(--nx-bg-subtle)' }}
          >
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <div key={crumb.id} className="flex shrink-0 items-center gap-1">
                  {idx > 0 && (
                    <span aria-hidden="true" style={{ color: 'var(--nx-text-muted)' }}>
                      /
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigateFolder(crumb.id)}
                    onDragOver={(e) => handleBreadcrumbDragOver(e, crumb.id)}
                    onDragLeave={() => setDropBreadcrumbId((prev) => (prev === crumb.id ? null : prev))}
                    onDrop={(e) => handleBreadcrumbDrop(e, crumb.id)}
                    className={`rounded px-1.5 py-0.5 cursor-pointer transition-colors ${
                      isLast ? 'font-semibold' : 'font-medium hover:underline'
                    }`}
                    style={{
                      color: isLast ? 'var(--nx-text-primary)' : 'var(--nx-text-secondary)',
                      backgroundColor:
                        dropBreadcrumbId === crumb.id ? 'var(--nx-accent-soft)' : 'transparent',
                    }}
                  >
                    {crumb.name}
                  </button>
                </div>
              );
            })}
          </nav>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="fm-new-folder-btn"
            onClick={onNewFolder}
            title="Yangi papka"
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/10"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              backgroundColor: 'var(--nx-bg-elevated)',
              color: 'var(--nx-text-primary)',
            }}
          >
            <FolderPlus size={14} style={{ color: 'var(--nx-accent)' }} aria-hidden="true" />
            <span className="hidden sm:inline">Yangi papka</span>
          </button>

          <button
            type="button"
            data-testid="fm-new-file-btn"
            onClick={onNewFile}
            title="Yangi matnli fayl"
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/10"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              backgroundColor: 'var(--nx-bg-elevated)',
              color: 'var(--nx-text-primary)',
            }}
          >
            <FilePlus size={14} style={{ color: '#d97706' }} aria-hidden="true" />
            <span className="hidden sm:inline">Yangi fayl</span>
          </button>

          <button
            type="button"
            data-testid="fm-import-btn"
            onClick={() => fileInputRef.current?.click()}
            title="Kompyuterdan fayl import qilish"
            className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--nx-accent)',
              color: 'var(--nx-accent-contrast)',
            }}
          >
            <Upload size={13} aria-hidden="true" />
            <span className="hidden sm:inline">Import</span>
          </button>

          <input
            ref={fileInputRef}
            data-testid="fm-import-input"
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = e.target.files ? Array.from(e.target.files) : [];
              if (files.length > 0) {
                onImportFiles(files);
              }
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Bottom Row: Search, Sort, View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-[180px] flex-1 items-center gap-1.5">
          <div
            className="flex h-7 flex-1 items-center gap-1.5 rounded-lg border px-2"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              backgroundColor: 'var(--nx-bg-elevated)',
            }}
          >
            <Search size={13} style={{ color: 'var(--nx-text-muted)' }} aria-hidden="true" />
            <input
              type="text"
              data-testid="fm-search-input"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Fayl yoki papka qidirish..."
              aria-label="Fayl yoki papka qidirish"
              className="w-full bg-transparent text-xs outline-none"
              style={{ color: 'var(--nx-text-primary)' }}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Qidiruvni tozalash"
                onClick={() => onSearchChange('')}
                className="cursor-pointer"
                style={{ color: 'var(--nx-text-muted)' }}
              >
                <X size={12} />
              </button>
            )}
          </div>

          {searchQuery.trim().length > 0 && (
            <button
              type="button"
              onClick={onToggleSearchAll}
              className="h-7 shrink-0 rounded-lg border px-2 text-[11px] font-medium cursor-pointer"
              style={{
                borderColor: searchAllFolders ? 'var(--nx-accent)' : 'var(--nx-border-subtle)',
                backgroundColor: searchAllFolders ? 'var(--nx-accent-soft)' : 'var(--nx-bg-elevated)',
                color: searchAllFolders ? 'var(--nx-accent)' : 'var(--nx-text-secondary)',
              }}
            >
              Barcha papkalar
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-1">
            <select
              aria-label="Tartiblash turi"
              data-testid="fm-sort-select"
              value={sortField}
              onChange={(e) => onSortFieldChange(e.target.value as FileSortField)}
              className="h-7 rounded-lg border px-2 text-xs outline-none cursor-pointer"
              style={{
                borderColor: 'var(--nx-border-subtle)',
                backgroundColor: 'var(--nx-bg-elevated)',
                color: 'var(--nx-text-primary)',
              }}
            >
              <option value="name">Nomi</option>
              <option value="kind">Turi</option>
              <option value="updatedAt">Sana</option>
              <option value="size">Hajmi</option>
            </select>
            <button
              type="button"
              aria-label={sortOrder === 'asc' ? 'O‘sish tartibida' : 'Kamayish tartibida'}
              onClick={onToggleSortOrder}
              title={sortOrder === 'asc' ? 'O‘sish (A-Z)' : 'Kamayish (Z-A)'}
              className="flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer"
              style={{
                borderColor: 'var(--nx-border-subtle)',
                backgroundColor: 'var(--nx-bg-elevated)',
                color: 'var(--nx-text-secondary)',
              }}
            >
              <ArrowDownUp size={13} />
            </button>
          </div>

          <div
            role="group"
            aria-label="Ko‘rinish rejimi"
            className="flex items-center rounded-lg border p-0.5"
            style={{
              borderColor: 'var(--nx-border-subtle)',
              backgroundColor: 'var(--nx-bg-elevated)',
            }}
          >
            <button
              type="button"
              data-testid="fm-view-grid"
              aria-label="Katak ko‘rinishi"
              aria-pressed={viewMode === 'grid'}
              onClick={() => onViewModeChange('grid')}
              className="flex h-6 w-6 items-center justify-center rounded-md cursor-pointer"
              style={{
                backgroundColor: viewMode === 'grid' ? 'var(--nx-accent)' : 'transparent',
                color: viewMode === 'grid' ? 'var(--nx-accent-contrast)' : 'var(--nx-text-secondary)',
              }}
            >
              <LayoutGrid size={13} />
            </button>
            <button
              type="button"
              data-testid="fm-view-list"
              aria-label="Ro‘yxat ko‘rinishi"
              aria-pressed={viewMode === 'list'}
              onClick={() => onViewModeChange('list')}
              className="flex h-6 w-6 items-center justify-center rounded-md cursor-pointer"
              style={{
                backgroundColor: viewMode === 'list' ? 'var(--nx-accent)' : 'transparent',
                color: viewMode === 'list' ? 'var(--nx-accent-contrast)' : 'var(--nx-text-secondary)',
              }}
            >
              <List size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
