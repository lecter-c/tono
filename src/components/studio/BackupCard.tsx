import { useRef } from 'react';
import { Download, Upload } from 'lucide-react';
import { backupFileName, createBackup, parseBackup, restoreBackup } from '../../lib/backup';
import { usePlayerStore } from '../../store/playerStore';
import { StudioCard } from './StudioPrimitives';

const BUTTON_CLASS = 'flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] py-1.5 text-xs hover:border-[var(--color-accent)]';

export function BackupCard({ searchQuery }: { searchQuery: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = (msg: string, tone: 'info' | 'error' = 'info') => usePlayerStore.getState().pushToast(msg, tone);

  const handleDownload = async () => {
    try {
      const backup = await createBackup();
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
      if (!window.confirm('Mevcut ayarların yedektekilerle değiştirilecek ve Tono yeniden yüklenecek. Devam edilsin mi?')) return;
      await restoreBackup(result.backup);
      window.location.reload();
    } catch {
      toast('Geri yükleme başarısız oldu.', 'error');
    }
  };

  return (
    <StudioCard title="Yedekle & Geri Yükle" defaultOpen={false} searchQuery={searchQuery} keywords="yedek backup geri yükle içe aktar dışa aktar">
      <p className="text-[11px] text-[var(--color-muted)]">Temalar, ayarlar, EQ, geçmiş ve yerel liste düzenin tek dosyada. Ses dosyaları ve Spotify girişin yedeğe dahil değil.</p>
      <div className="flex gap-1.5">
        <button type="button" onClick={() => void handleDownload()} className={BUTTON_CLASS}>
          <Download className="h-3.5 w-3.5" />
          <span>Yedeği indir</span>
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} className={BUTTON_CLASS}>
          <Upload className="h-3.5 w-3.5" />
          <span>Yedekten geri yükle</span>
        </button>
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
