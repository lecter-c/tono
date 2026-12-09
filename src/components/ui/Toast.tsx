import { X } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import '../../styles/comic-shell.css';

const LABELS: Record<string, string> = { error: 'EYVAH!', success: 'TAMAM!' };
const TILTS = [-0.7, 0.5, -0.4];

export function ToastStack({ onOpenQueue }: { onOpenQueue?: () => void } = {}) {
  const toasts = usePlayerStore((s) => s.toasts);
  const dismissToast = usePlayerStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div aria-live="polite" className="comic-toasts">
      {toasts.map((t, i) => {
        const isQueueToast = Boolean(onOpenQueue && t.message.toLowerCase().includes('sıraya eklendi'));
        const tone = t.tone === 'error' || t.tone === 'success' ? t.tone : 'info';
        return (
          <div
            key={t.id}
            className="comic-caption"
            data-tone={tone}
            style={{ ['--tilt' as string]: `${TILTS[i % TILTS.length]}deg` }}
          >
            <span className="comic-caption__label" aria-hidden="true">
              {LABELS[tone] ?? 'NOT'}
            </span>
            <span className="comic-caption__msg">{t.message}</span>
            <span className="comic-caption__actions">
              {isQueueToast && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenQueue?.();
                    dismissToast(t.id);
                  }}
                  className="comic-caption__btn"
                >
                  Sırayı Aç
                </button>
              )}
              <button
                type="button"
                aria-label="Bildirimi kapat"
                onClick={() => dismissToast(t.id)}
                className="comic-caption__btn comic-caption__close"
              >
                <X className="h-3.5 w-3.5" strokeWidth={3} />
              </button>
            </span>
          </div>
        );
      })}
    </div>
  );
}
