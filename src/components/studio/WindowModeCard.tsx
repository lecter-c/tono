import { useEffect, useState } from 'react';
import { getWindowMode, isWebViewHost, switchWindowMode, type WindowModeInfo } from '../../lib/windowMode';
import { usePlayerStore } from '../../store/playerStore';
import { Button } from '../ui/kit';
import { StudioCard } from './StudioPrimitives';

export function WindowModeCard({ searchQuery }: { searchQuery: string }) {
  const [info, setInfo] = useState<WindowModeInfo | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const inWebView = isWebViewHost();

  useEffect(() => {
    let alive = true;
    void getWindowMode().then((res) => {
      if (!alive) return;
      setInfo(res);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const handleSwitch = async () => {
    if (!window.confirm('Tono yeni pencerede açılacak. Devam edilsin mi?')) return;
    setBusy(true);
    const res = await switchWindowMode(inWebView ? 'chrome' : 'webview');
    setBusy(false);
    if (!res.ok) usePlayerStore.getState().pushToast(res.error, 'error');
  };

  const unavailable = !inWebView && info !== null && !info.webviewAvailable;

  return (
    <StudioCard title="Pencere" defaultOpen={false} searchQuery={searchQuery} keywords="pencere webview chrome tarayıcı medya simge">
      {loaded && !info ? (
        <p className="text-[11px] text-[var(--color-muted)]">Bu özellik Tono.exe ile açıldığında kullanılabilir.</p>
      ) : (
        <>
          <p className="text-xs font-medium text-[var(--color-text)]">
            {inWebView ? 'Şu an: Tono penceresi' : 'Şu an: Chrome penceresi'}
          </p>
          <p className="text-[11px] text-[var(--color-muted)]">
            Tono penceresi, Windows medya penceresinde ve görev çubuğunda Chrome yerine Tono olarak görünür. Ayarların ve Spotify girişin yeni pencereye taşınır. Spotify'ın DRM gereksinimi nedeniyle bu pencerede Spotify çalışmazsa Chrome'a geri dönebilirsin.
          </p>
          {info && (
            <>
              <Button size="sm" className="w-full" disabled={unavailable || busy} onClick={() => void handleSwitch()}>
                {inWebView ? 'Chrome penceresine dön' : 'Tono penceresine geç'}
              </Button>
              {unavailable && <p className="text-[11px] text-[var(--color-muted)]">WebView2 bulunamadı</p>}
            </>
          )}
        </>
      )}
    </StudioCard>
  );
}
