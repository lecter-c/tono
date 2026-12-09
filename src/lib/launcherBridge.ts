import { usePlayerStore } from '../store/playerStore';

const VOLUME_STEP = 0.05;
const MAX_CONSECUTIVE_ERRORS = 5;
const STATE_DEBOUNCE_MS = 300;
const RECONNECT_BASE_MS = 1000;
const RECONNECT_MAX_MS = 30000;
/** A connection must stay open this long (or deliver a message) before the backoff resets. */
const STABLE_OPEN_MS = 5000;

type LauncherProbe = 'yes' | 'no' | 'error';

/** 'error' = transient failure (network / 5xx); callers must not treat it as a permanent "no". */
async function probeLauncher(fetchImpl: typeof fetch): Promise<LauncherProbe> {
  let res: Response;
  try {
    res = await fetchImpl('/api/health');
  } catch {
    return 'error';
  }
  if (typeof res.status === 'number' && res.status >= 500) return 'error';
  if (!res.ok) return 'no';
  try {
    const body = (await res.json()) as { app?: unknown } | null;
    return body && typeof body === 'object' && body.app === 'tono' ? 'yes' : 'no';
  } catch {
    return 'no';
  }
}

/** Never caches a negative result, so a transient network error does not stick. */
export async function detectLauncher(fetchImpl: typeof fetch = fetch): Promise<boolean> {
  return (await probeLauncher(fetchImpl)) === 'yes';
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
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let stableTimer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;
  let connected = false;
  let detected = false;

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

  const clearStable = () => {
    if (stableTimer) clearTimeout(stableTimer);
    stableTimer = null;
  };

  const clearRetry = () => {
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null;
  };

  const scheduleReconnect = () => {
    if (stopped || retryTimer) return;
    const delay = Math.min(RECONNECT_BASE_MS * 2 ** attempt, RECONNECT_MAX_MS);
    attempt += 1;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      void connect();
    }, delay);
  };

  const openSource = () => {
    if (stopped || typeof EventSource === 'undefined') return;
    source?.close();
    let errors = 0;
    const es = new EventSource('/api/remote/events');
    source = es;
    es.onopen = () => {
      errors = 0;
      connected = true;
      clearStable();
      stableTimer = setTimeout(() => {
        stableTimer = null;
        if (source === es) attempt = 0;
      }, STABLE_OPEN_MS);
      pushState();
    };
    es.onmessage = (ev: MessageEvent) => {
      errors = 0;
      attempt = 0;
      try {
        handleRemoteMessage(JSON.parse(String(ev.data)) as { cmd?: unknown; folderId?: unknown } | null);
      } catch {
        // ignore malformed payloads
      }
    };
    es.onerror = () => {
      connected = false;
      clearStable();
      errors += 1;
      const closed = es.readyState === (typeof EventSource.CLOSED === 'number' ? EventSource.CLOSED : 2);
      if (closed || errors >= MAX_CONSECUTIVE_ERRORS) {
        es.close();
        if (source === es) source = null;
        scheduleReconnect();
      }
    };
  };

  const subscribeStore = () => {
    if (unsub) return;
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
  };

  const connect = async () => {
    if (stopped) return;
    if (!detected) {
      const probe = await probeLauncher(fetch);
      if (stopped) return;
      if (probe === 'no') return;
      if (probe === 'error') {
        scheduleReconnect();
        return;
      }
      detected = true;
    }
    if (typeof EventSource === 'undefined') return;
    subscribeStore();
    openSource();
  };

  const retryNow = () => {
    if (stopped || connected) return;
    clearRetry();
    attempt = 0;
    void connect();
  };
  const onVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') retryNow();
  };
  window.addEventListener('online', retryNow);
  document.addEventListener('visibilitychange', onVisibility);

  void connect();

  return () => {
    stopped = true;
    window.removeEventListener('online', retryNow);
    document.removeEventListener('visibilitychange', onVisibility);
    if (timer) clearTimeout(timer);
    timer = null;
    clearRetry();
    clearStable();
    unsub?.();
    unsub = null;
    source?.close();
    source = null;
  };
}
