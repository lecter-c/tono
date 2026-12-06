import { Search, Heart, ListMusic, FileAudio } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

export function Sidebar() {
  const activeView = usePlayerStore((s) => s.activeView);
  const selectedPlaylistId = usePlayerStore((s) => s.selectedPlaylistId);
  const playlists = usePlayerStore((s) => s.playlists);
  const likedTotal = usePlayerStore((s) => s.likedTotal);
  const localTracksCount = usePlayerStore((s) => s.localTracks.length);
  const setActiveView = usePlayerStore((s) => s.setActiveView);
  const selectPlaylist = usePlayerStore((s) => s.selectPlaylist);
  const animatedBorder = useThemeStore((s) => s.theme.surface.animatedBorder);

  return (
    <aside
      className={`deck-panel flex shrink-0 flex-col overflow-hidden ${
        animatedBorder ? 'deck-panel-animated' : ''
      }`}
      style={{ width: 'var(--sidebar-width)' }}
    >
      <nav className="flex flex-col gap-1 p-3" aria-label="Ana Gezinme">
        <button
          type="button"
          onClick={() => setActiveView('search')}
          className={`uiverse-btn flex items-center justify-between rounded-md px-3 py-2 text-left text-sm ${
            activeView === 'search'
              ? 'deck-glow-border border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
              : 'border border-transparent text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Search className="h-4 w-4" />
            <span>Arama</span>
          </span>
          <kbd className="text-[10px] text-[var(--color-muted)]">/</kbd>
        </button>

        <button
          type="button"
          onClick={() => setActiveView('liked')}
          className={`uiverse-btn flex items-center justify-between rounded-md px-3 py-2 text-left text-sm ${
            activeView === 'liked'
              ? 'deck-glow-border border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
              : 'border border-transparent text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Heart className="h-4 w-4" />
            <span>Beğendiklerim</span>
          </span>
          <span className="tabular-nums text-xs text-[var(--color-muted)]">{likedTotal}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveView('local')}
          className={`uiverse-btn flex items-center justify-between rounded-md px-3 py-2 text-left text-sm ${
            activeView === 'local'
              ? 'deck-glow-border border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
              : 'border border-transparent text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <FileAudio className="h-4 w-4" />
            <span>Yerel Kütüphane</span>
          </span>
          <span className="tabular-nums text-xs text-[var(--color-muted)]">{localTracksCount}</span>
        </button>
      </nav>

      <div className="mx-3 border-t border-[var(--color-border)]" />

      <div className="flex items-center gap-2 px-4 pt-3 pb-1.5 text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
        <ListMusic className="h-3.5 w-3.5" />
        <span>Çalma Listelerim</span>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {playlists.length === 0 ? (
          <p className="px-3 py-2 text-xs text-[var(--color-muted)]">Liste bulunamadı.</p>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {playlists.map((pl) => {
              const isSelected = activeView === 'playlist' && selectedPlaylistId === pl.id;
              return (
                <li key={pl.id}>
                  <button
                    type="button"
                    onClick={() => void selectPlaylist(pl.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-1.5 text-left text-sm transition-colors ${
                      isSelected
                        ? 'deck-glow-text bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                        : 'text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)]'
                    }`}
                  >
                    <span className="truncate">{pl.name}</span>
                    <span className="tabular-nums shrink-0 text-[11px] text-[var(--color-muted)]">
                      {pl.trackCount}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
