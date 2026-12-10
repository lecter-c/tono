import { useMemo, useState } from 'react';
import { MAX_CUSTOM_CSS_LENGTH, sanitizeCustomCss } from '../../lib/theme-css';
import { Download, Upload } from 'lucide-react';
import { useShellInfo } from '../../lib/nativeShell';
import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { Button } from '../ui/kit';
import { BackupCard } from './BackupCard';
import { SliderRow, StudioCard, ToggleRow } from './StudioPrimitives';
import { WindowModeCard } from './WindowModeCard';
import { cssSyntaxError } from '../../lib/cssSyntax';

export function AdvancedTab({ searchQuery }: { searchQuery: string }) {
  const theme = useThemeStore((s) => s.theme);
  const setCustomCss = useThemeStore((s) => s.setCustomCss);
  const exportThemeJson = useThemeStore((s) => s.exportThemeJson);
  const importThemeJson = useThemeStore((s) => s.importThemeJson);
  const setStudioMode = useUiPreferencesStore((s) => s.setStudioMode);
  const tactileSound = useUiPreferencesStore((s) => s.tactileSound);
  const tactileVolume = useUiPreferencesStore((s) => s.tactileVolume);
  const setTactileSound = useUiPreferencesStore((s) => s.setTactileSound);
  const setTactileVolume = useUiPreferencesStore((s) => s.setTactileVolume);
  const shellInfo = useShellInfo();
  const [jsonBuffer, setJsonBuffer] = useState('');
  const [jsonFeedback, setJsonFeedback] = useState<string | null>(null);
  const cssError = useMemo(() => cssSyntaxError(theme.customCss), [theme.customCss]);
  const cssWarnings = useMemo(() => {
    const removed = sanitizeCustomCss(theme.customCss).removed;
    const rules = removed.filter((r) => r !== 'length').length;
    const out: string[] = [];
    if (rules > 0) out.push(`Güvenlik nedeniyle ${rules} kural uygulanmadı.`);
    if (theme.customCss.length > MAX_CUSTOM_CSS_LENGTH) out.push('CSS 50 000 karakterle sınırlı; fazlası kırpıldı.');
    return out;
  }, [theme.customCss]);

  return (
    <div className="space-y-3 pb-24">
      <StudioCard title="Canlı Özel CSS & JSON" defaultOpen={false} searchQuery={searchQuery} keywords="css json dışa içe aktar">
        <label htmlFor="studio-custom-css" className="block text-xs font-bold text-[var(--color-text)]">Özel CSS</label>
        <textarea id="studio-custom-css" rows={4} value={theme.customCss} onChange={(e) => setCustomCss(e.target.value)} placeholder="/* Canlı CSS kuralları */"
          aria-invalid={cssError ? true : undefined} aria-describedby={cssError ? 'studio-custom-css-error' : undefined}
          className={`w-full rounded-lg border bg-[var(--color-bg)] p-2 font-mono text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-accent)] ${cssError ? 'border-[var(--c-red)]' : 'border-[var(--color-border)]'}`} />
        {cssError && <p id="studio-custom-css-error" role="alert" className="text-xs font-bold text-[var(--c-red)]">{cssError}</p>}
        {cssWarnings.map((w) => <p key={w} className="text-xs text-[var(--color-muted)]">{w}</p>)}
        <label htmlFor="studio-theme-json" className="block text-xs font-bold text-[var(--color-text)]">Tema JSON</label>
        <p className="text-xs text-[var(--color-muted)]">Dışa Aktar temayı aşağıdaki kutuya yazar; İçe Aktar kutudaki JSON'u temaya uygular. Başka bir temayı yüklemek için JSON'u kutuya yapıştırıp İçe Aktar'a bas.</p>
        <textarea id="studio-theme-json" rows={3} value={jsonBuffer} onChange={(e) => setJsonBuffer(e.target.value)} placeholder="Tema JSON verisini buraya yapıştır..." className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-2 font-mono text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]" />
        <div className="flex gap-1.5">
          <Button size="sm" className="flex-1" icon={<Download className="h-3.5 w-3.5" />} onClick={() => { setJsonBuffer(exportThemeJson()); setJsonFeedback('Tema JSON olarak oluşturuldu.'); }}>Dışa Aktar</Button>
          <Button size="sm" className="flex-1" icon={<Upload className="h-3.5 w-3.5" />} onClick={() => { const res = importThemeJson(jsonBuffer); setJsonFeedback(res.ok ? (res.warning ?? 'Tema başarıyla yüklendi.') : (res.error ?? 'Geçersiz JSON.')); }}>İçe Aktar</Button>
        </div>
        {jsonFeedback && <p className="text-xs text-[var(--color-muted)]" role="status">{jsonFeedback}</p>}
      </StudioCard>
      <StudioCard title="Tuş sesi" searchQuery={searchQuery} keywords="ses tuş klik tık mekanik ses seviyesi">
        <ToggleRow label="Tuş sesi" checked={tactileSound} onChange={setTactileSound} />
        <SliderRow label="Tuş sesi seviyesi" valueText={`${Math.round(tactileVolume * 100)}%`} value={tactileVolume} min={0.05} max={1} step={0.05} onChange={setTactileVolume} />
      </StudioCard>
      {shellInfo?.shell !== 'tauri' && <WindowModeCard searchQuery={searchQuery} />}
      <BackupCard searchQuery={searchQuery} />
      <Button className="w-full" onClick={() => setStudioMode('simple')}>
        Basit moda dön
      </Button>
    </div>
  );
}
