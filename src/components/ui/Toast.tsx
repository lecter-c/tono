import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import type { ToastItem } from '../../types/spotify';
import { isAuthErrorMessage } from '../../lib/toastPolicy';
import '../../styles/comic-shell.css';
import '../../styles/comic-feedback.css';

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

export function isAuthErrorToast(t: Pick<ToastItem, 'message' | 'tone'>): boolean {
  return isAuthErrorMessage(t.message, t.tone);
}

/** Tarayıcının çevrimiçi durumunu `online`/`offline` olaylarıyla izler. */
export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

/** Bağlantı koptuğunda üst çubuğun altında çıkan mürekkep bant; `online` olunca kendiliğinden kaybolur. */
export function OfflineBand() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <div role="status" aria-live="polite" className="comic-offline" data-testid="offline-band">
      <span className="comic-offline__label" aria-hidden="true">
        !
      </span>
      <span className="comic-offline__msg">ÇEVRİMDIŞI — bağlantı bekleniyor</span>
    </div>
  );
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

export function ToastStack({
  onOpenQueue,
  onReconnect,
}: { onOpenQueue?: () => void; onReconnect?: () => void } = {}) {
  const allToasts = usePlayerStore((s) => s.toasts);
  const dismissToast = usePlayerStore((s) => s.dismissToast);
  const pauseToast = usePlayerStore((s) => s.pauseToast);
  const resumeToast = usePlayerStore((s) => s.resumeToast);
  const online = useOnlineStatus();
  const toasts = allToasts.filter((t) => !isHeadlineToast(t));
  const bands = allToasts.filter(isHeadlineToast).length > 0 ? 1 : 0;
  const bandCount = bands + (online ? 0 : 1);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="comic-toasts"
      style={{ ['--fb-bands' as string]: bandCount }}
      data-testid="toast-stack"
    >
      {toasts.map((t, i) => {
        const isQueueToast = Boolean(onOpenQueue && t.message.toLowerCase().includes('sıraya eklendi'));
        const tone = t.tone === 'error' || t.tone === 'success' ? t.tone : 'info';
        const canReconnect = Boolean(onReconnect) && isAuthErrorToast(t);
        return (
          <div
            key={t.id}
            role={tone === 'error' ? 'alert' : undefined}
            className="comic-caption"
            data-tone={tone}
            onMouseEnter={() => pauseToast(t.id)}
            onMouseLeave={() => resumeToast(t.id)}
            onFocus={() => pauseToast(t.id)}
            onBlur={() => resumeToast(t.id)}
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
              {canReconnect && (
                <button
                  type="button"
                  onClick={() => {
                    onReconnect?.();
                    dismissToast(t.id);
                  }}
                  className="comic-caption__btn"
                >
                  Yeniden bağlan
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
