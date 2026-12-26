import type { WindowSnapSide } from '@/core/types/window.types';
import { MENU_BAR_HEIGHT, DOCK_BOTTOM_CLEARANCE } from '@/stores/useWindowStore';

interface SnapPreviewProps {
  side: WindowSnapSide;
}

export function SnapPreview({ side }: SnapPreviewProps) {
  if (side === 'none') {
    return null;
  }

  const style: React.CSSProperties =
    side === 'maximized'
      ? {
          left: 8,
          top: MENU_BAR_HEIGHT + 6,
          width: 'calc(100vw - 16px)',
          height: `calc(100vh - ${MENU_BAR_HEIGHT + DOCK_BOTTOM_CLEARANCE}px)`,
        }
      : {
          left: side === 'left' ? 8 : 'calc(50vw + 2px)',
          top: MENU_BAR_HEIGHT + 6,
          width: 'calc(50vw - 10px)',
          height: `calc(100vh - ${MENU_BAR_HEIGHT + DOCK_BOTTOM_CLEARANCE}px)`,
        };

  return (
    <div
      aria-hidden="true"
      data-testid="snap-preview"
      className="pointer-events-none fixed z-[90] rounded-xl border-2 transition-all duration-150"
      style={{
        ...style,
        backgroundColor: 'var(--nx-accent-soft)',
        borderColor: 'var(--nx-accent)',
      }}
    />
  );
}
