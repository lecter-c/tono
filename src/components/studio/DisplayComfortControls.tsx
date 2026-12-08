import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { OptionGrid, ToggleRow } from './StudioPrimitives';

export function DisplayComfortControls() {
  const renderQuality = useUiPreferencesStore((s) => s.renderQuality);
  const setRenderQuality = useUiPreferencesStore((s) => s.setRenderQuality);
  const motionPreference = useUiPreferencesStore((s) => s.motionPreference);
  const setMotionPreference = useUiPreferencesStore((s) => s.setMotionPreference);
  const performanceGuardEnabled = useUiPreferencesStore((s) => s.performanceGuardEnabled);
  const setPerformanceGuardEnabled = useUiPreferencesStore((s) => s.setPerformanceGuardEnabled);
  const performanceGuardActive = useUiPreferencesStore((s) => s.performanceGuardActive);
  const performanceGuardReason = useUiPreferencesStore((s) => s.performanceGuardReason);
  const clearPerformanceGuard = useUiPreferencesStore((s) => s.clearPerformanceGuard);

  return (
    <>
      <div className="mt-3 mb-2 text-[11px] text-[var(--color-muted)]">Çizim Kalitesi</div>
      <OptionGrid cols={3} options={[{ value: 'auto' as const, label: 'Otomatik' }, { value: 'sharp' as const, label: 'Net' }, { value: 'performance' as const, label: 'Performans' }]} value={renderQuality} onChange={setRenderQuality} />
      <div className="mt-3 mb-2 text-[11px] text-[var(--color-muted)]">Hareket</div>
      <OptionGrid cols={3} options={[{ value: 'system' as const, label: 'Sistem' }, { value: 'reduced' as const, label: 'Azaltılmış' }, { value: 'full' as const, label: 'Tam' }]} value={motionPreference} onChange={setMotionPreference} />
      <div className="mt-3">
        <ToggleRow label="Otomatik performans koruması" checked={performanceGuardEnabled} onChange={setPerformanceGuardEnabled} />
        <p className="mt-1 text-[11px] text-[var(--color-muted)]">Akıcılık düşerse veya pil azalırsa efektleri kendiliğinden azaltır.</p>
      </div>
      {performanceGuardActive && (
        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--color-muted)]">
          <span>{`Koruma şu an etkin (${performanceGuardReason === 'battery' ? 'düşük pil' : 'takılma'})`}</span>
          <button
            type="button"
            onClick={clearPerformanceGuard}
            className="rounded-md border border-[var(--color-border)] px-2 py-1 text-[var(--color-text)] hover:border-[var(--color-accent)]"
          >
            Efektleri geri aç
          </button>
        </div>
      )}
    </>
  );
}
