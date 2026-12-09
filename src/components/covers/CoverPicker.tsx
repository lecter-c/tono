import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Tabs from '@radix-ui/react-tabs';
import { ImagePlus, X } from 'lucide-react';
import { CoverImage } from '../comic/CoverImage';
import { InkBurst } from '../comic/InkBurst';
import { Sticker } from '../comic/Sticker';
import { Button } from '../ui/kit';
import { COVER_ACCEPT, squareCropToBlob, validateCoverFile } from '../../lib/coverImage';
import { usePlaylistCoverStore } from '../../store/playlistCoverStore';
import { usePlayerStore } from '../../store/playerStore';
import '../../styles/comic-covers.css';
import '../../styles/comic-modals.css';

export interface CoverTarget {
  /** spotify:<id> | local:<id> | liked */
  coverKey: string;
  name: string;
  /** Listenin kendi Spotify görseli (varsa). */
  imageUrl?: string | null;
  /** Spotify liste kimliği; parça görsellerini çekmek için. Yerel listelerde yok. */
  spotifyId?: string;
}

type Draft =
  | { kind: 'upload'; blob: Blob; previewUrl: string }
  | { kind: 'spotify'; url: string }
  | { kind: 'auto' };

interface SpotifyChoice { url: string; label: string; own?: boolean }

const MAX_CHOICES = 24;

