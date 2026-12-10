import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { DEMO_ALL_TRACKS } from '../../data/demoData';
import { TransportDock } from './TransportDock';

describe('TransportDock', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    useThemeStore.getState().resetTheme();
  });

  it('düz modda karıştır ve tekrar butonu tek kez bulunur', () => {
    act(() => {
      useThemeStore.getState().setDesign({ material: 'flat' });
    });
    render(<TransportDock />);
    expect(screen.getAllByRole('button', { name: /Karıştır/ })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /Tekrar/ })).toHaveLength(1);
  });

  it('2B ses kaydırıcısı her zaman görünür', () => {
    act(() => {
      useThemeStore.getState().setDesign({ material: 'flat' });
    });
    render(<TransportDock />);
    expect(screen.getByLabelText('Ses Seviyesi')).toBeInTheDocument();
  });

  it('ses kaydırıcısının tutamacı "Ses" adıyla slider rolünde', () => {
    act(() => {
      useThemeStore.getState().setDesign({ material: 'flat' });
    });
    render(<TransportDock />);
    const sliders = screen.getAllByRole('slider', { name: 'Ses' });
    expect(sliders.length).toBeGreaterThan(0);
  });

  it('yan modda büyük başlık bölgesi, FlatTransport ve kuyruk varken Sıradaki bölümü görünür', () => {
    act(() => {
      useThemeStore.getState().setDesign({ material: 'flat' });
      usePlayerStore.setState({
        queueTracks: [
          { ...DEMO_ALL_TRACKS[0], id: 'q1', name: 'Kuyruk Bir', artist: 'A1' },
          { ...DEMO_ALL_TRACKS[1], id: 'q2', name: 'Kuyruk İki', artist: 'A2' },
        ],
      });
    });
    render(<TransportDock sideBySide onOpenQueue={() => undefined} />);
    expect(screen.getByTestId('now-playing-panel')).toBeInTheDocument();
    expect(screen.getByTestId('now-playing-hero').querySelector('.tono-np-title')).not.toBeNull();
    expect(screen.getByTestId('flat-transport')).toHaveAttribute('data-large', 'true');
    expect(screen.getByRole('region', { name: 'Sıradaki' })).toBeInTheDocument();
    expect(screen.getByText('Kuyruk Bir')).toBeInTheDocument();
    expect(screen.getByTestId('vu-meter-widget')).toBeInTheDocument();
  });

  it('yan modda kuyruk boşsa Sıradaki bölümü yoktur', () => {
    act(() => {
      useThemeStore.getState().setDesign({ material: 'flat' });
      usePlayerStore.setState({ queueTracks: [], spotifyQueue: [] });
    });
    render(<TransportDock sideBySide />);
    expect(screen.queryByTestId('now-playing-next')).not.toBeInTheDocument();
  });
  it('mobil "⋯" düğmesi alt sayfayı açar; EQ ve sıra eylemleri çağrılır', async () => {
    const user = userEvent.setup();
    const onOpenEq = vi.fn();
    const onOpenQueue = vi.fn();
    render(<TransportDock onOpenEq={onOpenEq} onOpenQueue={onOpenQueue} />);

    // Alt sayfa kapalıyken dock'ta yinelenen karıştır/tekrar yok
    expect(screen.queryByTestId('dock-more-sheet')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('dock-more-btn'));
    const sheet = screen.getByTestId('dock-more-sheet');
    expect(sheet).toBeInTheDocument();
    expect(sheet).toHaveTextContent(/Karıştır/);
    expect(sheet).toHaveTextContent(/Tekrar/);

    await user.click(screen.getByTestId('sheet-eq-btn'));
    expect(onOpenEq).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('dock-more-sheet')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('dock-more-btn'));
    await user.click(screen.getByTestId('sheet-queue-btn'));
    expect(onOpenQueue).toHaveBeenCalledTimes(1);
  });
});
