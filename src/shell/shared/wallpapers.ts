export interface WallpaperDefinition {
  id: string;
  name: string;
  category: 'photo' | 'gradient';
  imageUrl?: string;
  author?: string;
  sourceUrl?: string;
  lightBackground: string;
  darkBackground: string;
}

export const WALLPAPERS: WallpaperDefinition[] = [
  {
    id: 'nebula-slate',
    name: 'Slate Horizon',
    category: 'gradient',
    lightBackground:
      'radial-gradient(circle at 18% 22%, #e9effa 0%, #dbe3f0 48%, #cfd8e8 100%)',
    darkBackground:
      'radial-gradient(circle at 20% 20%, #1e2638 0%, #141822 52%, #0e1016 100%)',
  },
  {
    id: 'nordic-mist',
    name: 'Nordic Mist',
    category: 'gradient',
    lightBackground:
      'radial-gradient(circle at 80% 20%, #e4f0ee 0%, #d8e5ea 52%, #cddae3 100%)',
    darkBackground:
      'radial-gradient(circle at 80% 20%, #17282b 0%, #121b22 55%, #0d1117 100%)',
  },
  {
    id: 'warm-dusk',
    name: 'Warm Dusk',
    category: 'gradient',
    lightBackground:
      'radial-gradient(circle at 30% 15%, #f3ebe4 0%, #e5dfd9 55%, #d6d3d1 100%)',
    darkBackground:
      'radial-gradient(circle at 30% 15%, #2b2220 0%, #1b181b 55%, #121216 100%)',
  },
  {
    id: 'alpine-indigo',
    name: 'Alpine Indigo',
    category: 'gradient',
    lightBackground:
      'radial-gradient(circle at 75% 18%, #e6e8f8 0%, #d9ddf0 52%, #ccd2e8 100%)',
    darkBackground:
      'radial-gradient(circle at 75% 18%, #1e213d 0%, #14172b 55%, #0d0f1a 100%)',
  },
  {
    id: 'pine-lake',
    name: 'Pine Lake',
    category: 'photo',
    imageUrl: '/wallpapers/pine-lake.webp',
    author: 'Paul Jarvis',
    sourceUrl: 'https://unsplash.com/photos/6J--NXulQCs',
    lightBackground:
      "linear-gradient(rgba(255,255,255,0.14), rgba(255,255,255,0.14)), url('/wallpapers/pine-lake.webp') center / cover no-repeat",
    darkBackground:
      "linear-gradient(rgba(10,14,22,0.34), rgba(10,14,22,0.34)), url('/wallpapers/pine-lake.webp') center / cover no-repeat",
  },
  {
    id: 'coastal-mist',
    name: 'Coastal Mist',
    category: 'photo',
    imageUrl: '/wallpapers/coastal-mist.webp',
    author: 'Paul Jarvis',
    sourceUrl: 'https://unsplash.com/photos/gkT4FfgHO5o',
    lightBackground:
      "linear-gradient(rgba(255,255,255,0.12), rgba(255,255,255,0.12)), url('/wallpapers/coastal-mist.webp') center / cover no-repeat",
    darkBackground:
      "linear-gradient(rgba(10,14,22,0.34), rgba(10,14,22,0.34)), url('/wallpapers/coastal-mist.webp') center / cover no-repeat",
  },
  {
    id: 'alpine-ridge',
    name: 'Alpine Ridge',
    category: 'photo',
    imageUrl: '/wallpapers/alpine-ridge.webp',
    author: 'Go Wild',
    sourceUrl: 'https://unsplash.com/photos/V0yAek6BgGk',
    lightBackground:
      "linear-gradient(rgba(255,255,255,0.16), rgba(255,255,255,0.16)), url('/wallpapers/alpine-ridge.webp') center / cover no-repeat",
    darkBackground:
      "linear-gradient(rgba(10,14,22,0.36), rgba(10,14,22,0.36)), url('/wallpapers/alpine-ridge.webp') center / cover no-repeat",
  },
  {
    id: 'ocean-tide',
    name: 'Ocean Tide',
    category: 'photo',
    imageUrl: '/wallpapers/ocean-tide.webp',
    author: 'Paul Jarvis',
    sourceUrl: 'https://unsplash.com/photos/IQ1kOQTJrOQ',
    lightBackground:
      "linear-gradient(rgba(255,255,255,0.14), rgba(255,255,255,0.14)), url('/wallpapers/ocean-tide.webp') center / cover no-repeat",
    darkBackground:
      "linear-gradient(rgba(10,14,22,0.35), rgba(10,14,22,0.35)), url('/wallpapers/ocean-tide.webp') center / cover no-repeat",
  },
  {
    id: 'misty-valley',
    name: 'Misty Valley',
    category: 'photo',
    imageUrl: '/wallpapers/misty-valley.webp',
    author: 'Daniel Genser',
    sourceUrl: 'https://unsplash.com/photos/PzPbh-faPgU',
    lightBackground:
      "linear-gradient(rgba(255,255,255,0.1), rgba(255,255,255,0.1)), url('/wallpapers/misty-valley.webp') center / cover no-repeat",
    darkBackground:
      "linear-gradient(rgba(10,14,22,0.34), rgba(10,14,22,0.34)), url('/wallpapers/misty-valley.webp') center / cover no-repeat",
  },
  {
    id: 'urban-lights',
    name: 'Urban Architecture',
    category: 'photo',
    imageUrl: '/wallpapers/urban-lights.webp',
    author: 'Vadim Sherbakov',
    sourceUrl: 'https://unsplash.com/photos/xS_RzdD5CFE',
    lightBackground:
      "linear-gradient(rgba(255,255,255,0.1), rgba(255,255,255,0.1)), url('/wallpapers/urban-lights.webp') center / cover no-repeat",
    darkBackground:
      "linear-gradient(rgba(10,14,22,0.28), rgba(10,14,22,0.28)), url('/wallpapers/urban-lights.webp') center / cover no-repeat",
  },
];

export function getWallpaperBackground(wallpaperId: string, theme: 'light' | 'dark'): string {
  const found = WALLPAPERS.find((w) => w.id === wallpaperId) ?? WALLPAPERS[0]!;
  return theme === 'dark' ? found.darkBackground : found.lightBackground;
}
