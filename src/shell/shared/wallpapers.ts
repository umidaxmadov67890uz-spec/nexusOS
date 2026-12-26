export interface WallpaperDefinition {
  id: string;
  name: string;
  lightBackground: string;
  darkBackground: string;
}

export const WALLPAPERS: WallpaperDefinition[] = [
  {
    id: 'nebula-slate',
    name: 'Slate Horizon',
    lightBackground:
      'radial-gradient(circle at 18% 22%, #e9effa 0%, #dbe3f0 48%, #cfd8e8 100%)',
    darkBackground:
      'radial-gradient(circle at 20% 20%, #1e2638 0%, #141822 52%, #0e1016 100%)',
  },
  {
    id: 'nordic-mist',
    name: 'Nordic Mist',
    lightBackground:
      'radial-gradient(circle at 80% 20%, #e4f0ee 0%, #d8e5ea 52%, #cddae3 100%)',
    darkBackground:
      'radial-gradient(circle at 80% 20%, #17282b 0%, #121b22 55%, #0d1117 100%)',
  },
  {
    id: 'warm-dusk',
    name: 'Warm Dusk',
    lightBackground:
      'radial-gradient(circle at 30% 15%, #f3ebe4 0%, #e5dfd9 55%, #d6d3d1 100%)',
    darkBackground:
      'radial-gradient(circle at 30% 15%, #2b2220 0%, #1b181b 55%, #121216 100%)',
  },
  {
    id: 'alpine-indigo',
    name: 'Alpine Indigo',
    lightBackground:
      'radial-gradient(circle at 75% 18%, #e6e8f8 0%, #d9ddf0 52%, #ccd2e8 100%)',
    darkBackground:
      'radial-gradient(circle at 75% 18%, #1e213d 0%, #14172b 55%, #0d0f1a 100%)',
  },
  {
    id: 'forest-sage',
    name: 'Forest Sage',
    lightBackground:
      'radial-gradient(circle at 25% 75%, #e3ede7 0%, #d6e2db 50%, #c8d6ce 100%)',
    darkBackground:
      'radial-gradient(circle at 25% 75%, #162620 0%, #101b18 55%, #0b1110 100%)',
  },
  {
    id: 'graphite-mono',
    name: 'Graphite Mono',
    lightBackground:
      'linear-gradient(145deg, #eceef2 0%, #dfe3ea 52%, #d2d7e0 100%)',
    darkBackground:
      'linear-gradient(145deg, #1b1d22 0%, #14161a 52%, #0c0d10 100%)',
  },
];

export function getWallpaperBackground(wallpaperId: string, theme: 'light' | 'dark'): string {
  const found = WALLPAPERS.find((w) => w.id === wallpaperId) ?? WALLPAPERS[0]!;
  return theme === 'dark' ? found.darkBackground : found.lightBackground;
}
