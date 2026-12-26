import {
  Activity,
  Bell,
  Calculator,
  Calendar,
  CheckSquare,
  FileText,
  FolderOpen,
  Info,
  LayoutGrid,
  PlayCircle,
  Settings,
  Trash2,
} from 'lucide-react';
import type { AppId } from '@/core/types/app.types';
import { getAppManifest } from '@/core/registry/appRegistry';

interface AppIconProps {
  appId: AppId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_MAP = {
  xs: { box: 20, icon: 12, radius: 5 },
  sm: { box: 28, icon: 15, radius: 7 },
  md: { box: 42, icon: 21, radius: 11 },
  lg: { box: 48, icon: 24, radius: 13 },
} as const;

export function AppIcon({ appId, size = 'md' }: AppIconProps) {
  const manifest = getAppManifest(appId);
  const dims = SIZE_MAP[size];

  const IconComponent = (() => {
    switch (manifest.iconName) {
      case 'FolderOpen':
        return FolderOpen;
      case 'FileText':
        return FileText;
      case 'Calculator':
        return Calculator;
      case 'Calendar':
        return Calendar;
      case 'PlayCircle':
        return PlayCircle;
      case 'Activity':
        return Activity;
      case 'CheckSquare':
        return CheckSquare;
      case 'Bell':
        return Bell;
      case 'LayoutGrid':
        return LayoutGrid;
      case 'Settings':
        return Settings;
      case 'Trash2':
        return Trash2;
      case 'Info':
      default:
        return Info;
    }
  })();

  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center shadow-sm"
      style={{
        width: dims.box,
        height: dims.box,
        borderRadius: dims.radius,
        background: `linear-gradient(155deg, ${manifest.accentColor}, ${manifest.accentColor}dd)`,
        color: '#ffffff',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22), 0 2px 6px rgba(0,0,0,0.18)',
      }}
    >
      <IconComponent size={dims.icon} strokeWidth={2} />
    </span>
  );
}
