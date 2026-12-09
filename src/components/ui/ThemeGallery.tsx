import { useMemo, useState } from 'react';
import * as Switch from '@radix-ui/react-switch';
import { Search, X } from 'lucide-react';
import { BUILT_IN_PRESETS, ZINE_PRESET_IDS } from '../../data/presets';
import { isLightTheme, matchesThemeQuery } from '../../data/themeCatalogMeta';
import { useThemeStore } from '../../store/themeStore';
import type { ThemePreset } from '../../types/theme';
import { ThemeGalleryCard } from './ThemeGalleryCard';

type ThemeFilter = 'all' | 'favorites' | 'dark' | 'light' | 'custom';

const FILTER_TABS: Array<{ id: ThemeFilter; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'favorites', label: 'Favoriler' },
  { id: 'dark', label: 'Koyu' },
  { id: 'light', label: 'Açık' },
  { id: 'custom', label: 'Özel' },
];

export function ThemeGallery({
  onSelect,
  externalSearch = '',
  showSearch = true,
  allowDeleteCustom = false,
}: {
  onSelect?: (presetId: string) => void;
  externalSearch?: string;
  showSearch?: boolean;
  allowDeleteCustom?: boolean;
}) {
  const activePresetId = useThemeStore((s) => s.activePresetId);
  const customPresets = useThemeStore((s) => s.customPresets);
  const favoritePresetIds = useThemeStore((s) => s.favoritePresetIds);
  const recentPresetIds = useThemeStore((s) => s.recentPresetIds);
  const preserveLayoutOnPreset = useThemeStore((s) => s.preserveLayoutOnPreset);
  const applyPreset = useThemeStore((s) => s.applyPreset);
  const toggleFavoritePreset = useThemeStore((s) => s.toggleFavoritePreset);
  const setPreserveLayoutOnPreset = useThemeStore((s) => s.setPreserveLayoutOnPreset);
  const deleteCustomPreset = useThemeStore((s) => s.deleteCustomPreset);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ThemeFilter>('all');
  const effectiveQuery = externalSearch || query;

  const allPresets = useMemo<ThemePreset[]>(
    () => [...BUILT_IN_PRESETS, ...customPresets],
    [customPresets]
  );

  const favSet = useMemo(() => new Set(favoritePresetIds), [favoritePresetIds]);

  const recentPresets = useMemo(
    () =>
      recentPresetIds
        .map((id) => allPresets.find((p) => p.id === id))
        .filter((p): p is ThemePreset => Boolean(p)),
    [recentPresetIds, allPresets]
  );

  const filtered = useMemo(() => {
    return allPresets.filter((p) => {
      if (filter === 'favorites' && !favSet.has(p.id)) return false;
      if (filter === 'dark' && isLightTheme(p.theme)) return false;
      if (filter === 'light' && !isLightTheme(p.theme)) return false;
      if (filter === 'custom' && p.builtIn) return false;
      return matchesThemeQuery(p, effectiveQuery);
    });
  }, [allPresets, filter, favSet, effectiveQuery]);

  const handlePick = (id: string) => {
    applyPreset(id);
    onSelect?.(id);
  };

  // Gruplama: Çizgi Roman (en üstte), Özel, Arşiv (eski; katlanmış).
  const comicList = useMemo(() => filtered.filter((p) => ZINE_PRESET_IDS.includes(p.id)), [filtered]);
  const customList = useMemo(() => filtered.filter((p) => !p.builtIn), [filtered]);
  const archiveList = useMemo(
    () => filtered.filter((p) => p.builtIn && !ZINE_PRESET_IDS.includes(p.id)),
    [filtered]
  );
  const [archiveOpen, setArchiveOpen] = useState(false);
  const archiveForcedOpen =
    filter !== 'all' || Boolean(effectiveQuery) || archiveList.some((p) => p.id === activePresetId);

  const renderCards = (list: ThemePreset[]) => (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {list.map((p) => (
        <ThemeGalleryCard
          key={p.id}
          preset={p}
          active={activePresetId === p.id}
          isFav={favSet.has(p.id)}
          allowDeleteCustom={allowDeleteCustom}
          onPick={handlePick}
          onToggleFavorite={toggleFavoritePreset}
          onDeleteCustom={deleteCustomPreset}
        />
      ))}
    </div>
  );

  const groupLabelClass =
    'px-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--color-muted)]';


  return (
    <div data-theme-gallery="true" className="space-y-2.5">
      {showSearch && (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tema, renk veya materyal ara..."
            aria-label="Tema ara"
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] py-1.5 pr-7 pl-8 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]"
          />
          {query && (
            <button
              type="button"
              aria-label="Tema aramasını temizle"
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-text)]"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Tema filtreleri">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(tab.id)}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] transition-colors ${
                active
                  ? 'border-[var(--color-accent)] bg-[var(--color-surface-elevated)] font-medium text-[var(--color-accent)]'
                  : 'border-[var(--color-border)] bg-[var(--color-bg)]/50 text-[var(--color-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              {tab.label}
              {tab.id === 'favorites' && favoritePresetIds.length > 0 ? ` (${favoritePresetIds.length})` : ''}
              {tab.id === 'custom' && customPresets.length > 0 ? ` (${customPresets.length})` : ''}
            </button>
          );
        })}
      </div>

      {filter === 'all' && !effectiveQuery && recentPresets.length > 0 && (
        <div className="space-y-1">
          <div className="px-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
            Son Kullanılanlar
          </div>
          <div className="flex flex-wrap gap-1">
            {recentPresets.map((p) => (
              <button
                key={`recent-${p.id}`}
                type="button"
                onClick={() => handlePick(p.id)}
                className={`flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                  activePresetId === p.id
                    ? 'border-[var(--color-accent)] bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                    : 'border-[var(--color-border)] bg-[var(--color-bg)]/50 text-[var(--color-text)] hover:border-[var(--color-accent)]/60'
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.theme.colors.accent }} />
                <span className="max-w-[110px] truncate">{p.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[var(--color-border)] px-3 py-5 text-center text-xs text-[var(--color-muted)]">
          Eşleşen tema bulunamadı.
        </div>
      ) : (
        <div className="space-y-3">
          {comicList.length > 0 && (
            <section className="space-y-1" aria-label="Çizgi Roman temaları">
              <div className={groupLabelClass}>Çizgi Roman</div>
              {renderCards(comicList)}
            </section>
          )}
          {customList.length > 0 && (
            <section className="space-y-1" aria-label="Özel temalar">
              <div className={groupLabelClass}>Özel</div>
              {renderCards(customList)}
            </section>
          )}
          {archiveList.length > 0 && (
            <details
              className="space-y-1"
              open={archiveOpen || archiveForcedOpen}
              onToggle={(e) => setArchiveOpen(e.currentTarget.open)}
            >
              <summary className={`${groupLabelClass} cursor-pointer`}>
                Arşiv (eski) · {archiveList.length}
              </summary>
              <div className="pt-1">{renderCards(archiveList)}</div>
            </details>
          )}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-[var(--color-border)] pt-2 text-xs">
        <span className="text-[var(--color-text)]">Yerleşimimi koru</span>
        <Switch.Root
          checked={preserveLayoutOnPreset}
          onCheckedChange={setPreserveLayoutOnPreset}
          aria-label="Yerleşimimi koru"
          className="uiverse-toggle relative h-5 w-9 rounded-full bg-[var(--color-border)] data-[state=checked]:bg-[var(--color-accent)]"
        >
          <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-[18px]" />
        </Switch.Root>
      </div>
    </div>
  );
}
