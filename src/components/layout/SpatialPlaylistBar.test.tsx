import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SpatialPlaylistBar } from './SpatialPlaylistBar';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { DEMO_PLAYLISTS } from '../../data/demoData';

const cardLabel = (p: { name: string; trackCount: number }) => `${p.name}, ${p.trackCount} parça`;
const firstCard = () => screen.getByRole('button', { name: cardLabel(DEMO_PLAYLISTS[0]) });

const original = useUiPreferencesStore.getState();

describe('SpatialPlaylistBar', () => {
  beforeEach(() => {
    // Önceki testlerin store aksiyon sahteleri sızmasın.
    useUiPreferencesStore.setState({ setPlaylistBarMode: original.setPlaylistBarMode, movePlaylist: original.movePlaylist, togglePinPlaylist: original.togglePinPlaylist, setPlaylistBadge: original.setPlaylistBadge });
    usePlayerStore.getState().resetToDemo();
    useThemeStore.getState().resetTheme();
    useUiPreferencesStore.getState().resetUiPreferences();
  });

  it('renders the shelf as a horizontal list of comic cover cards', () => {
    const { container } = render(<SpatialPlaylistBar layout="showcase" />);
    const list = screen.getByRole('list', { name: 'Çalma listeleri' });
    expect(list).toHaveAttribute('data-orientation', 'horizontal');
    expect(within(list).getAllByRole('listitem')).toHaveLength(DEMO_PLAYLISTS.length);
    expect(screen.getAllByTestId('playlist-cover')).toHaveLength(DEMO_PLAYLISTS.length);
    expect(container.querySelectorAll('canvas')).toHaveLength(0);
    expect(container.querySelector('.tono-pcard-shelf')).not.toBeNull();
  });

  it('renders the small shelf with compact cards and the edge modes as a vertical list', () => {
    const { container, rerender } = render(<SpatialPlaylistBar layout="compact" />);
    expect(container.querySelector('.tono-pcard-small')).not.toBeNull();
    expect(screen.getByRole('list')).toHaveAttribute('data-orientation', 'horizontal');
    rerender(<SpatialPlaylistBar layout="leftFlow" />);
    expect(screen.getByRole('list')).toHaveAttribute('data-orientation', 'vertical');
    expect(screen.getByTestId('spatial-playlist-carousel')).toHaveAttribute('data-axis', 'left');
    expect(container.querySelector('.tono-pcard-edge')).not.toBeNull();
    rerender(<SpatialPlaylistBar layout="rightFlow" />);
    expect(screen.getByTestId('spatial-playlist-carousel')).toHaveAttribute('data-axis', 'right');
  });

  it('keeps the 3D ring stage for Sahne and spins it with the wheel', () => {
    render(<SpatialPlaylistBar layout="ring" />);
    const carousel = screen.getByTestId('spatial-playlist-carousel');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getByTestId('carousel-card-center').style.transform).toContain('translate3d');
    expect(carousel).toHaveAttribute('data-focused-id', DEMO_PLAYLISTS[0].id);
    for (let i = 0; i < 3; i++) fireEvent.wheel(carousel, { deltaY: 10 });
    expect(carousel).toHaveAttribute('data-focused-id', DEMO_PLAYLISTS[0].id);
    fireEvent.wheel(carousel, { deltaY: 10 });
    expect(carousel).toHaveAttribute('data-focused-id', DEMO_PLAYLISTS[1].id);
    fireEvent.wheel(carousel, { deltaY: -120 });
    fireEvent.wheel(carousel, { deltaY: -120 });
    expect(carousel).toHaveAttribute('data-focused-id', DEMO_PLAYLISTS[DEMO_PLAYLISTS.length - 1].id);
    expect(carousel).toHaveAttribute('data-animation');
  });

  it('keeps ring arrows from changing the playing track and uses a responsive window', () => {
    const playlists = Array.from({ length: 24 }, (_, i) => ({ ...DEMO_PLAYLISTS[0], id: `many-${i}`, name: `Liste ${i}`, trackCount: 3 }));
    usePlayerStore.setState({ playlists });
    const { container } = render(<SpatialPlaylistBar layout="ring" />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Liste 0, 3 parça' }), { key: 'ArrowRight' });
    expect(screen.getByTestId('spatial-playlist-carousel')).toHaveAttribute('data-focused-id', 'many-1');
    expect(container.querySelectorAll('.tono-playlist-card').length).toBeGreaterThan(8);
    expect(container.querySelectorAll('.tono-playlist-card').length).toBeLessThanOrEqual(16);
    act(() => usePlayerStore.setState({ playlists: [] }));
    expect(screen.getByText('HENÜZ LİSTE YOK')).toBeInTheDocument();
  });

  it('moves focus with arrows in the shelf and scrolls the card into view without smooth motion when reduced', () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    document.documentElement.dataset.reduceMotion = 'true';
    render(<SpatialPlaylistBar layout="showcase" />);
    fireEvent.keyDown(firstCard(), { key: 'ArrowRight' });
    expect(screen.getByTestId('spatial-playlist-carousel')).toHaveAttribute('data-focused-id', DEMO_PLAYLISTS[1].id);
    expect(scroll).toHaveBeenCalledWith({ inline: 'nearest', block: 'nearest', behavior: 'auto' });
    delete document.documentElement.dataset.reduceMotion;
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it('turns vertical wheel movement into horizontal scrolling on the shelf', () => {
    render(<SpatialPlaylistBar layout="showcase" />);
    const list = screen.getByRole('list');
    list.scrollLeft = 0;
    fireEvent.wheel(screen.getByTestId('spatial-playlist-carousel'), { deltaY: 90 });
    expect(list.scrollLeft).toBe(90);
  });

  it('opens a playlist on click without changing the focused source', async () => {
    const user = userEvent.setup();
    render(<SpatialPlaylistBar layout="showcase" />);
    expect(usePlayerStore.getState().activeView).toBe('liked');
    await user.click(screen.getByRole('button', { name: cardLabel(DEMO_PLAYLISTS[1]) }));
    expect(usePlayerStore.getState().activeView).toBe('playlist');
    expect(usePlayerStore.getState().selectedPlaylistId).toBe(DEMO_PLAYLISTS[1].id);
  });

  it('shows local lists with the Yerel badge and opens them without changing playback source', () => {
    usePlayerStore.setState({ activeView: 'local', localPlaylists: [
      { id: 'local-pl-one', name: 'Yerel Gece', folderId: null, trackIds: [], createdAt: 1, updatedAt: 1 },
    ] });
    render(<SpatialPlaylistBar layout="showcase" />);
    expect(screen.queryByRole('button', { name: new RegExp(DEMO_PLAYLISTS[0].name) })).not.toBeInTheDocument();
    expect(screen.getAllByText('Yerel').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Yerel Gece, 0 parça' }));
    expect(usePlayerStore.getState().selectedLocalPlaylistId).toBe('local-pl-one');
    expect(usePlayerStore.getState().localCatalogFilter).toBe('playlist');
    expect(usePlayerStore.getState().playbackSource).toBe('demo');
  });

  it('preserves each source focus and handles an empty search without a stale focused card', () => {
    render(<SpatialPlaylistBar layout="showcase" />);
    const bar = screen.getByTestId('spatial-playlist-carousel');
    fireEvent.keyDown(firstCard(), { key: 'ArrowRight' });
    act(() => usePlayerStore.getState().setActiveView('local'));
    expect(bar).toHaveAttribute('data-source', 'local');
    expect(screen.getByRole('button', { name: /^Tüm Parçalar, / })).toBeInTheDocument();
    act(() => usePlayerStore.getState().setActiveView('liked'));
    expect(bar).toHaveAttribute('data-focused-id', DEMO_PLAYLISTS[1].id);
    fireEvent.click(screen.getByRole('button', { name: 'Çalma listesi bul' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Çalma listesi ara' }), { target: { value: 'zzzz-no-match' } });
    expect(screen.getByText('EŞLEŞEN LİSTE YOK')).toBeInTheDocument();
    expect(screen.queryByTestId('carousel-card-center')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'TEMİZLE' }));
    expect(screen.getByRole('textbox', { name: 'Çalma listesi ara' })).toHaveValue('');
    expect(screen.queryByText('EŞLEŞEN LİSTE YOK')).not.toBeInTheDocument();
  });

  it('marks the playing playlist with the equalizer and a spoken label', () => {
    usePlayerStore.setState({ playback: { ...usePlayerStore.getState().playback, contextUri: DEMO_PLAYLISTS[0].uri } });
    render(<SpatialPlaylistBar layout="showcase" />);
    expect(screen.getByRole('button', { name: `${cardLabel(DEMO_PLAYLISTS[0])}, çalıyor` })).toBeInTheDocument();
    expect(screen.getAllByTestId('playlist-eq')).toHaveLength(1);
  });

  it('chooses the layout from the popover with previews and radio semantics', async () => {
    const user = userEvent.setup();
    render(<SpatialPlaylistBar />);
    await user.click(screen.getByRole('button', { name: 'Liste yerleşimi' }));
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(5);
    expect(screen.getByRole('radio', { name: /^Raf/ })).toHaveAttribute('aria-checked', 'true');
    for (const title of ['Raf', 'Kenar', 'Sahne']) expect(screen.getByRole('group', { name: title })).toBeInTheDocument();
    for (const label of ['Küçük raf', 'Kenar · Sol', 'Kenar · Sağ']) expect(screen.getByRole('radio', { name: new RegExp(`^${label}`) })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /^Sahne/ }));
    expect(useUiPreferencesStore.getState().playlistBarMode).toBe('ring');
    expect(screen.getByTestId('spatial-playlist-carousel')).toHaveAttribute('data-bar-mode', 'ring');
    expect(usePlayerStore.getState().activeView).toBe('liked');
  });

  it('calls the setter when a layout radio is chosen', async () => {
    const user = userEvent.setup();
    const setPlaylistBarMode = vi.fn();
    useUiPreferencesStore.setState({ setPlaylistBarMode });
    render(<SpatialPlaylistBar />);
    await user.click(screen.getByRole('button', { name: 'Liste yerleşimi' }));
    await user.click(screen.getByRole('radio', { name: /^Kenar · Sol/ }));
    expect(setPlaylistBarMode).toHaveBeenCalledWith('leftFlow');
  });

  it('reorders with Alt+Arrow (horizontal on the shelf, vertical on the edge) and announces it', () => {
    const movePlaylist = vi.fn();
    useUiPreferencesStore.setState({ movePlaylist });
    const ids = DEMO_PLAYLISTS.map((p) => p.id);
    const { rerender } = render(<SpatialPlaylistBar layout="showcase" />);
    fireEvent.keyDown(firstCard(), { key: 'ArrowRight', altKey: true });
    expect(movePlaylist).toHaveBeenCalledWith('spotify', ids[0], 1, ids);
    expect(screen.getByRole('status')).toHaveTextContent(`${DEMO_PLAYLISTS[0].name}, 2. sıraya taşındı`);
    movePlaylist.mockClear();
    fireEvent.keyDown(firstCard(), { key: 'ArrowDown', altKey: true });
    expect(movePlaylist).not.toHaveBeenCalled();
    rerender(<SpatialPlaylistBar layout="leftFlow" />);
    fireEvent.keyDown(screen.getByRole('button', { name: cardLabel(DEMO_PLAYLISTS[1]) }), { key: 'ArrowUp', altKey: true });
    expect(movePlaylist).toHaveBeenCalledWith('spotify', ids[1], 0, ids);
  });

  it('actually persists a keyboard move into the displayed order', () => {
    render(<SpatialPlaylistBar layout="showcase" />);
    fireEvent.keyDown(firstCard(), { key: 'ArrowRight', altKey: true });
    const names = screen.getAllByRole('listitem').map((li) => li.querySelector('.tono-pcard-name')?.textContent);
    expect(names[1]).toBe(DEMO_PLAYLISTS[0].name);
    expect(names[0]).toBe(DEMO_PLAYLISTS[1].name);
    expect(useUiPreferencesStore.getState().playlistOrder.spotify?.[1]).toBe(DEMO_PLAYLISTS[0].id);
  });

  it('reorders by drag and drop on the shelf but not on the ring stage', () => {
    const movePlaylist = vi.fn();
    useUiPreferencesStore.setState({ movePlaylist });
    const ids = DEMO_PLAYLISTS.map((p) => p.id);
    const { rerender } = render(<SpatialPlaylistBar layout="showcase" />);
    const from = firstCard();
    const over = screen.getByRole('button', { name: cardLabel(DEMO_PLAYLISTS[2]) });
    expect(from).toHaveAttribute('draggable', 'true');
    fireEvent.dragStart(from);
    fireEvent.dragOver(over, { clientX: 0 });
    expect(over).toHaveAttribute('data-drop', 'before');
    fireEvent.drop(over);
    expect(movePlaylist).toHaveBeenCalledWith('spotify', ids[0], 1, ids);
    rerender(<SpatialPlaylistBar layout="ring" />);
    expect(screen.getByRole('button', { name: cardLabel(DEMO_PLAYLISTS[0]) })).not.toHaveAttribute('draggable');
  });

  it('pins from the context menu and offers move and cover color actions', async () => {
    const user = userEvent.setup();
    const togglePinPlaylist = vi.fn();
    const setPlaylistBadge = vi.fn();
    useUiPreferencesStore.setState({ togglePinPlaylist, setPlaylistBadge });
    render(<SpatialPlaylistBar layout="showcase" />);
    fireEvent.contextMenu(firstCard());
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Başa taşı' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Sona taşı' })).toBeInTheDocument();
    expect(within(menu).getAllByRole('menuitemradio')).toHaveLength(6);
    await user.click(within(menu).getByRole('menuitem', { name: 'Sabitle' }));
    expect(togglePinPlaylist).toHaveBeenCalledWith(DEMO_PLAYLISTS[0].id);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    fireEvent.contextMenu(firstCard());
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitemradio', { name: 'Macenta' }));
    expect(setPlaylistBadge).toHaveBeenCalledWith(DEMO_PLAYLISTS[0].id, { glyph: 'none', accent: '#DE4479' });
  });

  it('opens the context menu from the keyboard via the cover "…" button and applies a color', async () => {
    const user = userEvent.setup();
    const setPlaylistBadge = vi.fn();
    useUiPreferencesStore.setState({ setPlaylistBadge });
    render(<SpatialPlaylistBar layout="showcase" />);
    const more = screen.getByRole('button', { name: `${DEMO_PLAYLISTS[0].name} işlemleri` });
    more.focus();
    await user.keyboard('{Enter}');
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitemradio', { name: 'Macenta' })).toBeInTheDocument();
    await user.click(within(menu).getByRole('menuitemradio', { name: 'Macenta' }));
    expect(setPlaylistBadge).toHaveBeenCalledWith(DEMO_PLAYLISTS[0].id, { glyph: 'none', accent: '#DE4479' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('supports every layout through the store without changing the selected library', () => {
    const { container } = render(<SpatialPlaylistBar />);
    for (const mode of ['leftFlow', 'rightFlow', 'ring', 'compact', 'showcase'] as const) {
      act(() => useUiPreferencesStore.getState().setPlaylistBarMode(mode));
      expect(screen.getByTestId('spatial-playlist-carousel')).toHaveAttribute('data-bar-mode', mode);
      expect(usePlayerStore.getState().activeView).toBe('liked');
    }
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });

  it('does not break when switching carousel animations in any layout', () => {
    const { rerender } = render(<SpatialPlaylistBar layout="showcase" />);
    for (const mode of ['cascade', 'coverflow', 'orbit', 'flip', 'fan'] as const) {
      act(() => useThemeStore.getState().setLayout({ carouselAnimation: mode }));
      rerender(<SpatialPlaylistBar layout="ring" />);
      expect(screen.getByTestId('spatial-playlist-carousel')).toHaveAttribute('data-animation', mode);
      rerender(<SpatialPlaylistBar layout="showcase" />);
    }
  });

  it('tags the shelf list with the mode class used by the stylesheet', () => {
    const { container, rerender } = render(<SpatialPlaylistBar layout="showcase" />);
    expect(screen.getByRole('list')).toHaveClass('tono-shelf-showcase');
    rerender(<SpatialPlaylistBar layout="compact" />);
    expect(screen.getByRole('list')).toHaveClass('tono-shelf-compact');
    expect(container.querySelector('.tono-shelf-showcase')).toBeNull();
  });

  it('changes an off-center ring card transform when the stage animation changes', () => {
    act(() => useThemeStore.getState().setLayout({ carouselAnimation: 'coverflow' }));
    const { container } = render(<SpatialPlaylistBar layout="ring" />);
    const side = () => (container.querySelector('[data-card-index="1"]') as HTMLElement).style.transform;
    const coverflow = side();
    expect(coverflow).toContain('translate3d');
    act(() => useThemeStore.getState().setLayout({ carouselAnimation: 'fan' }));
    expect(side()).not.toBe(coverflow);
  });

  it('marks the opened playlist as larger and keeps every card name on a single line', async () => {
    const user = userEvent.setup();
    const { container } = render(<SpatialPlaylistBar layout="showcase" />);
    await user.click(screen.getByRole('button', { name: cardLabel(DEMO_PLAYLISTS[1]) }));
    const opened = screen.getByRole('button', { name: cardLabel(DEMO_PLAYLISTS[1]) });
    expect(opened).toHaveAttribute('data-opened', 'true');
    expect(opened).toHaveClass('tono-pcard-opened');
    expect(container.querySelectorAll('.tono-pcard-opened')).toHaveLength(1);
    expect(container.querySelectorAll('.tono-pcard[data-opened="true"]')).toHaveLength(1);
    const names = container.querySelectorAll('.tono-pcard-name');
    expect(names).toHaveLength(DEMO_PLAYLISTS.length);
    names.forEach((n) => expect(n).toHaveAttribute('title', n.textContent ?? ''));
  });

  it('grows only the opened card; a focused but unopened card keeps the resting size', () => {
    const { container } = render(<SpatialPlaylistBar layout="showcase" />);
    const carousel = screen.getByTestId('spatial-playlist-carousel');
    fireEvent.keyDown(carousel, { key: 'ArrowRight' });
    fireEvent.keyDown(carousel, { key: 'ArrowRight' });
    const focusedCard = container.querySelector('[data-focused="true"]') as HTMLElement;
    expect(focusedCard).not.toBeNull();
    expect(focusedCard).toHaveAttribute('data-card-id', DEMO_PLAYLISTS[2].id);
    expect(focusedCard).not.toHaveClass('tono-pcard-opened');
    expect(focusedCard).toHaveAttribute('data-opened', 'false');
    expect(container.querySelectorAll('.tono-pcard-opened')).toHaveLength(0);
    fireEvent.click(focusedCard);
    expect(container.querySelectorAll('.tono-pcard-opened')).toHaveLength(1);
    expect(focusedCard).toHaveClass('tono-pcard-opened');
  });

  it('gives every ring card an inline pose and moves focus and motion layer on step()', () => {
    const { container } = render(<SpatialPlaylistBar layout="ring" />);
    const layer = container.querySelector('.tono-playlist-card-layer') as HTMLElement;
    expect(layer).not.toBeNull();
    const cards = Array.from(layer.querySelectorAll<HTMLElement>('[data-card-index]'));
    expect(cards.length).toBeGreaterThan(2);
    cards.forEach((c) => {
      expect(c.style.position).toBe('absolute');
      expect(c.style.transform).toContain('translate3d');
      expect(c.style.zIndex).not.toBe('');
    });
    expect(container.querySelectorAll('.tono-pcard-opened')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Sonraki çalma listesi' }));
    expect(screen.getByTestId('spatial-playlist-carousel')).toHaveAttribute('data-focused-id', DEMO_PLAYLISTS[1].id);
    expect(layer.querySelector('[data-card-id="' + DEMO_PLAYLISTS[1].id + '"]')).toHaveAttribute('data-focused', 'true');
    expect(layer.querySelector<HTMLElement>('[data-motion]')).not.toBeNull();
  });

  it('kapak değiştir tuşu ve bağlam menüsü kapak seçiciyi açar', async () => {
    render(<SpatialPlaylistBar layout="showcase" />);
    const p = DEMO_PLAYLISTS[0];
    await userEvent.click(screen.getByRole('button', { name: `${p.name} kapağını değiştir` }));
    expect(screen.getByTestId('cover-picker')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Vazgeç' }));
    expect(screen.queryByTestId('cover-picker')).not.toBeInTheDocument();
    fireEvent.contextMenu(firstCard());
    await userEvent.click(await screen.findByRole('menuitem', { name: /Kapağı değiştir/ }));
    expect(await screen.findByTestId('cover-picker')).toBeInTheDocument();
  });
});
