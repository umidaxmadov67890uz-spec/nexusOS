import { useCallback, useEffect, useState } from 'react';
import { useNotificationStore } from '@/stores/useNotificationStore';

export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );

  const isSupported =
    typeof document !== 'undefined' &&
    Boolean(document.fullscreenEnabled) &&
    typeof document.documentElement.requestFullscreen === 'function';

  useEffect(() => {
    const syncState = (): void => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      document.documentElement.dataset.fullscreen = active ? 'true' : 'false';
    };

    const handleError = (): void => {
      useNotificationStore.getState().pushNotification({
        title: 'Fullscreen rejimi cheklangan',
        body: 'Brauzer yoki joriy oyna to‘liq ekran rejimiga ruxsat bermadi.',
        level: 'warning',
        category: 'system',
        persist: false,
      });
    };

    syncState();
    document.addEventListener('fullscreenchange', syncState);
    document.addEventListener('fullscreenerror', handleError);
    return () => {
      document.removeEventListener('fullscreenchange', syncState);
      document.removeEventListener('fullscreenerror', handleError);
    };
  }, []);

  const enterFullscreen = useCallback(async (): Promise<boolean> => {
    if (!isSupported) {
      useNotificationStore.getState().pushNotification({
        title: 'Fullscreen qo‘llab-quvvatlanmaydi',
        body: 'Ushbu brauzer yoki qurilma Fullscreen API rejimini qo‘llab-quvvatlamaydi.',
        level: 'warning',
        category: 'system',
        persist: false,
      });
      return false;
    }
    try {
      await document.documentElement.requestFullscreen();
      return true;
    } catch {
      useNotificationStore.getState().pushNotification({
        title: 'To‘liq ekranga o‘tib bo‘lmadi',
        body: 'Brauzer Fullscreen ruxsatini rad etdi. Foydalanuvchi harakati bilan qayta urinib ko‘ring.',
        level: 'warning',
        category: 'system',
        persist: false,
      });
      return false;
    }
  }, [isSupported]);

  const exitFullscreen = useCallback(async (): Promise<void> => {
    if (typeof document === 'undefined' || !document.fullscreenElement) return;
    try {
      await document.exitFullscreen();
    } catch {
      // Ignore if already exited
    }
  }, []);

  const toggleFullscreen = useCallback(async (): Promise<void> => {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      await exitFullscreen();
    } else {
      await enterFullscreen();
    }
  }, [enterFullscreen, exitFullscreen]);

  return {
    isFullscreen,
    isSupported,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  };
}
