import { useRef, type PointerEvent as ReactPointerEvent } from 'react';

interface LongPressOptions {
  delayMs?: number;
  onLongPress: (clientX: number, clientY: number) => void;
}

/**
 * Touch long-press helper for Mobile/Tablet context menus.
 * Ignores mouse pointers (which use native onContextMenu).
 */
export function useLongPress({ delayMs = 500, onLongPress }: LongPressOptions) {
  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);

  const clear = (): void => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startPosRef.current = null;
  };

  const onPointerDown = (e: ReactPointerEvent): void => {
    if (e.pointerType === 'mouse') return;
    clear();
    const clientX = e.clientX;
    const clientY = e.clientY;
    startPosRef.current = { x: clientX, y: clientY };
    timerRef.current = window.setTimeout(() => {
      onLongPress(clientX, clientY);
      clear();
    }, delayMs);
  };

  const onPointerMove = (e: ReactPointerEvent): void => {
    if (!startPosRef.current) return;
    const dx = Math.abs(e.clientX - startPosRef.current.x);
    const dy = Math.abs(e.clientY - startPosRef.current.y);
    if (dx > 8 || dy > 8) {
      clear();
    }
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: clear,
    onPointerCancel: clear,
  };
}
