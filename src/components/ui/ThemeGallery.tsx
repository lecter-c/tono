import { useMemo, useState } from 'react';
import * as Switch from '@radix-ui/react-switch';
import { Search, X } from 'lucide-react';
import { InkRule } from '../comic';
import { BUILT_IN_PRESETS, COMIC_CONVERTED_PRESET_IDS, PRESET_TAGLINES, ZINE_PRESET_IDS } from '../../data/presets';
import { isLightTheme, matchesThemeQuery } from '../../data/themeCatalogMeta';
import { useThemeStore } from '../../store/themeStore';
import type { ShellDesign, ThemePreset } from '../../types/theme';
import { ThemeGalleryCard } from './ThemeGalleryCard';

type ThemeFilter = 'all' | 'favorites' | 'dark' | 'light' | 'custom';

const FILTER_TABS: Array<{ id: ThemeFilter; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'favorites', label: 'Favoriler' },
  { id: 'dark', label: 'Gece' },
  { id: 'light', label: 'Kâğıt' },
  { id: 'custom', label: 'Özel' },
];

type ShellFilter = 'all' | ShellDesign;

const SHELL_FILTER_TABS: Array<{ id: ShellFilter; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'hardware', label: 'Klasik' },
  { id: 'editorial', label: 'Gazete' },
  { id: 'tactical', label: 'Manga' },
  { id: 'spatial', label: 'Kolaj' },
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
  const [shellFilter, setShellFilter] = useState<ShellFilter>('all');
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
      if (shellFilter !== 'all' && p.theme.layout.shellDesign !== shellFilter) return false;
      return matchesThemeQuery(p, effectiveQuery);
    });
  }, [allPresets, filter, shellFilter, favSet, effectiveQuery]);

  const handlePick = (id: string) => {
    applyPreset(id);
    onSelect?.(id);
  };

  // Gruplama: Çizgi Roman (5 zine), Baskı Atölyesi (çevrilmiş 35 tema), Özel.
  const comicList = useMemo(() => filtered.filter((p) => ZINE_PRESET_IDS.includes(p.id)), [filtered]);
  const workshopList = useMemo(
    () => filtered.filter((p) => COMIC_CONVERTED_PRESET_IDS.includes(p.id)),
    [filtered]
  );
  const customList = useMemo(() => filtered.filter((p) => !p.builtIn), [filtered]);

  const renderCards = (list: ThemePreset[], size: 'big' | 'small') => (
    <div className={size === 'big' ? 'tg-grid tg-grid--big' : 'tg-grid tg-grid--small'}>
      {list.map((p) => (
        <ThemeGalleryCard
          key={p.id}
          preset={p}
          tagline={PRESET_TAGLINES[p.id]}
          active={activePresetId === p.id}
          isFav={favSet.has(p.id)}
          allowDeleteCustom={allowDeleteCustom}
          size={size}
          onPick={handlePick}
          onToggleFavorite={toggleFavoritePreset}
          onDeleteCustom={deleteCustomPreset}
        />
      ))}
    </div>
  );

  const groupLabelClass = 'tg-group comic-kicker';


  return (
    <div data-theme-gallery="true" className="tg space-y-3">
      {showSearch && (
        <div className="tg-search">
          <Search className="tg-search__icon" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tema, renk veya materyal ara..."
            aria-label="Tema ara"
            className="tg-search__input"
          />
          {query && (
            <button
              type="button"
              aria-label="Tema aramasını temizle"
              onClick={() => setQuery('')}
              className="tg-search__clear"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      )}

      <div className="tg-filters" role="group" aria-label="Tema filtreleri">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(tab.id)}
              className="tg-filter"
            >
              {tab.label}
              {tab.id === 'favorites' && favoritePresetIds.length > 0 ? ` (${favoritePresetIds.length})` : ''}
              {tab.id === 'custom' && customPresets.length > 0 ? ` (${customPresets.length})` : ''}
            </button>
          );
        })}
      </div>

      <div className="tg-filters tg-filters--shell" role="group" aria-label="Kabuk filtreleri">
        {SHELL_FILTER_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={shellFilter === tab.id}
            onClick={() => setShellFilter(tab.id)}
            className="tg-filter"
            data-shell-filter={tab.id}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filter === 'all' && !effectiveQuery && recentPresets.length > 0 && (
        <div className="space-y-1.5">
          <div className={groupLabelClass}>Son Kullanılanlar</div>
          <div className="tg-recent">
            {recentPresets.map((p) => (
              <button
                key={`recent-${p.id}`}
                type="button"
                onClick={() => handlePick(p.id)}
                data-active={activePresetId === p.id || undefined}
                className="tg-recent__item"
              >
                <span className="tg-recent__dot" style={{ backgroundColor: p.theme.colors.accent }} />
                <span className="max-w-[110px] truncate">{p.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="tg-empty">
          Eşleşen tema bulunamadı.
        </div>
      ) : (
        <div className="space-y-3">
          {comicList.length > 0 && (
            <section className="space-y-2" aria-label="Çizgi Roman temaları">
              <div className={groupLabelClass}>Çizgi Roman</div>
              {renderCards(comicList, 'big')}
            </section>
          )}
          {workshopList.length > 0 && (
            <section className="space-y-2" aria-label="Baskı Atölyesi temaları">
              <div className={groupLabelClass}>Baskı Atölyesi · {workshopList.length}</div>
              {renderCards(workshopList, 'small')}
            </section>
          )}
          {customList.length > 0 && (
            <section className="space-y-2" aria-label="Özel temalar">
              <div className={groupLabelClass}>Özel</div>
              {renderCards(customList, 'small')}
            </section>
          )}
        </div>
      )}

      <InkRule seed="tg-foot" height={8} />
      <div className="tg-foot">
        <span>Yerleşimimi koru</span>
        <Switch.Root
          checked={preserveLayoutOnPreset}
          onCheckedChange={setPreserveLayoutOnPreset}
          aria-label="Yerleşimimi koru"
          className="uiverse-toggle tm-switch relative"
        >
          <Switch.Thumb className="tm-switch__thumb block" />
        </Switch.Root>
      </div>
    </div>
  );
}
