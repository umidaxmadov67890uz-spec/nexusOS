import {
  File,
  FileAudio,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Folder,
} from 'lucide-react';
import type { VfsNode } from '@/core/types/vfs.types';
import { getPreviewKind } from '@/core/storage/vfsService';

interface FileNodeIconProps {
  node: VfsNode;
  size?: 'sm' | 'md' | 'lg';
}

export function FileNodeIcon({ node, size = 'md' }: FileNodeIconProps) {
  const dims =
    size === 'sm'
      ? { box: 'h-7 w-7 rounded-lg', icon: 15 }
      : size === 'lg'
        ? { box: 'h-14 w-14 rounded-2xl', icon: 28 }
        : { box: 'h-11 w-11 rounded-xl', icon: 22 };

  if (node.kind === 'folder') {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center justify-center shadow-sm ${dims.box}`}
        style={{
          background: 'linear-gradient(155deg, #3b82f6, #2563eb)',
          color: '#ffffff',
        }}
      >
        <Folder size={dims.icon} />
      </span>
    );
  }

  const ext = node.extension.toLowerCase();
  const preview = getPreviewKind(node);

  const { Icon, color } = (() => {
    if (ext === 'json' || ext === 'html' || ext === 'xml' || ext === 'yaml' || ext === 'yml') {
      return { Icon: FileCode2, color: '#8b5cf6' };
    }
    if (ext === 'csv') {
      return { Icon: FileSpreadsheet, color: '#16a34a' };
    }
    switch (preview) {
      case 'markdown':
      case 'text':
        return { Icon: FileText, color: '#d97706' };
      case 'image':
      case 'svg':
        return { Icon: FileImage, color: '#0284c7' };
      case 'audio':
        return { Icon: FileAudio, color: '#059669' };
      case 'video':
        return { Icon: FileVideo, color: '#7c3aed' };
      default:
        return { Icon: File, color: '#64748b' };
    }
  })();

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center border shadow-xs ${dims.box}`}
      style={{
        backgroundColor: 'var(--nx-bg-window)',
        borderColor: 'var(--nx-border-subtle)',
        color,
      }}
    >
      <Icon size={dims.icon} />
    </span>
  );
}
