import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useShellInfo } from '../../lib/nativeShell';
import { buildMigrationPayload } from '../../lib/windowMode';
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
      className="deck-panel relative z-10 flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3"
    >
      <button
        type="button"
        aria-label="Kartı kapat"
        onClick={hide}
        className="absolute top-2 right-2 rounded-lg p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-text)]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
      <div className="min-w-0 pr-6">
        <h2 className="text-sm font-semibold text-[var(--color-text)]">Tono artık kurulabilir bir uygulama</h2>
        <p className="text-[11px] text-[var(--color-muted)]">Ayarların taşınır.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 pr-6">
        <button
          type="button"
          disabled={busy}
          onClick={() => void install()}
          className="rounded bg-[var(--color-accent)] px-3 py-1 text-[11px] font-semibold text-black disabled:opacity-60"
        >
          {busy ? 'Hazırlanıyor…' : "Yeni Tono'yu kur"}
        </button>
        <button
          type="button"
          onClick={hide}
          className="px-2 py-1 text-[11px] text-[var(--color-muted)] hover:text-[var(--color-text)]"
        >
          Daha sonra
        </button>
      </div>
    </section>
  );
}
