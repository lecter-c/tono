import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}
interface State {
  error: Error | null;
}

// themeStore (deck.theme.v2 + eski v1) ve uiPreferencesStore (UI_PREFS_STORAGE_KEY) anahtarları.
// Store'lar içe aktarılmaz: hata sınırı çökmüş modüllere bağımlı olmamalı.
const UI_RESET_KEYS = ['deck.theme.v2', 'deck.theme.v1', 'tono.ui.prefs.v1', 'tono.zen.prefs.v1'];

const wrap = {
  minHeight: '100vh',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 12,
  padding: 24,
  background: '#0b0b0d',
  color: '#f2f2f2',
  fontFamily: 'system-ui, sans-serif',
  textAlign: 'center',
} as const;
const btn = {
  padding: '8px 16px',
  borderRadius: 8,
  border: '1px solid #444',
  background: '#1c1c20',
  color: '#f2f2f2',
  cursor: 'pointer',
  fontSize: 14,
} as const;

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Tono hata sınırı', error, info.componentStack);
  }

  private safeMode = () => {
    const params = new URLSearchParams(window.location.search);
    params.set('safe', '1');
    window.location.search = params.toString();
  };

  private resetSettings = () => {
    const ok = window.confirm(
      'Tema, arayüz ve Zen ayarları varsayılana dönecek. Çalma listelerin ve kütüphanen silinmez. Devam edilsin mi?',
    );
    if (!ok) return;
    for (const key of UI_RESET_KEYS) {
      try {
        localStorage.removeItem(key);
      } catch {
        /* yok say */
      }
    }
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={wrap} role="alert">
        <h1 style={{ fontSize: 18, margin: 0 }}>Tono beklenmedik bir hatayla karşılaştı.</h1>
        <p style={{ fontSize: 12, opacity: 0.7, margin: 0, maxWidth: 480, wordBreak: 'break-word' }}>
          {this.state.error.message}
        </p>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" style={btn} onClick={() => window.location.reload()}>
            Yeniden yükle
          </button>
          <button type="button" style={btn} onClick={this.safeMode}>
            Güvenli modda aç
          </button>
          <button type="button" style={btn} onClick={this.resetSettings}>
            Ayarları sıfırla ve yeniden yükle
          </button>
        </div>
      </div>
    );
  }
}
