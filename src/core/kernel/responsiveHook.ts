import { useEffect, useState } from 'react';
import type { ViewportMode } from '@/core/types/window.types';

export const MOBILE_BREAKPOINT = 640;
export const TABLET_BREAKPOINT = 1024;

export function getViewportMode(width: number): ViewportMode {
  if (width < MOBILE_BREAKPOINT) {
    return 'mobile';
  }
  if (width < TABLET_BREAKPOINT) {
    return 'tablet';
  }
  return 'desktop';
}

export function useViewportMode(): ViewportMode {
  const [mode, setMode] = useState<ViewportMode>(() =>
    typeof window === 'undefined' ? 'desktop' : getViewportMode(window.innerWidth)
  );

  useEffect(() => {
    const handleResize = (): void => {
      const nextMode = getViewportMode(window.innerWidth);
      setMode((prev) => (prev === nextMode ? prev : nextMode));
    };

    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return mode;
}
