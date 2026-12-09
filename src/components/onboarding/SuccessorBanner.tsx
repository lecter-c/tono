import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useShellInfo } from '../../lib/nativeShell';
import { buildMigrationPayload } from '../../lib/windowMode';
import { Button } from '../ui/kit';
import '../../styles/comic-shell.css';
import { usePlayerStore } from '../../store/playerStore';

const HIDDEN_KEY = 'tono.successor.hidden';

/** Old `Tono.exe` launcher only: offers the installable Tauri app and carries the settings over. */
export function SuccessorBanner() {
  const shell = useShellInfo()?.shell;
  const pushToast = usePlayerStore((s) => s.pushToast);
  const [available, setAvailable] = useState(false);
  const [hidden, setHidden] = useState(() => sessionStorage.getItem(HIDDEN_KEY) === '1');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (shell !== 'launcher' || hidden) return;
    let alive = true;
    void (async () => {
      try {
        const res = await fetch('/api/app/successor', { cache: 'no-store' });
        if (!res.ok) return;
        const body = (await res.json()) as { available?: unknown } | null;
        if (alive && body?.available === true) setAvailable(true);
      } catch {
        /* offline: no banner */
      }
    })();
    return () => {
      alive = false;
    };
  }, [shell, hidden]);

  if (shell !== 'launcher' || hidden || !available) return null;

  const hide = () => {
    sessionStorage.setItem(HIDDEN_KEY, '1');
    setHidden(true);
  };

  const install = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const migrate = await fetch('/api/migrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: await buildMigrationPayload(),
      });
      if (!migrate.ok) throw new Error('Ayarlar taşınamadı.');
      const res = await fetch('/api/app/install-successor', { method: 'POST' });
      if (!res.ok) throw new Error('Kurulum başlatılamadı.');
      pushToast('Kurulum başlıyor…', 'info');
    } catch (err) {
      setBusy(false);
      pushToast(err instanceof Error ? err.message : 'Kurulum başlatılamadı.', 'error');
    }
  };

  return (
    <section
      aria-label="Yeni Tono"
      data-testid="successor-banner"
      className="comic-banner"
    >
      <span className="comic-caption__label" aria-hidden="true">
        HABER!
      </span>
      <button
        type="button"
        aria-label="Kartı kapat"
        onClick={hide}
        className="comic-caption__btn comic-caption__close"
        style={{ position: 'absolute', top: 10, right: 10 }}
      >
        <X className="h-3.5 w-3.5" strokeWidth={3} />
      </button>
      <div className="min-w-0">
        <h2 className="comic-banner__title">Tono artık kurulabilir bir uygulama</h2>
        <p className="comic-banner__text">Ayarların taşınır.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" disabled={busy} onClick={() => void install()}>
          {busy ? 'Hazırlanıyor…' : "Yeni Tono'yu kur"}
        </Button>
        <button type="button" onClick={hide} className="comic-hello__link">
          Daha sonra
        </button>
      </div>
    </section>
  );
}