function useSpotifyChoices(target: CoverTarget | null, active: boolean) {
  const apiClient = usePlayerStore((s) => s.apiClient);
  const selectedPlaylistId = usePlayerStore((s) => s.selectedPlaylistId);
  const activeTracks = usePlayerStore((s) => s.activePlaylistTracks);
  const likedTracks = usePlayerStore((s) => s.likedTracks);
  const playlists = usePlayerStore((s) => s.playlists);
  const [fetched, setFetched] = useState<{ id: string; urls: SpotifyChoice[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const spotifyId = target?.spotifyId;
  const storeHasTracks = Boolean(spotifyId) && selectedPlaylistId === spotifyId;

  useEffect(() => {
    if (!active || !spotifyId || storeHasTracks || !apiClient) return;
    if (fetched?.id === spotifyId) return;
    let cancelled = false;
    setLoading(true);
    apiClient.getPlaylistTracks(spotifyId, 0, 100)
      .then((res) => { if (!cancelled) setFetched({ id: spotifyId, urls: res.items.flatMap((t) => (t.imageUrl ? [{ url: t.imageUrl, label: t.album || t.name }] : [])) }); })
      .catch(() => { if (!cancelled) setFetched({ id: spotifyId, urls: [] }); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [active, spotifyId, storeHasTracks, apiClient, fetched?.id]);

  const choices = useMemo<SpotifyChoice[]>(() => {
    if (!target) return [];
    const out: SpotifyChoice[] = [];
    const seen = new Set<string>();
    const add = (c: SpotifyChoice) => {
      if (!c.url || seen.has(c.url) || out.length >= MAX_CHOICES) return;
      seen.add(c.url);
      out.push(c);
    };
    if (target.imageUrl) add({ url: target.imageUrl, label: 'Liste kapağı', own: true });
    if (spotifyId) {
      const tracks = storeHasTracks ? activeTracks : [];
      for (const t of tracks) if (t.imageUrl) add({ url: t.imageUrl, label: t.album || t.name });
      if (!storeHasTracks && fetched?.id === spotifyId) fetched.urls.forEach(add);
    } else {
      // Yerel liste: Spotify kitaplığından görseller.
      for (const p of playlists) if (p.imageUrl) add({ url: p.imageUrl, label: p.name });
      for (const t of likedTracks) if (t.imageUrl) add({ url: t.imageUrl, label: t.album || t.name });
    }
    return out;
  }, [target, spotifyId, storeHasTracks, activeTracks, fetched, playlists, likedTracks]);

  return { choices, loading, connected: Boolean(apiClient) };
}

export function CoverPicker({ target, currentSrc, onClose }: { target: CoverTarget | null; currentSrc?: string | null; onClose: () => void }) {
  const open = Boolean(target);
  const [tab, setTab] = useState('upload');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<string | null>(null);
  const coverKey = target?.coverKey ?? '';

  const { choices, loading, connected } = useSpotifyChoices(target, open && tab === 'spotify');

  const releasePreview = useCallback(() => {
    if (previewRef.current) { URL.revokeObjectURL(previewRef.current); previewRef.current = null; }
  }, []);

  // Hedef değişince / kapanınca temizle.
  useEffect(() => {
    setTab('upload');
    setDraft(null);
    setError(null);
    setBusy(false);
    releasePreview();
  }, [coverKey, releasePreview]);
  useEffect(() => releasePreview, [releasePreview]);

  const pickFile = async (file: File | undefined | null) => {
    if (!file) return;
    setError(null);
    const invalid = validateCoverFile(file);
    if (invalid) { setError(invalid); return; }
    setBusy(true);
    try {
      const blob = await squareCropToBlob(file);
      releasePreview();
      const previewUrl = URL.createObjectURL(blob);
      previewRef.current = previewUrl;
      setDraft({ kind: 'upload', blob, previewUrl });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Görsel işlenemedi.');
    } finally {
      setBusy(false);
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    void pickFile(e.dataTransfer?.files?.[0]);
  };

  const save = async () => {
    if (!target || !draft) return;
    const store = usePlaylistCoverStore.getState();
    try {
      if (draft.kind === 'upload') { setBusy(true); await store.setUploadCover(target.coverKey, draft.blob); }
      else if (draft.kind === 'spotify') store.setSpotifyCover(target.coverKey, draft.url);
      else store.resetCover(target.coverKey);
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : 'Kapak kaydedilemedi.');
      return;
    }
    setBusy(false);
    usePlayerStore.getState().pushToast('Kapak güncellendi.', 'success');
    onClose();
  };

  const previewSrc = !draft ? currentSrc ?? null : draft.kind === 'upload' ? draft.previewUrl : draft.kind === 'spotify' ? draft.url : null;
  const selectedUrl = draft?.kind === 'spotify' ? draft.url : null;

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="cvp-overlay" />
        <Dialog.Content className="cvp" data-testid="cover-picker" aria-describedby="cvp-desc">
          <header className="cvp__head">
            <Dialog.Title className="cvp__title">KAPAĞI DEĞİŞTİR</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="cvp__close" aria-label="Kapat"><X strokeWidth={3} /></button>
            </Dialog.Close>
          </header>
          <Dialog.Description id="cvp-desc" className="cvp__sub">{target?.name}</Dialog.Description>

          <div className="cvp__body">
            <div className="cvp__preview" data-testid="cover-preview">
              <CoverImage src={previewSrc} title={target?.name ?? ''} seed={coverKey || 'cover'} alt={`${target?.name ?? ''} kapak önizlemesi`} />
            </div>

            <Tabs.Root value={tab} onValueChange={setTab} className="cvp__tabs">
              <Tabs.List className="cvp__tablist" aria-label="Kapak kaynağı">
                <Tabs.Trigger value="upload" className="cvp__tab">Cihazdan yükle</Tabs.Trigger>
                <Tabs.Trigger value="spotify" className="cvp__tab">Spotify'dan seç</Tabs.Trigger>
                <Tabs.Trigger value="auto" className="cvp__tab">Otomatik</Tabs.Trigger>
              </Tabs.List>

              <Tabs.Content value="upload" className="cvp__panel">
                <div className="cvp__drop" data-over={dragOver || undefined}
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)} onDrop={onDrop}>
                  <ImagePlus strokeWidth={2.5} aria-hidden="true" />
                  <p>Görseli buraya bırak</p>
                  <Button size="sm" variant="primary" onClick={() => inputRef.current?.click()} disabled={busy}>Görsel seç</Button>
                  <input ref={inputRef} type="file" accept={COVER_ACCEPT} className="sr-only" aria-label="Kapak görseli dosyası" data-testid="cover-file-input" tabIndex={-1}
                    onChange={(e) => { void pickFile(e.target.files?.[0]); e.target.value = ''; }} />
                </div>
                <p className="cvp__hint">PNG, JPEG, WebP ya da GIF. Ortadan kare kırpılır.</p>
              </Tabs.Content>

              <Tabs.Content value="spotify" className="cvp__panel">
                {choices.length > 0 ? (
                  <ul className="cvp__grid" aria-label="Spotify görselleri">
                    {choices.map((c) => (
                      <li key={c.url}>
                        <button type="button" className="cvp__cell" aria-pressed={selectedUrl === c.url} aria-label={`${c.label} görselini seç`}
                          onClick={() => { setError(null); setDraft({ kind: 'spotify', url: c.url }); }}>
                          <CoverImage src={c.url} title={c.label} seed={c.url} alt="" />
                          {c.own && <span className="cvp__own"><Sticker color="yellow" rotate={-4}>LİSTE KAPAĞI</Sticker></span>}
                          {selectedUrl === c.url && <span className="cvp__chosen" aria-hidden="true"><InkBurst color="yellow" size={64} rotate={-8} seed="chosen">SEÇİLDİ!</InkBurst></span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : loading ? (
                  <p className="cvp__empty" role="status">Görseller getiriliyor...</p>
                ) : (
                  <p className="cvp__empty" role="status">
                    {connected ? 'Bu liste için seçilebilecek Spotify görseli yok. Parçaları olan bir liste ya da cihazdan yükleme dene.' : "Spotify'a bağlı değilsin. Bağlanınca listenin ve albümlerin görselleri burada çıkar."}
                  </p>
                )}
              </Tabs.Content>

              <Tabs.Content value="auto" className="cvp__panel">
                <p className="cvp__hint">Çizgi roman kapağına dön. Spotify liste görseli varsa o kullanılır, yoksa liste adından üretilen kapak çıkar.</p>
                <Button size="sm" onClick={() => { setError(null); setDraft({ kind: 'auto' }); }} aria-pressed={draft?.kind === 'auto'}>Varsayılana dön</Button>
              </Tabs.Content>
            </Tabs.Root>
          </div>

          {error && <p className="cvp__error" role="alert">{error}</p>}

          <footer className="cvp__foot">
            <span className="cvp__note">Kapak yalnızca bu cihazda görünür.</span>
            <Button variant="ghost" onClick={onClose}>Vazgeç</Button>
            <Button variant="primary" onClick={() => void save()} disabled={!draft || busy}>Kaydet</Button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
