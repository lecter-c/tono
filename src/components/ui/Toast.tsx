import { X } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';

export function ToastStack() {
  const toasts = usePlayerStore((s) => s.toasts);
  const dismissToast = usePlayerStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-32 z-50 flex flex-col gap-2"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-center gap-3 rounded-lg border px-3.5 py-2 text-xs shadow-lg ${
            t.tone === 'error'
              ? 'border-rose-500/50 bg-[var(--color-surface)] text-rose-300'
              : t.tone === 'success'
                ? 'deck-glow-border bg-[var(--color-surface)] text-[var(--color-text)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]'
          }`}
        >
          <span>{t.message}</span>
          <button
            type="button"
            aria-label="Bildirimi kapat"
            onClick={() => dismissToast(t.id)}
            className="text-[var(--color-muted)] hover:text-[var(--color-text)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
