import { useEffect } from 'react';
import { useViewportMode } from '@/core/kernel/responsiveHook';
import { useWindowStore } from '@/stores/useWindowStore';
import { WindowFrame } from './WindowFrame';
import { SnapPreview } from './SnapPreview';
import { MobileAppSwitcher } from './MobileAppSwitcher';

export function WindowLayer() {
  const windows = useWindowStore((s) => s.windows);
  const zOrder = useWindowStore((s) => s.zOrder);
  const activeWindowId = useWindowStore((s) => s.activeWindowId);
  const snapPreview = useWindowStore((s) => s.snapPreview);
  const clampAllWindowsToViewport = useWindowStore((s) => s.clampAllWindowsToViewport);

  const viewportMode = useViewportMode();

  useEffect(() => {
    const handleResize = (): void => {
      clampAllWindowsToViewport(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, [clampAllWindowsToViewport]);

  return (
    <>
      {viewportMode !== 'mobile' && <SnapPreview side={snapPreview} />}
      <div className="pointer-events-none fixed inset-0 z-[95]">
        {zOrder.map((id) => {
          const win = windows[id];
          if (!win) return null;
          return (
            <WindowFrame
              key={win.id}
              win={win}
              isActive={win.id === activeWindowId && !win.isMinimized}
              viewportMode={viewportMode}
            />
          );
        })}
      </div>
      {viewportMode === 'mobile' && <MobileAppSwitcher />}
    </>
  );
}
