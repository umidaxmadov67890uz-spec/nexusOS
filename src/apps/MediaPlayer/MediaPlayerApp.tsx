import { useEffect, useMemo, useRef, useState } from 'react';
import { liveQuery } from 'dexie';
import {
  AlertTriangle,
  Film,
  ListMusic,
  Music,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { WindowState } from '@/core/types/window.types';
import type { VfsNode } from '@/core/types/vfs.types';
import type { MediaPlaylistRecord } from '@/core/types/backup.types';
import { ensureDbOpen, nexusDb } from '@/core/storage/db';
import { VFS_ROOT_IDS, seedDatabase } from '@/core/storage/seed';
import { getPreviewKind, vfsService } from '@/core/storage/vfsService';
import { normalizeNexusError } from '@/core/errors/nexusError';
import { formatBytes } from '@/core/utils/formatters';
import { useViewportMode } from '@/core/kernel/responsiveHook';
import { useNotificationStore } from '@/stores/useNotificationStore';

function formatPlaybackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function checkBrowserMediaSupport(node: VfsNode): boolean {
  if (typeof document === 'undefined') return true;
  const kind = getPreviewKind(node);
  const mime = node.mimeType.toLowerCase();
  if (kind === 'audio') {
    const el = document.createElement('audio');
    return el.canPlayType(mime) !== '';
  }
  if (kind === 'video') {
    const el = document.createElement('video');
    return el.canPlayType(mime) !== '';
  }
  return false;
}

interface MediaPlayerAppProps {
  win: WindowState;
}

export function MediaPlayerApp({ win }: MediaPlayerAppProps) {
  const viewportMode = useViewportMode();
  const isMobile = viewportMode === 'mobile';

  const [mediaNodes, setMediaNodes] = useState<VfsNode[]>([]);
  const [playlists, setPlaylists] = useState<MediaPlaylistRecord[]>([]);
  const [activePlaylistId, setActivePlaylistId] = useState<string>('all');
  const [activeNodeId, setActiveNodeId] = useState<string | null>(win.launchParams?.nodeId ?? null);

  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [formatError, setFormatError] = useState<string | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  const mediaRef = useRef<HTMLAudioElement | HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pushNotification = useNotificationStore((s) => s.pushNotification);

  useEffect(() => {
    let cancelled = false;
    let nodesSub: { unsubscribe: () => void } | null = null;
    let plSub: { unsubscribe: () => void } | null = null;

    void seedDatabase()
      .then(() => ensureDbOpen(nexusDb))
      .then(() => {
        if (cancelled) return;
        nodesSub = liveQuery(() =>
          nexusDb.vfsNodes
            .filter((n) => {
              if (n.isTrashed || n.kind !== 'file') return false;
              const p = getPreviewKind(n);
              return p === 'audio' || p === 'video';
            })
            .toArray()
        ).subscribe({
          next: (items) => {
            const sorted = [...items].sort((a, b) => a.name.localeCompare(b.name));
            setMediaNodes(sorted);
            setActiveNodeId((prev) => {
              if (prev && sorted.some((n) => n.id === prev)) return prev;
              return sorted[0]?.id ?? null;
            });
          },
        });

        plSub = liveQuery(() => nexusDb.mediaPlaylists.toArray()).subscribe({
          next: (pls) => setPlaylists(pls),
        });
      })
      .catch(() => {
        // Non-fatal
      });

    return () => {
      cancelled = true;
      nodesSub?.unsubscribe();
      plSub?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (win.launchParams?.nodeId) {
      setActiveNodeId(win.launchParams.nodeId);
    }
  }, [win.launchParams?.nodeId]);

  const queueNodes = useMemo(() => {
    if (activePlaylistId === 'all') return mediaNodes;
    const pl = playlists.find((p) => p.id === activePlaylistId);
    if (!pl) return mediaNodes;
    const map = new Map(mediaNodes.map((n) => [n.id, n]));
    return pl.trackNodeIds.map((id) => map.get(id)).filter((n): n is VfsNode => Boolean(n));
  }, [mediaNodes, playlists, activePlaylistId]);

  const activeNode = useMemo(
    () => mediaNodes.find((n) => n.id === activeNodeId) ?? null,
    [mediaNodes, activeNodeId]
  );

  // Load ONLY the currently active track's Blob URL into memory and revoke on change
  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setFormatError(null);

    if (!activeNode) {
      setObjectUrl(null);
      return;
    }

    if (!checkBrowserMediaSupport(activeNode)) {
      setObjectUrl(null);
      setFormatError(
        `Brauzer "${activeNode.mimeType || activeNode.extension}" formatini qo‘llab-quvvatlamaydi.`
      );
      return;
    }

    void vfsService
      .readFileBlob(activeNode.id)
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      })
      .catch((err) => {
        if (!active) return;
        setObjectUrl(null);
        setFormatError(normalizeNexusError(err).userMessage);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [activeNode]);

  useEffect(() => {
    if (mediaRef.current) {
      mediaRef.current.volume = muted ? 0 : volume;
      mediaRef.current.muted = muted;
    }
  }, [volume, muted, objectUrl]);

  const togglePlay = (): void => {
    const el = mediaRef.current;
    if (!el || !objectUrl || formatError) return;
    if (el.paused) {
      void el.play().catch(() => {
        setFormatError('Ushbu media faylni ijro etib bo‘lmadi.');
        setIsPlaying(false);
      });
    } else {
      el.pause();
    }
  };

  const stepTrack = (direction: -1 | 1): void => {
    if (queueNodes.length === 0) return;
    const idx = queueNodes.findIndex((n) => n.id === activeNodeId);
    const nextIdx =
      idx === -1
        ? 0
        : (idx + direction + queueNodes.length) % queueNodes.length;
    const nextNode = queueNodes[nextIdx];
    if (nextNode) {
      setActiveNodeId(nextNode.id);
    }
  };

  const handleImportMedia = async (files: File[]): Promise<void> => {
    if (files.length === 0) return;
    try {
      const imported = await vfsService.importFiles(VFS_ROOT_IDS.MEDIA, files);
      const firstMedia = imported.find((n) => {
        const k = getPreviewKind(n);
        return k === 'audio' || k === 'video';
      });
      if (firstMedia) {
        setActiveNodeId(firstMedia.id);
      }
      pushNotification({
        title: 'Media import qilindi',
        body: `${imported.length} ta fayl Media papkasiga saqlandi.`,
        level: 'success',
        category: 'media',
      });
    } catch (err) {
      const norm = normalizeNexusError(err);
      pushNotification({ title: 'Import xatoligi', body: norm.userMessage, level: 'error' });
    }
  };

  const handleCreatePlaylist = async (): Promise<void> => {
    const name = newPlaylistName.trim();
    if (!name) return;
    const record: MediaPlaylistRecord = {
      id: crypto.randomUUID(),
      name,
      trackNodeIds: activeNode ? [activeNode.id] : [],
      createdAt: Date.now(),
    };
    await nexusDb.mediaPlaylists.add(record);
    setNewPlaylistName('');
    setActivePlaylistId(record.id);
  };

  const handleToggleTrackInPlaylist = async (pl: MediaPlaylistRecord, nodeId: string): Promise<void> => {
    const exists = pl.trackNodeIds.includes(nodeId);
    const nextIds = exists
      ? pl.trackNodeIds.filter((id) => id !== nodeId)
      : [...pl.trackNodeIds, nodeId];
    await nexusDb.mediaPlaylists.update(pl.id, { trackNodeIds: nextIds });
  };

  const isVideo = activeNode ? getPreviewKind(activeNode) === 'video' : false;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.code === 'Space') {
      e.preventDefault();
      togglePlay();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (e.shiftKey) {
        stepTrack(-1);
      } else if (mediaRef.current && duration > 0) {
        const next = Math.max(0, mediaRef.current.currentTime - 5);
        mediaRef.current.currentTime = next;
        setCurrentTime(next);
      }
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (e.shiftKey) {
        stepTrack(1);
      } else if (mediaRef.current && duration > 0) {
        const next = Math.min(duration, mediaRef.current.currentTime + 5);
        mediaRef.current.currentTime = next;
        setCurrentTime(next);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setVolume((v) => Math.min(1, Number((v + 0.1).toFixed(2))));
      if (muted) setMuted(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setVolume((v) => Math.max(0, Number((v - 0.1).toFixed(2))));
    } else if (e.key.toLowerCase() === 'm') {
      e.preventDefault();
      setMuted((m) => !m);
    }
  };

  return (
    <div
      tabIndex={-1}
      data-testid="media-player-app"
      onKeyDown={handleKeyDown}
      className={`flex h-full w-full overflow-hidden outline-none ${isMobile ? 'flex-col' : 'flex-row'}`}
      style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
    >
      {/* Left Library & Playlists */}
      <aside
        aria-label="Media kutubxonasi"
        className={`flex shrink-0 flex-col border-b sm:border-b-0 sm:border-r p-3 gap-3 ${
          isMobile ? 'max-h-52' : 'w-60'
        }`}
        style={{
          borderColor: 'var(--nx-border-subtle)',
          backgroundColor: 'var(--nx-bg-subtle)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold">Kutubxona</span>
          <button
            type="button"
            data-testid="media-import-btn"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--nx-accent)', color: 'var(--nx-accent-contrast)' }}
          >
            <Upload size={12} />
            <span>Yuklash</span>
          </button>
          <input
            ref={fileInputRef}
            data-testid="media-import-input"
            type="file"
            multiple
            accept="audio/*,video/*"
            className="hidden"
            onChange={(e) => {
              const files = e.target.files ? Array.from(e.target.files) : [];
              if (files.length) void handleImportMedia(files);
              e.target.value = '';
            }}
          />
        </div>

        {/* Playlists selector */}
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setActivePlaylistId('all')}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: activePlaylistId === 'all' ? 'var(--nx-accent-soft)' : 'transparent',
              color: activePlaylistId === 'all' ? 'var(--nx-accent)' : 'var(--nx-text-primary)',
            }}
          >
            <ListMusic size={13} />
            <span className="truncate">Barcha media ({mediaNodes.length})</span>
          </button>

          {playlists.map((pl) => (
            <div key={pl.id} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActivePlaylistId(pl.id)}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: activePlaylistId === pl.id ? 'var(--nx-accent-soft)' : 'transparent',
                  color: activePlaylistId === pl.id ? 'var(--nx-accent)' : 'var(--nx-text-primary)',
                }}
              >
                <ListMusic size={13} />
                <span className="truncate">
                  {pl.name} ({pl.trackNodeIds.length})
                </span>
              </button>
              <button
                type="button"
                aria-label={`${pl.name} o‘chirish`}
                onClick={() => {
                  void nexusDb.mediaPlaylists.delete(pl.id);
                  if (activePlaylistId === pl.id) setActivePlaylistId('all');
                }}
                className="rounded p-1 cursor-pointer"
                style={{ color: 'var(--nx-text-muted)' }}
              >
                <Trash2 size={11} />
              </button>
            </div>
          ))}

          <div className="flex items-center gap-1 pt-1">
            <input
              type="text"
              data-testid="media-playlist-input"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="Yangi pleylist..."
              className="min-w-0 flex-1 rounded-lg border px-2 py-1 text-[11px] outline-none"
              style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
            />
            <button
              type="button"
              data-testid="media-playlist-add-btn"
              aria-label="Pleylist yaratish"
              onClick={() => void handleCreatePlaylist()}
              className="flex h-6 w-6 items-center justify-center rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
            >
              <Plus size={12} />
            </button>
          </div>
        </div>

        {/* Track list */}
        <div className="min-h-0 flex-1 overflow-y-auto space-y-1 border-t pt-2" style={{ borderColor: 'var(--nx-border-subtle)' }}>
          {queueNodes.length === 0 ? (
            <p className="py-4 text-center text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
              Audio yoki video fayl yuklang
            </p>
          ) : (
            queueNodes.map((node) => {
              const active = node.id === activeNodeId;
              const isVid = getPreviewKind(node) === 'video';
              const activePl = playlists.find((p) => p.id === activePlaylistId);
              return (
                <div
                  key={node.id}
                  data-testid={`media-track-${node.id}`}
                  data-track-name={node.name}
                  className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs"
                  style={{
                    backgroundColor: active ? 'var(--nx-accent)' : 'transparent',
                    color: active ? 'var(--nx-accent-contrast)' : 'var(--nx-text-primary)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setActiveNodeId(node.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                  >
                    {isVid ? <Film size={13} className="shrink-0" /> : <Music size={13} className="shrink-0" />}
                    <span className="truncate font-medium">{node.name}</span>
                  </button>
                  {activePl && (
                    <button
                      type="button"
                      title="Pleylistdan olib tashlash"
                      onClick={() => void handleToggleTrackInPlaylist(activePl, node.id)}
                      className="rounded p-0.5 cursor-pointer opacity-80"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Stage & Player Controls */}
      <div className="flex min-w-0 flex-1 flex-col justify-between p-4 gap-4">
        <div
          className="flex flex-1 items-center justify-center overflow-hidden rounded-2xl border p-4"
          style={{
            borderColor: 'var(--nx-border-subtle)',
            backgroundColor: 'var(--nx-bg-subtle)',
          }}
        >
          {!activeNode ? (
            <div className="text-center space-y-2">
              <Music size={32} className="mx-auto" style={{ color: 'var(--nx-text-muted)' }} />
              <p className="text-xs" style={{ color: 'var(--nx-text-muted)' }}>
                Ijro etish uchun VFS’dan audio yoki video tanlang yoxud yuklang
              </p>
            </div>
          ) : formatError ? (
            <div data-testid="media-format-error" className="text-center space-y-2 max-w-sm">
              <AlertTriangle size={28} className="mx-auto" style={{ color: 'var(--nx-warning)' }} />
              <div className="text-xs font-semibold">{activeNode.name}</div>
              <p className="text-[11px]" style={{ color: 'var(--nx-text-secondary)' }}>
                {formatError}
              </p>
            </div>
          ) : isVideo && objectUrl ? (
            <video
              ref={(el) => {
                mediaRef.current = el;
              }}
              src={objectUrl}
              data-testid="media-video-element"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
              onEnded={() => stepTrack(1)}
              onError={() => setFormatError('Video formati brauzerda ijro etilmadi.')}
              className="max-h-full max-w-full rounded-xl"
            />
          ) : (
            <div className="flex flex-col items-center gap-3 text-center">
              <span
                className="flex h-20 w-20 items-center justify-center rounded-3xl text-white shadow-md"
                style={{ backgroundColor: 'var(--nx-accent)' }}
              >
                <Music size={34} />
              </span>
              <div>
                <div className="text-sm font-semibold" data-testid="media-active-title">
                  {activeNode.name}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
                  {activeNode.mimeType} · {formatBytes(activeNode.size)}
                </div>
              </div>
              {objectUrl && (
                <audio
                  ref={(el) => {
                    mediaRef.current = el;
                  }}
                  src={objectUrl}
                  data-testid="media-audio-element"
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
                  onEnded={() => stepTrack(1)}
                  onError={() => setFormatError('Audio formati brauzerda ijro etilmadi.')}
                />
              )}
            </div>
          )}
        </div>

        {/* Transport & Volume Controls */}
        <div className="space-y-2.5">
          {/* Seek Bar */}
          <div className="flex items-center gap-2 text-[11px] nx-tabular" style={{ color: 'var(--nx-text-muted)' }}>
            <span data-testid="media-time-current">{formatPlaybackTime(currentTime)}</span>
            <input
              type="range"
              aria-label="Ijro vaqti"
              data-testid="media-seek-slider"
              min={0}
              max={duration > 0 ? duration : 100}
              step={0.1}
              value={duration > 0 ? currentTime : 0}
              disabled={!objectUrl || duration <= 0}
              onChange={(e) => {
                const nextTime = Number(e.target.value);
                setCurrentTime(nextTime);
                if (mediaRef.current) {
                  mediaRef.current.currentTime = nextTime;
                }
              }}
              className="flex-1 accent-[var(--nx-accent)] cursor-pointer"
            />
            <span data-testid="media-time-duration">{formatPlaybackTime(duration)}</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Add current track to playlist */}
            <div className="flex items-center gap-1">
              {activeNode && playlists.length > 0 && (
                <select
                  aria-label="Pleylistga qo‘shish"
                  value=""
                  onChange={(e) => {
                    const pl = playlists.find((p) => p.id === e.target.value);
                    if (pl && !pl.trackNodeIds.includes(activeNode.id)) {
                      void handleToggleTrackInPlaylist(pl, activeNode.id);
                    }
                  }}
                  className="h-7 rounded-lg border px-2 text-[11px] outline-none cursor-pointer"
                  style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-subtle)' }}
                >
                  <option value="" disabled>
                    + Pleylistga qo‘shish
                  </option>
                  {playlists.map((pl) => (
                    <option key={pl.id} value={pl.id}>
                      {pl.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Prev / Play-Pause / Next */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Oldingi"
                data-testid="media-prev-btn"
                disabled={queueNodes.length <= 1}
                onClick={() => stepTrack(-1)}
                className="flex h-8 w-8 items-center justify-center rounded-full border cursor-pointer disabled:opacity-40"
                style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-subtle)' }}
              >
                <SkipBack size={14} />
              </button>

              <button
                type="button"
                aria-label={isPlaying ? 'Pauza' : 'Ijro'}
                data-testid="media-play-btn"
                disabled={!objectUrl || Boolean(formatError)}
                onClick={togglePlay}
                className="flex h-10 w-10 items-center justify-center rounded-full cursor-pointer disabled:opacity-40"
                style={{ backgroundColor: 'var(--nx-accent)', color: 'var(--nx-accent-contrast)' }}
              >
                {isPlaying ? <Pause size={16} /> : <Play size={16} />}
              </button>

              <button
                type="button"
                aria-label="Keyingi"
                data-testid="media-next-btn"
                disabled={queueNodes.length <= 1}
                onClick={() => stepTrack(1)}
                className="flex h-8 w-8 items-center justify-center rounded-full border cursor-pointer disabled:opacity-40"
                style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-subtle)' }}
              >
                <SkipForward size={14} />
              </button>
            </div>

            {/* Volume */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label={muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
                data-testid="media-mute-btn"
                onClick={() => setMuted((m) => !m)}
                className="flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer"
                style={{ color: 'var(--nx-text-secondary)' }}
              >
                {muted || volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </button>
              <input
                type="range"
                aria-label="Ovoz balandligi"
                data-testid="media-volume-slider"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  if (v > 0 && muted) setMuted(false);
                }}
                className="w-20 accent-[var(--nx-accent)] cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
