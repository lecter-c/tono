import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, Copy, ExternalLink, LogOut, X } from 'lucide-react';
import { buildAuthorizeUrl, getRedirectUri, getSavedClientId } from '../../lib/spotify-auth';
import { usePlayerStore } from '../../store/playerStore';

interface SpotifyConnectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const CLIENT_ID_PATTERN = /^[0-9a-f]{32}$/i;

export function isValidClientId(value: string): boolean {
  return CLIENT_ID_PATTERN.test(value.trim());
}

export function SpotifyConnectModal({ open, onOpenChange }: SpotifyConnectModalProps) {
  const mode = usePlayerStore((s) => s.mode);
  const sessionMode = usePlayerStore((s) => s.sessionMode);
  const disconnectSpotify = usePlayerStore((s) => s.disconnectSpotify);
  const pushToast = usePlayerStore((s) => s.pushToast);

  const [clientId, setClientId] = useState(() => getSavedClientId());
  const [copied, setCopied] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const redirectUri = typeof window !== 'undefined' ? getRedirectUri() : 'http://127.0.0.1:5173/callback';
  const trimmedId = clientId.trim();
  const clientIdInvalid = trimmedId.length > 0 && !isValidClientId(trimmedId);

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(redirectUri);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 1800);
    } catch {
      pushToast('Kopyalanamadı, manuel kopyalayabilirsin.', 'error');
    }
  };

  const handleConnect = async () => {
    if (!clientId.trim()) {
      pushToast('Lütfen Spotify Client ID girin.', 'error');
      return;
    }
    if (!isValidClientId(clientId)) {
      pushToast('Client ID 32 karakterlik bir kod olmalı (0-9, a-f).', 'error');
      return;
    }
    setConnecting(true);
    try {
      const url = await buildAuthorizeUrl(clientId.trim());
      window.location.href = url;
    } catch {
      setConnecting(false);
      pushToast('Bağlantı URL oluşturulamadı.', 'error');
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/65" />
        <Dialog.Content aria-modal="true" className="fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-2xl">
          <div className="mb-3 flex items-center justify-between">
            <Dialog.Title className="text-base font-semibold text-[var(--color-text)]">
              Spotify Hesabını Bağla
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Kapat"
                className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <Dialog.Description className="mb-4 text-xs leading-relaxed text-[var(--color-muted)]">
            Tono, tamamen kendi Spotify API anahtarınla (BYO-API) çalışır; bilgilerin hiçbir sunucuya gönderilmez, yalnızca kendi bilgisayarında saklanır.
          </Dialog.Description>

          <ol className="mb-4 space-y-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-xs text-[var(--color-text)]">
            <li>
              1.{' '}
              <a
                href="https://developer.spotify.com/dashboard"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[var(--color-accent)] underline"
              >
                Spotify Developer Dashboard
                <ExternalLink className="h-3 w-3" />
              </a>{' '}
              üzerinden yeni bir uygulama (Create App) oluştur.
            </li>
            <li>2. Redirect URI alanına aşağıdaki adresi birebir ekle ve kaydet:</li>
            <li className="flex items-center justify-between gap-2 rounded bg-[var(--color-surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--color-accent)]">
              <span className="truncate">{redirectUri}</span>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="shrink-0 rounded p-1 text-[var(--color-muted)] hover:text-[var(--color-text)]"
                title="Kopyala"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </li>
            <li>3. Web API ve Web Playback SDK kutularını işaretle, Client ID değerini aşağıya yapıştır.</li>
          </ol>

          <label className="mb-1.5 block text-xs text-[var(--color-muted)]" htmlFor="spotify-client-id">
            Spotify Client ID
          </label>
          <input
            id="spotify-client-id"
            type="text"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            placeholder="Örn: 4c9a8b7d..."
            aria-invalid={clientIdInvalid}
            aria-describedby="spotify-client-id-hint"
            className={`w-full rounded-md border bg-[var(--color-bg)] px-3 py-2 font-mono text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-accent)] ${clientIdInvalid ? 'border-rose-500/70' : 'border-[var(--color-border)]'}`}
          />
          <p id="spotify-client-id-hint" className={`mt-1 mb-4 text-[11px] ${clientIdInvalid ? 'text-rose-400' : 'text-[var(--color-muted)]'}`}>
            {clientIdInvalid
              ? "Client ID 32 karakterlik bir kod olmalı (0-9, a-f). Dashboard'daki 'Client ID' alanını kopyala."
              : 'Dashboard → uygulaman → Settings → Client ID.'}
          </p>

          <div className="flex items-center justify-between gap-2">
            {sessionMode === 'spotify' || mode === 'spotify' ? (
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm('Spotify bağlantısı kesilsin mi?')) return;
                  disconnectSpotify();
                  onOpenChange(false);
                }}
                className="flex items-center gap-1.5 rounded-md border border-[var(--color-border)] px-3 py-2 text-xs text-rose-400 hover:bg-[var(--color-surface-elevated)]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Bağlantıyı Kes (Demo Modu)</span>
              </button>
            ) : (
              <span className="text-[11px] text-[var(--color-muted)]">
                Şu an Demo Modunda test edebilirsin.
              </span>
            )}

            <button
              type="button"
              disabled={connecting || !isValidClientId(clientId)}
              onClick={() => void handleConnect()}
              className="deck-glow-box rounded-md bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold text-black transition-transform active:scale-95 disabled:opacity-60"
            >
              {connecting ? 'Yönlendiriliyor...' : 'Spotify ile Bağlan'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
