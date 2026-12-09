import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';

function Boom(): never {
  throw new Error('patladı');
}

describe('ErrorBoundary', () => {
  it('hata olunca yedek ekranı gösterir', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Tono beklenmedik bir hatayla karşılaştı.')).toBeTruthy();
    expect(screen.getByText('patladı')).toBeTruthy();
    expect(screen.getByText('Yeniden yükle')).toBeTruthy();
    expect(screen.getByText('Güvenli modda aç')).toBeTruthy();
    spy.mockRestore();
  });

  it('ayarları sıfırla: onaylanınca yalnız tema/arayüz anahtarları silinir', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const reload = vi.fn();
    const orig = window.location;
    Object.defineProperty(window, 'location', { configurable: true, value: { ...orig, reload } });
    localStorage.setItem('deck.theme.v2', 'x');
    localStorage.setItem('tono.ui.prefs.v1', 'x');
    localStorage.setItem('deck.spotify.tokens.v1', 'tok');
    localStorage.setItem('tono.other', 'keep');
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    fireEvent.click(screen.getByText('Ayarları sıfırla ve yeniden yükle'));
    expect(localStorage.getItem('deck.theme.v2')).toBeNull();
    expect(localStorage.getItem('tono.ui.prefs.v1')).toBeNull();
    expect(localStorage.getItem('deck.spotify.tokens.v1')).toBe('tok');
    expect(localStorage.getItem('tono.other')).toBe('keep');
    expect(reload).toHaveBeenCalled();
    confirmSpy.mockRestore();
    Object.defineProperty(window, 'location', { configurable: true, value: orig });
    localStorage.clear();
    spy.mockRestore();
  });
});
