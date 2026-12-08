import { useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { useShellInfo } from '../../lib/nativeShell';
import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { Button } from '../ui/kit';
import { BackupCard } from './BackupCard';
import { StudioCard } from './StudioPrimitives';
import { WindowModeCard } from './WindowModeCard';

export function AdvancedTab({ searchQuery }: { searchQuery: string }) {
  const theme = useThemeStore((s) => s.theme);
  const setCustomCss = useThemeStore((s) => s.setCustomCss);
  const exportThemeJson = useThemeStore((s) => s.exportThemeJson);
  const importThemeJson = useThemeStore((s) => s.importThemeJson);
  const setStudioMode = useUiPreferencesStore((s) => s.setStudioMode);
  const shellInfo = useShellInfo();
  const [jsonBuffer, setJsonBuffer] = useState('');
  const [jsonFeedback, setJsonFeedback] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <StudioCard title="Canlı Özel CSS & JSON" defaultOpen={false} searchQuery={searchQuery} keywords="css json dışa içe aktar">
        <textarea rows={4} value={theme.customCss} onChange={(e) => setCustomCss(e.target.value)} placeholder="/* Canlı CSS kuralları */" className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-2 font-mono text-[11px] text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]" />
        <div className="flex gap-1.5">
          <Button size="sm" className="flex-1" icon={<Download className="h-3.5 w-3.5" />} onClick={() => { setJsonBuffer(exportThemeJson()); setJsonFeedback('Tema JSON olarak oluşturuldu.'); }}>Dışa Aktar</Button>
          <Button size="sm" className="flex-1" icon={<Upload className="h-3.5 w-3.5" />} onClick={() => { const res = importThemeJson(jsonBuffer); setJsonFeedback(res.ok ? 'Tema başarıyla yüklendi.' : (res.error ?? 'Geçersiz JSON.')); }}>İçe Aktar</Button>
        </div>
        <textarea rows={3} value={jsonBuffer} onChange={(e) => setJsonBuffer(e.target.value)} placeholder="Tema JSON verisini buraya yapıştır..." className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-2 font-mono text-[11px] text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]" />
        {jsonFeedback && <p className="text-[11px] text-[var(--color-muted)]">{jsonFeedback}</p>}
      </StudioCard>
      {shellInfo?.shell !== 'tauri' && <WindowModeCard searchQuery={searchQuery} />}
      <BackupCard searchQuery={searchQuery} />
      <Button className="w-full" onClick={() => setStudioMode('simple')}>
        Basit moda dön
      </Button>
    </div>
  );
}
