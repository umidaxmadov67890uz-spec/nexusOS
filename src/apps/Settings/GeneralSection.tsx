import { Layers, RotateCcw } from 'lucide-react';
import {
  NEXUS_OS_BUILD,
  NEXUS_OS_ENVIRONMENT,
  NEXUS_OS_NAME,
  NEXUS_OS_VERSION,
} from '@/core/constants/systemInfo';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { useWindowStore } from '@/stores/useWindowStore';
import { useNotificationStore } from '@/stores/useNotificationStore';
import { SettingCard, SettingToggleRow } from './SettingControls';

export function GeneralSection() {
  const dndMode = useSettingsStore((s) => s.dndMode);
  const remindersEnabled = useSettingsStore((s) => s.remindersEnabled ?? true);
  const setDndMode = useSettingsStore((s) => s.setDndMode);
  const setRemindersEnabled = useSettingsStore((s) => s.setRemindersEnabled);
  const resetToDefaults = useSettingsStore((s) => s.resetToDefaults);
  const openConfirmDialog = useDesktopStore((s) => s.openConfirmDialog);
  const openWindow = useWindowStore((s) => s.openWindow);
  const pushNotification = useNotificationStore((s) => s.pushNotification);

  const handleResetSettings = (): void => {
    openConfirmDialog({
      title: 'Standart sozlamalarni tiklash',
      message: 'Tema, wallpaper, Dock va interfeys sozlamalari dastlabki qiymatlariga qaytariladi. Fayllaringiz saqlanib qoladi.',
      confirmLabel: 'Tiklash',
      destructive: true,
      onConfirm: () => {
        resetToDefaults();
        pushNotification({
          title: 'Sozlamalar tiklandi',
          body: 'Standart tizim sozlamalari qo‘llandi.',
          level: 'success',
        });
      },
    });
  };

  return (
    <div className="space-y-4">
      <SettingCard title="Nexus OS haqida">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm"
              style={{ backgroundColor: 'var(--nx-accent)' }}
            >
              <Layers size={22} />
            </span>
            <div>
              <div className="text-sm font-semibold">{NEXUS_OS_NAME}</div>
              <div className="text-xs" style={{ color: 'var(--nx-text-secondary)' }}>
                Versiya {NEXUS_OS_VERSION} (Build {NEXUS_OS_BUILD})
              </div>
              <div className="text-[11px]" style={{ color: 'var(--nx-text-muted)' }}>
                {NEXUS_OS_ENVIRONMENT}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openWindow('system-info')}
            className="rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--nx-border-subtle)', backgroundColor: 'var(--nx-bg-elevated)' }}
          >
            Batafsil ma’lumot
          </button>
        </div>
      </SettingCard>

      <SettingCard title="Bildirishnomalar va eslatmalar">
        <div className="divide-y" style={{ borderColor: 'var(--nx-border-subtle)' }}>
          <SettingToggleRow
            id="general-dnd-switch"
            testId="settings-dnd-mode"
            label="Bezovta qilinmasin (Do Not Disturb)"
            description="Faqat muhim xato xabarlari ekranda ko‘rsatiladi"
            checked={dndMode}
            onChange={setDndMode}
          />
          <SettingToggleRow
            id="general-reminders-switch"
            testId="settings-reminders-enabled"
            label="Taqvim va vazifa eslatmalari"
            description="Muddati yaqinlashgan tadbir va vazifalar uchun bildirishnoma yaratish"
            checked={remindersEnabled}
            onChange={setRemindersEnabled}
          />
        </div>
      </SettingCard>

      <SettingCard
        title="Sozlamalarni tiklash"
        description="VFS fayllariga tegmasdan barcha interfeys sozlamalarini standart holatga qaytarish"
      >
        <button
          type="button"
          data-testid="settings-reset-defaults-btn"
          onClick={handleResetSettings}
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
          style={{
            borderColor: 'var(--nx-border-subtle)',
            backgroundColor: 'var(--nx-bg-elevated)',
            color: 'var(--nx-danger)',
          }}
        >
          <RotateCcw size={13} />
          Standart sozlamalarni tiklash
        </button>
      </SettingCard>
    </div>
  );
}
