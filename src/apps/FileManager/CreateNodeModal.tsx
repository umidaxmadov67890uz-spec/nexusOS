import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';

interface CreateNodeModalProps {
  kind: 'folder' | 'file';
  onCancel: () => void;
  onSubmit: (name: string, initialContent?: string) => Promise<void> | void;
}

export function CreateNodeModal({ kind, onCancel, onSubmit }: CreateNodeModalProps) {
  const [name, setName] = useState(kind === 'folder' ? 'Yangi papka' : 'yangi-fayl.txt');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Nom bo‘sh bo‘lmasligi kerak.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(trimmed, kind === 'file' ? content : undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlashda xatolik yuz berdi.');
      setSubmitting(false);
    }
  };

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={kind === 'folder' ? 'Yangi papka yaratish' : 'Yangi matnli fayl yaratish'}
        data-testid="fm-create-modal"
        onSubmit={(e) => void handleSubmit(e)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            onCancel();
          }
        }}
        className="w-full max-w-sm rounded-2xl border p-4 shadow-xl space-y-3"
        style={{
          backgroundColor: 'var(--nx-bg-elevated)',
          borderColor: 'var(--nx-border-subtle)',
          color: 'var(--nx-text-primary)',
        }}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">
            {kind === 'folder' ? 'Yangi papka yaratish' : 'Yangi matnli fayl yaratish'}
          </h3>
          <button
            type="button"
            aria-label="Yopish"
            onClick={onCancel}
            className="rounded-lg p-1 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
            style={{ color: 'var(--nx-text-secondary)' }}
          >
            <X size={15} />
          </button>
        </div>

        <div className="space-y-1">
          <label htmlFor="fm-new-node-name" className="block text-xs font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
            Nomi
          </label>
          <input
            ref={inputRef}
            id="fm-new-node-name"
            data-testid="fm-create-name-input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border px-3 py-1.5 text-xs outline-none"
            style={{
              backgroundColor: 'var(--nx-bg-window)',
              borderColor: 'var(--nx-border-strong)',
              color: 'var(--nx-text-primary)',
            }}
          />
        </div>

        {kind === 'file' && (
          <div className="space-y-1">
            <label htmlFor="fm-new-file-content" className="block text-xs font-medium" style={{ color: 'var(--nx-text-secondary)' }}>
              Boshlang‘ich matn (ixtiyoriy)
            </label>
            <textarea
              id="fm-new-file-content"
              data-testid="fm-create-content-input"
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Fayl mazmuni..."
              className="w-full rounded-lg border px-3 py-2 text-xs font-mono outline-none resize-none"
              style={{
                backgroundColor: 'var(--nx-bg-window)',
                borderColor: 'var(--nx-border-subtle)',
                color: 'var(--nx-text-primary)',
              }}
            />
          </div>
        )}

        {error && (
          <p className="text-xs" style={{ color: 'var(--nx-danger)' }}>
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--nx-bg-subtle)', color: 'var(--nx-text-primary)' }}
          >
            Bekor qilish
          </button>
          <button
            type="submit"
            data-testid="fm-create-submit-btn"
            disabled={submitting}
            className="rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--nx-accent)', color: 'var(--nx-accent-contrast)' }}
          >
            Yaratish
          </button>
        </div>
      </form>
    </div>
  );
}
