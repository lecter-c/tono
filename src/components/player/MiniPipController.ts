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

const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const ICON_PREV = svg('<path d="M19 5v14L9 12z" fill="currentColor"/><path d="M5 5v14"/>');
const ICON_NEXT = svg('<path d="M5 5v14l10-7z" fill="currentColor"/><path d="M19 5v14"/>');
const ICON_PLAY = svg('<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>');
const ICON_PAUSE = svg('<path d="M8 5v14M16 5v14" stroke-width="3.5"/>');
const HEART_PATH = 'M12 20.5C5 15 3 11.6 3 8.7 3 6.2 4.9 4.5 7.1 4.5c1.9 0 3.7 1.1 4.9 3 1.2-1.9 3-3 4.9-3C19.1 4.5 21 6.2 21 8.7c0 2.9-2 6.3-9 11.8z';
const ICON_HEART = svg(`<path d="${HEART_PATH}"/>`);
const ICON_HEART_FILLED = svg(`<path d="${HEART_PATH}" fill="currentColor"/>`);

export const MINI_PIP_CSS = `
*{box-sizing:border-box;}
html,body{margin:0;height:100%;}
body{padding:10px 14px 14px 10px;background:var(--paper,#F3E9D2);color:var(--ink,#15120F);font-family:var(--font-ui,'Archivo Variable',Arial,sans-serif);font-weight:700;user-select:none;overflow:hidden;}
.pip-card{height:100%;background:var(--paper-white,#FFFBF0);border:3px solid var(--ink,#15120F);border-radius:0;box-shadow:var(--sh-4,4px) var(--sh-4,4px) 0 var(--ink,#15120F);padding:8px 10px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;min-width:0;}
.pip-meta{min-width:0;}
#pip-title{font-family:var(--font-comic,'Bangers',Impact,sans-serif);font-weight:400;font-size:20px;line-height:1.1;letter-spacing:.04em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
#pip-artist{font-family:var(--font-ui,'Archivo Variable',Arial,sans-serif);font-weight:700;font-size:12px;color:var(--ink,#15120F);opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;}
.pip-bar{height:8px;border:2px solid var(--ink,#15120F);border-radius:0;background:var(--paper,#F3E9D2);overflow:hidden;}
#pip-progress{height:100%;width:0%;background:var(--c-yellow,#FFCC1A);}
.pip-controls{display:flex;align-items:center;justify-content:center;gap:12px;}
.pip-btn{display:inline-flex;align-items:center;justify-content:center;width:36px;height:34px;padding:0;background:var(--paper-white,#FFFBF0);color:var(--ink,#15120F);border:2px solid var(--ink,#15120F);border-radius:0;box-shadow:var(--sh-2,2px) var(--sh-2,2px) 0 var(--ink,#15120F);cursor:pointer;font:inherit;}
.pip-btn:hover{background:var(--paper,#F3E9D2);}
.pip-btn:active{transform:translate(2px,2px);box-shadow:0 0 0 var(--ink,#15120F);}
.pip-btn:focus-visible{outline:3px solid var(--c-red,#E2402C);outline-offset:2px;}
.pip-btn-play{width:48px;height:40px;background:var(--c-yellow,#FFCC1A);border-width:3px;box-shadow:var(--sh-3,3px) var(--sh-3,3px) 0 var(--ink,#15120F);}
.pip-btn-play:hover{background:var(--c-yellow,#FFCC1A);}
.pip-btn-play svg{width:24px;height:24px;}
#pip-like[aria-pressed="true"]{color:var(--c-red,#E2402C);}
`;

export function buildMiniPipMarkup(): string {
  return `
    <div class="pip-card">
      <div class="pip-meta">
        <div id="pip-title">Parça seçilmedi</div>
        <div id="pip-artist">—</div>
      </div>
      <div class="pip-bar"><div id="pip-progress"></div></div>
      <div class="pip-controls">
        <button id="pip-prev" class="pip-btn" aria-label="Önceki">${ICON_PREV}</button>
        <button id="pip-play" class="pip-btn pip-btn-play" aria-label="Oynat / Duraklat">${ICON_PLAY}</button>
        <button id="pip-next" class="pip-btn" aria-label="Sonraki">${ICON_NEXT}</button>
        <button id="pip-like" class="pip-btn" aria-label="Beğen">${ICON_HEART}</button>
      </div>
    </div>
  `;
}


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
    ['--paper', '#F3E9D2'],
    ['--paper-white', '#FFFBF0'],
    ['--ink', '#15120F'],
    ['--line', '#15120F'],
    ['--c-yellow', '#FFCC1A'],
    ['--c-red', '#E2402C'],
    ['--font-comic', "'Bangers', Impact, sans-serif"],
    ['--font-ui', "'Archivo Variable', Arial, sans-serif"],
    ['--shadow-scale', '1'],
    ['--sh-2', '2px'],
    ['--sh-3', '3px'],
    ['--sh-4', '4px'],
    ['--sh-5', '5px'],
  ];
  const applyColors = () => {
    const rootStyle = getComputedStyle(document.documentElement);
    for (const [name, fallback] of COLOR_VARS) {
      doc.documentElement.style.setProperty(name, rootStyle.getPropertyValue(name).trim() || fallback);
    }
  };
  applyColors();

  // The PiP document has its own <head>: copy the @font-face sources (Vite dev: <style>, build: <link>).
  const fontNodes = document.querySelectorAll<HTMLStyleElement | HTMLLinkElement>('style, link[rel="stylesheet"]');
  fontNodes.forEach((node) => {
    if (node instanceof HTMLLinkElement) {
      const link = doc.createElement('link');
      link.rel = 'stylesheet';
      link.href = node.href;
      doc.head.appendChild(link);
    } else if ((node.textContent ?? '').includes('@font-face')) {
      const style = doc.createElement('style');
      style.textContent = node.textContent;
      doc.head.appendChild(style);
    }
  });
  const pipStyle = doc.createElement('style');
  pipStyle.textContent = MINI_PIP_CSS;
  doc.head.appendChild(pipStyle);

  doc.body.innerHTML = buildMiniPipMarkup();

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
    if (playBtn) playBtn.innerHTML = pb.isPlaying ? ICON_PAUSE : ICON_PLAY;
    if (likeBtn) {
      const isLocalTrack = Boolean(track?.localUrl || track?.isLocal);
      const liked = track
        ? isLocalTrack
          ? st.localLikedIds.has(track.id)
          : st.savedTrackIds.has(track.id)
        : false;
      likeBtn.innerHTML = liked ? ICON_HEART_FILLED : ICON_HEART;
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
