import type { AppId, AppLaunchParams } from './app.types';

export type ViewportMode = 'desktop' | 'tablet' | 'mobile';

export type WindowSnapSide = 'none' | 'left' | 'right' | 'maximized';

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowState {
  id: string;
  appId: AppId;
  title: string;
  bounds: WindowBounds;
  restoreBounds: WindowBounds | null;
  isMinimized: boolean;
  snapSide: WindowSnapSide;
  zIndex: number;
  openedAt: number;
  launchParams?: AppLaunchParams;
}
