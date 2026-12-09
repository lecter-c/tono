import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../../lib/coverImage', async (orig) => {
  const actual = await orig<typeof import('../../lib/coverImage')>();
  return {
    ...actual,
    squareCropToBlob: vi.fn(async () => new Blob(['cropped'], { type: 'image/webp' })),
    newCoverBlobId: () => 'upX',
    putCoverBlob: vi.fn(async () => undefined),
    getCoverBlob: vi.fn(async () => null),
    deleteCoverBlob: vi.fn(async () => undefined),
  };
});

import { CoverPicker } from './CoverPicker';
import { usePlaylistCoverStore } from '../../store/playlistCoverStore';
import { usePlayerStore } from '../../store/playerStore';

const target = { coverKey: 'spotify:pl1', name: 'Gece Seansı', imageUrl: 'https://i/own', spotifyId: 'pl1' };

beforeEach(() => {
  usePlaylistCoverStore.setState({ prefs: {}, urls: {} });
  localStorage.clear();
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
  usePlayerStore.setState({ apiClient: null, selectedPlaylistId: 'pl1', activePlaylistTracks: [], toasts: [] });
});

describe('CoverPicker', () => {
  it('yükleme: dosya seç → önizleme → Kaydet store\'u günceller ve toast verir', async () => {
    const onClose = vi.fn();
    render(<CoverPicker target={target} onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: /KAPAĞI DEĞİŞTİR/i })).toBeInTheDocument();
    expect(screen.getByText('Kapak yalnızca bu cihazda görünür.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kaydet' })).toBeDisabled();
    const file = new File(['x'], 'k.png', { type: 'image/png' });
    await userEvent.upload(screen.getByTestId('cover-file-input'), file);
    await waitFor(() => expect(screen.getByTestId('cover-preview').querySelector('img')).toHaveAttribute('src', 'blob:preview'));
    await userEvent.click(screen.getByRole('button', { name: 'Kaydet' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const pref = usePlaylistCoverStore.getState().prefs['spotify:pl1'];
    expect(pref.kind).toBe('upload');
    expect(usePlayerStore.getState().toasts.some((t) => t.message === 'Kapak güncellendi.')).toBe(true);
  });

  it('SVG/görsel olmayan dosyada Türkçe hata gösterir', async () => {
    render(<CoverPicker target={target} onClose={() => undefined} />);
    fireEvent.change(screen.getByTestId('cover-file-input'), { target: { files: [new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' })] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Bu dosya görsel değil.');
    expect(screen.getByRole('button', { name: 'Kaydet' })).toBeDisabled();
  });

  it('Spotify sekmesi: liste kapağı + albüm görselleri; seçince SEÇİLDİ! ve Kaydet', async () => {
    usePlayerStore.setState({ activePlaylistTracks: [
      { id: 't1', uri: 'u1', name: 'A', artist: 'x', durationMs: 1, album: 'Albüm 1', imageUrl: 'https://i/a1' },
      { id: 't2', uri: 'u2', name: 'B', artist: 'x', durationMs: 1, album: 'Albüm 1', imageUrl: 'https://i/a1' },
      { id: 't3', uri: 'u3', name: 'C', artist: 'x', durationMs: 1, album: 'Albüm 3', imageUrl: 'https://i/a3' },
    ] });
    const user = userEvent.setup();
    render(<CoverPicker target={target} onClose={() => undefined} />);
    await user.click(screen.getByRole('tab', { name: "Spotify'dan seç" }));
    expect(screen.getByText('LİSTE KAPAĞI')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /görselini seç/ })).toHaveLength(3); // kopya albüm tekilleşti
    await user.click(screen.getByRole('button', { name: 'Albüm 3 görselini seç' }));
    expect(screen.getByText('SEÇİLDİ!')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Kaydet' }));
    expect(usePlaylistCoverStore.getState().prefs['spotify:pl1']).toEqual({ kind: 'spotify', url: 'https://i/a3' });
  });

  it('Spotify bağlı değil ve görsel yoksa açıklayıcı boş durum', async () => {
    const user = userEvent.setup();
    render(<CoverPicker target={{ coverKey: 'local:x', name: 'Yerel' }} onClose={() => undefined} />);
    await user.click(screen.getByRole('tab', { name: "Spotify'dan seç" }));
    expect(screen.getByRole('status')).toHaveTextContent("Spotify'a bağlı değilsin");
  });

  it('Otomatik: Varsayılana dön → Kaydet tercihi siler', async () => {
    usePlaylistCoverStore.getState().setSpotifyCover('spotify:pl1', 'https://i/x');
    const user = userEvent.setup();
    render(<CoverPicker target={target} onClose={() => undefined} />);
    await user.click(screen.getByRole('tab', { name: 'Otomatik' }));
    await user.click(screen.getByRole('button', { name: 'Varsayılana dön' }));
    await user.click(screen.getByRole('button', { name: 'Kaydet' }));
    expect(usePlaylistCoverStore.getState().prefs['spotify:pl1']).toBeUndefined();
  });
});
