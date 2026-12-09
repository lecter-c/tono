import { X } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import type { ToastItem } from '../../types/spotify';
import '../../styles/comic-shell.css';

const LABELS: Record<string, string> = { error: 'EYVAH!', success: 'TAMAM!' };
const TILTS = [-0.7, 0.5, -0.4];

/** Kalıcı / durum bildirimi: toast API'sinde süre bilgisi yok; bu mesajlar manşet bandında gösterilir. */
const HEADLINE_PATTERNS = ['başka bir pencerede aktif'];

function isElsewhereToast(t: Pick<ToastItem, 'message'>): boolean {
  return t.message.toLowerCase().includes('başka bir pencerede aktif');
}

export function isHeadlineToast(t: Pick<ToastItem, 'message'>): boolean {
  const m = t.message.toLowerCase();
  return HEADLINE_PATTERNS.some((p) => m.includes(p));
}

/** Üst çubuğun altında, akış içinde 32px'lik ince sarı şerit. */
export function ToastBanner() {
  const toasts = usePlayerStore((s) => s.toasts);
  const dismissToast = usePlayerStore((s) => s.dismissToast);
  const banner = toasts.filter(isHeadlineToast).at(-1);
  if (!banner) return null;
  return (
    <div role="status" aria-live="polite" className="comic-headline" data-testid="toast-headline">
      <span className="comic-headline__label" aria-hidden="true">
        NOT
      </span>
      <span className="comic-headline__msg" title={banner.message}>
        <span className="comic-headline__msg-full">{banner.message}</span>
        <span className="comic-headline__msg-short">
          {isElsewhereToast(banner) ? 'Başka pencerede aktif' : banner.message}
        </span>
      </span>
      <button
        type="button"
        aria-label="Bildirimi kapat"
        onClick={() => dismissToast(banner.id)}
        className="comic-caption__btn comic-caption__close"
      >
        <X className="h-3.5 w-3.5" strokeWidth={3} />
      </button>
    </div>
  );
}

export function ToastStack({ onOpenQueue }: { onOpenQueue?: () => void } = {}) {
  const allToasts = usePlayerStore((s) => s.toasts);
  const dismissToast = usePlayerStore((s) => s.dismissToast);
  const toasts = allToasts.filter((t) => !isHeadlineToast(t));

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
