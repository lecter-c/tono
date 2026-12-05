import { usePlayerStore } from '../../store/playerStore';

interface DocumentPictureInPictureApi {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
  window?: Window | null;
}

export function isDocumentPipSupported(): boolean {
  return typeof window !== 'undefined' && 'documentPictureInPicture' in window;
}

export async function openMiniPipDeck(): Promise<boolean> {
  if (!isDocumentPipSupported()) return false;
  const api = (window as unknown as { documentPictureInPicture: DocumentPictureInPictureApi })
    .documentPictureInPicture;

  if (api.window && !api.window.closed) {
    api.window.focus();
    return true;
  }

  const pipWin = await api.requestWindow({ width: 340, height: 164 });
  const doc = pipWin.document;
  doc.title = 'Müzik · Mini Deck';

  const rootStyle = getComputedStyle(document.documentElement);
  const bg = rootStyle.getPropertyValue('--color-bg').trim() || '#090b10';
  const surface = rootStyle.getPropertyValue('--color-surface').trim() || '#0e131e';
  const text = rootStyle.getPropertyValue('--color-text').trim() || '#eef2ff';
  const muted = rootStyle.getPropertyValue('--color-muted').trim() || '#7b8aa6';
  const accent = rootStyle.getPropertyValue('--color-accent').trim() || '#38bdf8';
  const border = rootStyle.getPropertyValue('--color-border').trim() || '#232e46';

  doc.body.style.cssText = `margin:0;padding:12px;background:${bg};color:${text};font-family:system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;justify-content:space-between;height:100vh;box-sizing:border-box;user-select:none;`;
  doc.body.innerHTML = `
    <div style="background:${surface};border:1px solid ${border};border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:10px;height:100%;box-sizing:border-box;justify-content:space-between;">
      <div style="min-width:0;">
        <div id="pip-title" style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Parça seçilmedi</div>
        <div id="pip-artist" style="font-size:11px;color:${muted};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;">—</div>
      </div>
      <div style="display:flex;align-items:center;justify-content:center;gap:12px;">
        <button id="pip-prev" style="background:transparent;border:1px solid ${border};color:${text};border-radius:8px;padding:6px 12px;cursor:pointer;font-size:12px;">⏮</button>
        <button id="pip-play" style="background:${accent};border:none;color:#000;border-radius:8px;padding:6px 18px;cursor:pointer;font-size:12px;font-weight:700;">▶</button>
        <button id="pip-next" style="background:transparent;border:1px solid ${border};color:${text};border-radius:8px;padding:6px 12px;cursor:pointer;font-size:12px;">⏭</button>
      </div>
    </div>
  `;

  const titleEl = doc.getElementById('pip-title');
  const artistEl = doc.getElementById('pip-artist');
  const playBtn = doc.getElementById('pip-play');
  const prevBtn = doc.getElementById('pip-prev');
  const nextBtn = doc.getElementById('pip-next');

  const sync = () => {
    const pb = usePlayerStore.getState().playback;
    if (titleEl) titleEl.textContent = pb.currentTrack ? pb.currentTrack.name : 'Parça seçilmedi';
    if (artistEl) artistEl.textContent = pb.currentTrack ? pb.currentTrack.artist : '—';
    if (playBtn) playBtn.textContent = pb.isPlaying ? '⏸' : '▶';
  };
  sync();

  const unsub = usePlayerStore.subscribe(sync);
  prevBtn?.addEventListener('click', () => void usePlayerStore.getState().prevTrack());
  playBtn?.addEventListener('click', () => void usePlayerStore.getState().togglePlay());
  nextBtn?.addEventListener('click', () => void usePlayerStore.getState().nextTrack());
  pipWin.addEventListener('pagehide', () => unsub());

  return true;
}
