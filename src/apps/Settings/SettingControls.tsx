import type { ReactNode } from 'react';

interface SettingCardProps {
  title: string;
  description?: string;
  children: ReactNode;
}

export function SettingCard({ title, description, children }: SettingCardProps) {
  return (
    <section
      className="rounded-xl border p-4 space-y-3"
      style={{
        borderColor: 'var(--nx-border-subtle)',
        backgroundColor: 'var(--nx-bg-subtle)',
      }}
    >
      <div>
        <h3 className="text-xs font-semibold" style={{ color: 'var(--nx-text-primary)' }}>
          {title}
        </h3>
        {description && (
          <p className="mt-0.5 text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
            {description}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}

interface SettingToggleRowProps {
  id: string;
  testId?: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

export function SettingToggleRow({
  id,
  testId,
  label,
  description,
  checked,
  onChange,
}: SettingToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <div className="text-xs font-medium" style={{ color: 'var(--nx-text-primary)' }}>
          {label}
        </div>
        {description && (
          <div className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
            {description}
          </div>
        )}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        data-testid={testId}
        onClick={() => onChange(!checked)}
        className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer"
        style={{
          backgroundColor: checked ? 'var(--nx-accent)' : 'var(--nx-border-strong)',
        }}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          }`}
        />
      </button>
    </div>
  );
}
