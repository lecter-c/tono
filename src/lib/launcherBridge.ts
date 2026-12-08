import { usePlayerStore } from '../store/playerStore';

const VOLUME_STEP = 0.05;
const MAX_CONSECUTIVE_ERRORS = 5;
const STATE_DEBOUNCE_MS = 300;

export async function detectLauncher(fetchImpl: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await fetchImpl('/api/health');
    if (!res.ok) return false;
    const body = (await res.json()) as { app?: unknown } | null;
    return Boolean(body && typeof body === 'object' && body.app === 'tono');
  } catch {
    return false;
  }
}

export function handleRemoteCommand(cmd: string): void {
  const st = usePlayerStore.getState();
  switch (cmd) {
    case 'toggle':
      void st.togglePlay();
      break;
    case 'next':
      void st.nextTrack();
      break;
    case 'prev':
      void st.prevTrack();
      break;
    case 'volUp':
      void st.setVolume(Math.min(1, st.playback.volume + VOLUME_STEP));
      break;
    case 'volDown':
      void st.setVolume(Math.max(0, st.playback.volume - VOLUME_STEP));
      break;
    case 'show':
      window.focus();
      break;
    default:
      break;
  }
}

/** Handles one parsed SSE payload; unknown commands are ignored. */
export function handleRemoteMessage(data: { cmd?: unknown; folderId?: unknown } | null): void {
  if (!data || typeof data.cmd !== 'string') return;
  if (data.cmd === 'libraryChanged') {
    if (typeof data.folderId === 'string' && data.folderId) {
      void usePlayerStore.getState().syncNativeFolder(data.folderId, { announce: true });
    }
    return;
  }
  handleRemoteCommand(data.cmd);
}

export function startLauncherBridge(): () => void {
  let stopped = false;
  let source: EventSource | null = null;
  let unsub: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  void detectLauncher().then((found) => {
    if (stopped || !found || typeof EventSource === 'undefined') return;

    const pushState = () => {
      const pb = usePlayerStore.getState().playback;
      void fetch('/api/remote/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: pb.currentTrack?.name ?? '',
          artist: pb.currentTrack?.artist ?? '',
          isPlaying: pb.isPlaying,
        }),
        keepalive: true,
      }).catch(() => undefined);
    };

    let errors = 0;
    const es = new EventSource('/api/remote/events');
    source = es;
    es.onopen = () => {
      errors = 0;
      pushState();
    };
    es.onmessage = (ev: MessageEvent) => {
      errors = 0;
      try {
        handleRemoteMessage(JSON.parse(String(ev.data)) as { cmd?: unknown; folderId?: unknown } | null);
      } catch {
        // ignore malformed payloads
      }
    };
    es.onerror = () => {
      errors += 1;
      if (errors >= MAX_CONSECUTIVE_ERRORS) {
        es.close();
        if (source === es) source = null;
      }
    };

    let lastId = usePlayerStore.getState().playback.currentTrack?.id;
    let lastPlaying = usePlayerStore.getState().playback.isPlaying;
    unsub = usePlayerStore.subscribe((st) => {
      const id = st.playback.currentTrack?.id;
      const playing = st.playback.isPlaying;
      if (id === lastId && playing === lastPlaying) return;
      lastId = id;
      lastPlaying = playing;
      if (timer) clearTimeout(timer);
      timer = setTimeout(pushState, STATE_DEBOUNCE_MS);
    });
  });

  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    timer = null;
    unsub?.();
    unsub = null;
    source?.close();
    source = null;
  };
}
