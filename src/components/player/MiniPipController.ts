import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

interface DocumentPictureInPictureApi {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
  window?: Window | null;
}

export function isDocumentPipSupported(): boolean {
  return typeof window !== 'undefined' && 'documentPictureInPicture' in window;
}

const VOLUME_STEP = 0.05;

let pendingOpen: Promise<boolean> | null = null;

export function openMiniPipDeck(): Promise<boolean> {
  if (pendingOpen) return pendingOpen;
  const p = openMiniPipDeckInner().finally(() => {
    if (pendingOpen === p) pendingOpen = null;
  });
  pendingOpen = p;
  return p;
}

async function openMiniPipDeckInner(): Promise<boolean> {
  if (!isDocumentPipSupported()) return false;
  const api = (window as unknown as { documentPictureInPicture: DocumentPictureInPictureApi })
    .documentPictureInPicture;

  if (api.window && !api.window.closed) {
    api.window.focus();
    return true;
  }

  const pipWin = await api.requestWindow({ width: 360, height: 184 });
  const doc = pipWin.document;
  doc.title = 'Tono · Mini Deck';

  // Colors live in CSS variables on the PiP root so a theme change only re-copies the values.
  const COLOR_VARS: Array<[string, string]> = [
    ['--color-bg', '#090b10'],
    ['--color-surface', '#0e131e'],
    ['--color-text', '#eef2ff'],
    ['--color-muted', '#7b8aa6'],
    ['--color-accent', '#38bdf8'],
    ['--color-border', '#232e46'],
  ];
  const applyColors = () => {
    const rootStyle = getComputedStyle(document.documentElement);
    for (const [name, fallback] of COLOR_VARS) {
      doc.documentElement.style.setProperty(name, rootStyle.getPropertyValue(name).trim() || fallback);
    }
  };
  applyColors();

  const btn = 'background:transparent;border:1px solid var(--color-border);color:var(--color-text);border-radius:8px;padding:6px 12px;cursor:pointer;font-size:12px;';
  doc.body.style.cssText = `margin:0;padding:12px;background:var(--color-bg);color:var(--color-text);font-family:system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;justify-content:space-between;height:100vh;box-sizing:border-box;user-select:none;`;
  doc.body.innerHTML = `
    <div style="background:var(--color-surface);border:1px solid var(--color-border);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px;height:100%;box-sizing:border-box;justify-content:space-between;">
      <div style="min-width:0;">
        <div id="pip-title" style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Parça seçilmedi</div>
        <div id="pip-artist" style="font-size:11px;color:var(--color-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;">—</div>
      </div>
      <div style="height:3px;border-radius:2px;background:var(--color-border);overflow:hidden;">
        <div id="pip-progress" style="height:100%;width:0%;background:var(--color-accent);"></div>
      </div>
      <div style="display:flex;align-items:center;justify-content:center;gap:10px;">
        <button id="pip-prev" aria-label="Önceki" style="${btn}">⏮</button>
        <button id="pip-play" aria-label="Oynat / Duraklat" style="background:var(--color-accent);border:none;color:#000;border-radius:8px;padding:6px 18px;cursor:pointer;font-size:12px;font-weight:700;">▶</button>
        <button id="pip-next" aria-label="Sonraki" style="${btn}">⏭</button>
        <button id="pip-like" aria-label="Beğen" style="${btn}">♡</button>
      </div>
    </div>
  `;

  const titleEl = doc.getElementById('pip-title');
  const artistEl = doc.getElementById('pip-artist');
  const playBtn = doc.getElementById('pip-play');
  const prevBtn = doc.getElementById('pip-prev');
  const nextBtn = doc.getElementById('pip-next');
  const likeBtn = doc.getElementById('pip-like');
  const progressEl = doc.getElementById('pip-progress');

  const sync = () => {
    const st = usePlayerStore.getState();
    const pb = st.playback;
    const track = pb.currentTrack;
    if (titleEl) titleEl.textContent = track ? track.name : 'Parça seçilmedi';
    if (artistEl) artistEl.textContent = track ? track.artist : '—';
    if (playBtn) playBtn.textContent = pb.isPlaying ? '⏸' : '▶';
    if (likeBtn) {
      const isLocalTrack = Boolean(track?.localUrl || track?.isLocal);
      const liked = track
        ? isLocalTrack
          ? st.localLikedIds.has(track.id)
          : st.savedTrackIds.has(track.id)
        : false;
      likeBtn.textContent = liked ? '♥' : '♡';
      likeBtn.setAttribute('aria-pressed', String(liked));
    }
  };
  sync();

  let raf = 0;
  let closed = false;
  const tick = () => {
    if (closed) return;
    const pb = usePlayerStore.getState().playback;
    if (progressEl) {
      const pos = pb.positionMs + (pb.isPlaying ? Date.now() - pb.positionUpdatedAt : 0);
      const ratio = pb.durationMs > 0 ? Math.min(1, Math.max(0, pos / pb.durationMs)) : 0;
      progressEl.style.width = `${(ratio * 100).toFixed(2)}%`;
    }
    raf = pipWin.requestAnimationFrame(tick);
  };
  raf = pipWin.requestAnimationFrame(tick);

  const unsub = usePlayerStore.subscribe(sync);
  let themeTimer: ReturnType<typeof setTimeout> | null = null;
  const unsubTheme = useThemeStore.subscribe(() => {
    // Let the main document apply the new theme variables first.
    if (themeTimer) clearTimeout(themeTimer);
    themeTimer = setTimeout(applyColors, 50);
  });

  prevBtn?.addEventListener('click', () => void usePlayerStore.getState().prevTrack());
  playBtn?.addEventListener('click', () => void usePlayerStore.getState().togglePlay());
  nextBtn?.addEventListener('click', () => void usePlayerStore.getState().nextTrack());
  likeBtn?.addEventListener('click', () => {
    const track = usePlayerStore.getState().playback.currentTrack;
    if (track) void usePlayerStore.getState().toggleLike(track);
  });

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const st = usePlayerStore.getState();
    const v = st.playback.volume;
    const next = e.deltaY < 0 ? Math.min(1, v + VOLUME_STEP) : Math.max(0, v - VOLUME_STEP);
    void st.setVolume(next);
  };
  doc.addEventListener('wheel', onWheel, { passive: false });

  const onKeyDown = (e: KeyboardEvent) => {
    const st = usePlayerStore.getState();
    if (e.code === 'Space') {
      e.preventDefault();
      void st.togglePlay();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      void st.prevTrack();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      void st.nextTrack();
    }
  };
  doc.addEventListener('keydown', onKeyDown);
  // Space on a focused button would otherwise also fire its click on keyup.
  doc.addEventListener('keyup', (e) => {
    if (e.code === 'Space') e.preventDefault();
  });

  pipWin.addEventListener('pagehide', () => {
    closed = true;
    pipWin.cancelAnimationFrame(raf);
    if (themeTimer) clearTimeout(themeTimer);
    unsub();
    unsubTheme();
  });

  return true;
}
