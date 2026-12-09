import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { usePlayerStore } from '../../store/playerStore';
import { LocalCatalogSidebar } from './LocalCatalogSidebar';
import type { LocalPlaylist } from '../../types/spotify';

const pl = (id: string, name: string): LocalPlaylist => ({ id, name, trackIds: [] }) as unknown as LocalPlaylist;

describe('LocalCatalogSidebar', () => {
  const rename = vi.fn();
  const del = vi.fn();
  beforeEach(() => {
    rename.mockReset();
    del.mockReset();
    usePlayerStore.setState({
      localTracks: [],
      localFolders: [],
      localPlaylists: [pl('p1', 'Liste A')],
      renameLocalPlaylist: rename,
      deleteLocalPlaylist: del,
    } as never);
  });

  async function openMenu(user: ReturnType<typeof userEvent.setup>, item: string) {
    await user.click(screen.getByRole('button', { name: 'Liste A liste işlemleri' }));
    await user.click(await screen.findByRole('button', { name: item }));
  }

  it('Enter kaydeder, Escape iptal eder, boş adda Kaydet devre dışıdır', async () => {
    const user = userEvent.setup();
    render(<LocalCatalogSidebar smartLongOnly={false} onToggleSmartLong={() => {}} />);
    await openMenu(user, 'Yeniden adlandır');
    const input = screen.getByRole('textbox', { name: 'Yeni ad' });
    await user.clear(input);
    expect(screen.getByRole('button', { name: 'Kaydet' })).toBeDisabled();
    await user.keyboard('{Enter}');
    expect(rename).not.toHaveBeenCalled();
    await user.type(input, 'Yeni{Enter}');
    expect(rename).toHaveBeenCalledWith('p1', 'Yeni');
    expect(screen.queryByRole('textbox', { name: 'Yeni ad' })).toBeNull();

    await openMenu(user, 'Yeniden adlandır');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('textbox', { name: 'Yeni ad' })).toBeNull();
    expect(rename).toHaveBeenCalledTimes(1);
  });

  it('silme onayı alertdialog, odak İptal üzerinde, Escape iptal eder', async () => {
    const user = userEvent.setup();
    render(<LocalCatalogSidebar smartLongOnly={false} onToggleSmartLong={() => {}} />);
    await openMenu(user, 'Listeyi sil');
    const dlg = await screen.findByRole('alertdialog');
    expect(dlg).toHaveAttribute('aria-labelledby');
    expect(dlg).toHaveAttribute('aria-describedby');
    await waitFor(() => expect(screen.getByRole('button', { name: 'İptal' })).toHaveFocus());
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(del).not.toHaveBeenCalled();
  });

  it('onay açıkken odak İptal üzerinde kalır; iptal sonrası tetikleyiciye döner', async () => {
    const user = userEvent.setup();
    render(<LocalCatalogSidebar smartLongOnly={false} onToggleSmartLong={() => {}} />);
    const trigger = screen.getByRole('button', { name: 'Liste A liste işlemleri' });
    await openMenu(user, 'Listeyi sil');
    const cancel = await screen.findByRole('button', { name: 'İptal' });
    await waitFor(() => expect(cancel).toHaveFocus());
    await new Promise((r) => setTimeout(r, 30));
    expect(document.activeElement).toBe(cancel);
    await user.click(cancel);
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('silme sonrası tetikleyici yok olursa odak liste başlığına gider', async () => {
    del.mockImplementation(() => usePlayerStore.setState({ localPlaylists: [] } as never));
    const user = userEvent.setup();
    render(<LocalCatalogSidebar smartLongOnly={false} onToggleSmartLong={() => {}} />);
    await openMenu(user, 'Listeyi sil');
    await user.click(await screen.findByRole('button', { name: 'Onayla' }));
    expect(del).toHaveBeenCalledWith('p1');
    await waitFor(() => expect(screen.getByText('Klasörler')).toHaveFocus());
  });

  it('öğe store’dan silinirse form kapanır', async () => {
    const user = userEvent.setup();
    render(<LocalCatalogSidebar smartLongOnly={false} onToggleSmartLong={() => {}} />);
    await openMenu(user, 'Listeyi sil');
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    act(() => usePlayerStore.setState({ localPlaylists: [] } as never));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });
});
