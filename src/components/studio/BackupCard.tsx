import { useRef } from 'react';
import { Download, Upload } from 'lucide-react';
import { backupFileName, createBackupWithWarnings, parseBackup, restoreBackup } from '../../lib/backup';
import { usePlayerStore } from '../../store/playerStore';
import { Button } from '../ui/kit';
import { StudioCard } from './StudioPrimitives';

export function BackupCard({ searchQuery }: { searchQuery: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = (msg: string, tone: 'info' | 'error' = 'info') => usePlayerStore.getState().pushToast(msg, tone);

  const handleDownload = async () => {
    try {
      const { backup, warnings } = await createBackupWithWarnings();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = backupFileName();
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast('Yedek indirildi.');
      if (warnings.length > 0) toast(warnings[0], 'error');
    } catch {
      toast('Yedek oluşturulamadı.', 'error');
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const result = parseBackup(await file.text());
      if (!result.ok) {
        toast(result.error, 'error');
        return;
      }
      if (!window.confirm('Yedekteki ayarlar ve yerel katalog mevcut olanların yerine geçecek; yedekte olmayan ayarlar korunur. Tono yeniden yüklenecek. Devam edilsin mi?')) return;
      if (result.warnings.length > 0) toast(result.warnings[0], 'error');
      await restoreBackup(result.backup);
      window.location.reload();
    } catch (err) {
      toast(err instanceof Error && err.message ? err.message : 'Geri yükleme başarısız oldu.', 'error');
    }
  };

  return (
    <StudioCard title="Yedekle & Geri Yükle" defaultOpen={false} searchQuery={searchQuery} keywords="yedek backup geri yükle içe aktar dışa aktar">
      <p className="text-[11px] text-[var(--color-muted)]">Temalar, ayarlar, EQ, geçmiş ve yerel liste düzenin tek dosyada. Ses dosyaları ve Spotify girişin yedeğe dahil değil.</p>
      <div className="flex gap-1.5">
        <Button size="sm" className="flex-1" icon={<Download className="h-3.5 w-3.5" />} onClick={() => void handleDownload()}>
          Yedeği indir
        </Button>
        <Button size="sm" className="flex-1" icon={<Upload className="h-3.5 w-3.5" />} onClick={() => fileRef.current?.click()}>
          Yedekten geri yükle
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            void handleFile(file);
          }}
        />
      </div>
    </StudioCard>
  );
}
