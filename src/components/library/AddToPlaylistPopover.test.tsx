import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { AddToPlaylistPopover } from './AddToPlaylistPopover';
import { usePlayerStore } from '../../store/playerStore';
import type { Track } from '../../types/spotify';

describe('AddToPlaylistPopover', () => {
  it('calls createPlaylist once on double click and reuses created id on retry', async () => {
    let resolveCreate: (v: { id: string }) => void = () => {};
    const createPlaylist = vi.fn(
      () => new Promise<{ id: string }>((res) => { resolveCreate = res; })
    );
    const addTrackToPlaylist = vi
      .fn()
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValue(undefined);
    usePlayerStore.setState({
      createPlaylist: createPlaylist as never,
      addTrackToPlaylist: addTrackToPlaylist as never,
    });

    const track = { id: 't1', name: 'T', artist: 'A' } as unknown as Track;
    render(<AddToPlaylistPopover track={track} />);
    fireEvent.click(screen.getByLabelText('Listeye ekle'));
    fireEvent.change(await screen.findByPlaceholderText('Yeni liste adı...'), {
      target: { value: 'Yeni' },
    });
    const btn = screen.getByLabelText('Yeni liste oluştur');
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(createPlaylist).toHaveBeenCalledTimes(1);

    resolveCreate({ id: 'p1' });
    await waitFor(() => expect(addTrackToPlaylist).toHaveBeenCalledTimes(1)).catch(() => {});
    await waitFor(() => expect(screen.getByLabelText('Yeni liste oluştur')).not.toBeDisabled());

    fireEvent.click(screen.getByLabelText('Yeni liste oluştur'));
    await waitFor(() => expect(addTrackToPlaylist).toHaveBeenCalledTimes(2));
    expect(createPlaylist).toHaveBeenCalledTimes(1);
    expect(addTrackToPlaylist).toHaveBeenLastCalledWith('p1', track);
  });

  it('stays open and keeps the created list when add returns false', async () => {
    const createPlaylist = vi.fn(async () => ({ id: 'p9' }));
    const addTrackToPlaylist = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    usePlayerStore.setState({
      createPlaylist: createPlaylist as never,
      addTrackToPlaylist: addTrackToPlaylist as never,
    });
    const track = { id: 't1', name: 'T', artist: 'A' } as unknown as Track;
    render(<AddToPlaylistPopover track={track} />);
    fireEvent.click(screen.getByLabelText('Listeye ekle'));
    const input = await screen.findByPlaceholderText('Yeni liste adı...');
    fireEvent.change(input, { target: { value: 'Yeni' } });
    fireEvent.click(screen.getByLabelText('Yeni liste oluştur'));
    await waitFor(() => expect(addTrackToPlaylist).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByLabelText('Yeni liste oluştur')).not.toBeDisabled());
    expect(screen.getByPlaceholderText('Yeni liste adı...')).toHaveValue('Yeni');
    fireEvent.click(screen.getByLabelText('Yeni liste oluştur'));
    await waitFor(() => expect(addTrackToPlaylist).toHaveBeenCalledTimes(2));
    expect(createPlaylist).toHaveBeenCalledTimes(1);
    expect(addTrackToPlaylist).toHaveBeenLastCalledWith('p9', track);
    await waitFor(() => expect(screen.queryByPlaceholderText('Yeni liste adı...')).toBeNull());
  });

  it('creates only one local playlist on rapid double Enter', async () => {
    const createLocalPlaylist = vi.fn(() => ({ id: 'local-pl-1' }));
    usePlayerStore.setState({ createLocalPlaylist: createLocalPlaylist as never });
    const track = { id: 'l1', name: 'L', artist: 'A', isLocal: true } as unknown as Track;
    render(<AddToPlaylistPopover track={track} />);
    fireEvent.click(screen.getByLabelText('Listeye ekle'));
    const input = await screen.findByPlaceholderText('Yeni liste adı...');
    fireEvent.change(input, { target: { value: 'Yerel' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(createLocalPlaylist).toHaveBeenCalledTimes(1);
  });

  it('existing list row: stays open on false, ignores double click, closes on true', async () => {
    let resolveAdd: (v: boolean) => void = () => {};
    const addTrackToPlaylist = vi
      .fn()
      .mockImplementationOnce(() => new Promise<boolean>((res) => { resolveAdd = res; }))
      .mockResolvedValue(true);
    usePlayerStore.setState({
      playlists: [{ id: 'pl1', name: 'Liste Bir', trackCount: 3, isWritable: true }] as never,
      addTrackToPlaylist: addTrackToPlaylist as never,
    });
    const track = { id: 't1', name: 'T', artist: 'A' } as unknown as Track;
    render(<AddToPlaylistPopover track={track} />);
    fireEvent.click(screen.getByLabelText('Listeye ekle'));
    const row = (await screen.findByText('Liste Bir')).closest('button')!;
    fireEvent.click(row);
    fireEvent.click(row);
    expect(addTrackToPlaylist).toHaveBeenCalledTimes(1);
    resolveAdd(false);
    await waitFor(() => expect(screen.getByText('Liste Bir').closest('button')).not.toBeNull());
    await new Promise((r) => setTimeout(r, 10));
    expect(screen.queryByPlaceholderText('Yeni liste adı...')).not.toBeNull();

    fireEvent.click(screen.getByText('Liste Bir').closest('button')!);
    await waitFor(() => expect(addTrackToPlaylist).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByPlaceholderText('Yeni liste adı...')).toBeNull());
  });
});
