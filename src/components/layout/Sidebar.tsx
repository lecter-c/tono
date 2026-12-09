import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import '../../styles/comic-shell.css';

export function Sidebar() {
  const activeView = usePlayerStore((s) => s.activeView);
  const selectedPlaylistId = usePlayerStore((s) => s.selectedPlaylistId);
  const playlists = usePlayerStore((s) => s.playlists);
  const likedTotal = usePlayerStore((s) => s.likedTotal);
  const localTracksCount = usePlayerStore((s) => s.localTracks.length);
  const setActiveView = usePlayerStore((s) => s.setActiveView);
  const selectPlaylist = usePlayerStore((s) => s.selectPlaylist);
  const animatedBorder = useThemeStore((s) => s.theme.surface.animatedBorder);

  const navItems = [
    { view: 'search' as const, label: 'Arama', aside: '/' },
    { view: 'liked' as const, label: 'Beğendiklerim', aside: String(likedTotal) },
    { view: 'local' as const, label: 'Yerel Kütüphane', aside: String(localTracksCount) },
  ];

  return (
    <aside
      className={`deck-panel comic-side flex shrink-0 flex-col overflow-hidden ${
        animatedBorder ? 'deck-panel-animated' : ''
      }`}
      style={{ width: 'var(--sidebar-width)' }}
    >
      <nav className="flex flex-col py-2" aria-label="Ana Gezinme">
        {navItems.map((item) => (
          <button
            key={item.view}
            type="button"
            onClick={() => setActiveView(item.view)}
            data-active={activeView === item.view}
            className="comic-side__item"
          >
            <span>{item.label}</span>
            <span className="comic-side__count">{item.aside}</span>
          </button>
        ))}
      </nav>

      <hr className="comic-side__rule" />

      <div className="comic-kicker comic-side__kicker">Çalma Listelerim</div>

      <div className="flex-1 overflow-y-auto pb-3">
        {playlists.length === 0 ? (
          <p className="px-4 py-2 text-xs font-semibold text-[var(--color-muted)]">Liste bulunamadı.</p>
        ) : (
          <ul className="flex flex-col">
            {playlists.map((pl) => {
              const isSelected = activeView === 'playlist' && selectedPlaylistId === pl.id;
              return (
                <li key={pl.id}>
                  <button
                    type="button"
                    onClick={() => void selectPlaylist(pl.id)}
                    data-active={isSelected}
                    className="comic-side__item"
                  >
                    <span className="truncate">{pl.name}</span>
                    <span className="comic-side__count">{pl.trackCount}</span>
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
