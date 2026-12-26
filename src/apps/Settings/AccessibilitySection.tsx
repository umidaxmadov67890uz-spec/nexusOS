import { useSettingsStore } from '@/stores/useSettingsStore';
import { SettingCard, SettingToggleRow } from './SettingControls';

export function AccessibilitySection() {
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);
  const dockAnimation = useSettingsStore((s) => s.dockAnimation ?? true);
  const setReduceMotion = useSettingsStore((s) => s.setReduceMotion);
  const setDockAnimation = useSettingsStore((s) => s.setDockAnimation);

  return (
    <div className="space-y-4">
      <SettingCard
        title="Harakat va animatsiyalar"
        description="Harakatga sezgir foydalanuvchilar yoki yuqori unumdorlik uchun animatsiyalarni boshqaring"
      >
        <div className="divide-y" style={{ borderColor: 'var(--nx-border-subtle)' }}>
          <SettingToggleRow
            id="a11y-reduce-motion"
            testId="settings-reduce-motion"
            label="Reduce Motion (Harakatni kamaytirish)"
            description="Oyna ochilishi, yopilishi va CSS o‘tish animatsiyalarini minimallashtiradi"
            checked={reduceMotion}
            onChange={setReduceMotion}
          />
          <SettingToggleRow
            id="a11y-dock-animations"
            label="Interfeys mikro-animatsiyalari"
            description="Dock va tugma effektlarini yoqish yoki o‘chirish"
            checked={dockAnimation && !reduceMotion}
            onChange={(val) => {
              if (val && reduceMotion) setReduceMotion(false);
              setDockAnimation(val);
            }}
          />
        </div>
      </SettingCard>

      <SettingCard title="Klaviatura va fokus" description="Mavjud kirish qulayligi imkoniyatlari">
        <ul className="space-y-1.5 text-xs" style={{ color: 'var(--nx-text-secondary)' }}>
          <li>• Barcha oynalar va menyular uchun yuqori kontrastli fokus halqalari faol.</li>
          <li>• Tab, Shift+Tab, Escape va Arrow tugmalari menyu va dialoglarda qo‘llab-quvvatlanadi.</li>
          <li>• Reduce Motion holati brauzerning prefers-reduced-motion sozlamasi bilan ham uyg‘un ishlaydi.</li>
        </ul>
      </SettingCard>
    </div>
  );
}
