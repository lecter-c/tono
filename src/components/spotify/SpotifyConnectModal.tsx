import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, Copy, ExternalLink, LogOut, X } from 'lucide-react';
import { buildAuthorizeUrl, getRedirectUri, getSavedClientId } from '../../lib/spotify-auth';
import { usePlayerStore } from '../../store/playerStore';
import { Sticker } from '../comic';
import '../../styles/comic-modals.css';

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

  const connected = sessionMode === 'spotify' || mode === 'spotify';

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="tm-overlay fixed inset-0 z-40" />
        <Dialog.Content aria-modal="true" className="tm-modal tm-spotify fixed z-50 outline-none">
          <div className="tm-modal__head">
            <Dialog.Title className="tm-title">
              <span className="tm-title__band" aria-hidden="true" />
              <span className="tm-title__text">Spotify Hesabını Bağla</span>
            </Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" aria-label="Kapat" className="tm-close">
                <X strokeWidth={3} />
              </button>
            </Dialog.Close>
          </div>

          <div className="tm-modal__body">
            {connected && (
              <div className="tm-spotify__connected">
                <Sticker color="green" rotate={-3} comic>BAĞLI!</Sticker>
              </div>
            )}

            <Dialog.Description className="tm-lead">
              Tono, tamamen kendi Spotify API anahtarınla (BYO-API) çalışır; bilgilerin hiçbir sunucuya gönderilmez, yalnızca kendi bilgisayarında saklanır.
            </Dialog.Description>

            <ol className="tm-steps">
              <li className="tm-step">
                <span className="tm-step__num" aria-hidden="true">1</span>
                <div className="tm-step__body">
                  <a
                    href="https://developer.spotify.com/dashboard"
                    target="_blank"
                    rel="noreferrer"
                    className="tm-link"
                  >
                    Spotify Developer Dashboard
                    <ExternalLink className="h-3 w-3" />
                  </a>{' '}
                  üzerinden yeni bir uygulama (Create App) oluştur.
                </div>
              </li>
              <li className="tm-step">
                <span className="tm-step__num" aria-hidden="true">2</span>
                <div className="tm-step__body">
                  <p>Redirect URI alanına aşağıdaki adresi birebir ekle ve kaydet:</p>
                  <div className="tm-uri">
                    <code className="tm-uri__text">{redirectUri}</code>
                    <button
                      type="button"
                      onClick={() => void handleCopy()}
                      className="tm-uri__copy"
                      title="Kopyala"
                      data-copied={copied || undefined}
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </li>
              <li className="tm-step">
                <span className="tm-step__num" aria-hidden="true">3</span>
                <div className="tm-step__body">
                  Web API ve Web Playback SDK kutularını işaretle, Client ID değerini aşağıya yapıştır.
                </div>
              </li>
            </ol>

            <label className="tm-label" htmlFor="spotify-client-id">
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
              data-invalid={clientIdInvalid || undefined}
              className="tm-field tm-field--mono"
            />
            <p id="spotify-client-id-hint" className="tm-hint" data-invalid={clientIdInvalid || undefined}>
              {clientIdInvalid
                ? "Client ID 32 karakterlik bir kod olmalı (0-9, a-f). Dashboard'daki 'Client ID' alanını kopyala."
                : 'Dashboard → uygulaman → Settings → Client ID.'}
            </p>
          </div>

          <div className="tm-modal__foot">
            {connected ? (
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm('Spotify bağlantısı kesilsin mi?')) return;
                  disconnectSpotify();
                  onOpenChange(false);
                }}
                className="tm-btn tm-btn--danger"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Bağlantıyı Kes (Demo Modu)</span>
              </button>
            ) : (
              <span className="tm-hint tm-hint--foot">
                Şu an Demo Modunda test edebilirsin.
              </span>
            )}

            <div className="tm-connect">
              <button
                type="button"
                disabled={connecting || !isValidClientId(clientId)}
                aria-describedby={!trimmedId ? 'spotify-connect-reason' : undefined}
                onClick={() => void handleConnect()}
                className="tm-btn tm-btn--primary"
              >
                {connecting ? 'Yönlendiriliyor...' : 'Spotify ile Bağlan'}
              </button>
              {!trimmedId && (
                <span id="spotify-connect-reason" className="tm-connect__reason">
                  Önce Client ID gir.
                </span>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
