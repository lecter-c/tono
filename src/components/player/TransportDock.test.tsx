import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { DEMO_ALL_TRACKS } from '../../data/demoData';
import { TransportDock } from './TransportDock';

vi.mock('../deck3d/Transport3DCanvas', () => ({
  Transport3DCanvas: () => <div data-testid="transport-3d-canvas" />,
}));

describe('TransportDock', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    useThemeStore.getState().resetTheme();
  });

  it('düz modda karıştır ve tekrar butonu tek kez bulunur', () => {
    act(() => {
      useThemeStore.getState().setDesign({ material: 'flat' });
      useThemeStore.getState().setControls3D({ secondaryControlMode: '2d' });
    });
    render(<TransportDock />);
    expect(screen.getAllByRole('button', { name: /Karıştır/ })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /Tekrar/ })).toHaveLength(1);
  });

  it('düz modda 3B ses kadranı seçili olsa bile 2B ses kaydırıcısı görünür', () => {
    act(() => {
      useThemeStore.getState().setDesign({ material: 'flat' });
      useThemeStore.getState().setControls3D({ volumeControlMode: '3d' });
    });
    render(<TransportDock />);
    expect(screen.getByLabelText('Ses Seviyesi')).toBeInTheDocument();
  });

  it('fiziksel modda 3B ses seçiliyse 2B kaydırıcı yoktur', async () => {
    act(() => {
      useThemeStore.getState().setDesign({ material: 'physical' });
      useThemeStore.getState().setControls3D({ volumeControlMode: '3d', secondaryControlMode: '3d' });
    });
    render(<TransportDock />);
    expect(await screen.findByTestId('transport-3d-canvas')).toBeInTheDocument();
    expect(screen.queryByLabelText('Ses Seviyesi')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Karıştır/ })).not.toBeInTheDocument();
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
});
