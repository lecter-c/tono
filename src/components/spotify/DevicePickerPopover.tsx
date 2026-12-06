import * as Popover from '@radix-ui/react-popover';
import { Laptop, MonitorSpeaker, RefreshCw, Smartphone, Speaker } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';

function renderDeviceIcon(type: string) {
  const t = type.toLowerCase();
  if (t.includes('smartphone')) return <Smartphone className="h-3.5 w-3.5" />;
  if (t.includes('speaker')) return <Speaker className="h-3.5 w-3.5" />;
  return <Laptop className="h-3.5 w-3.5" />;
}

export function DevicePickerPopover() {
  const mode = usePlayerStore((s) => s.mode);
  const sessionMode = usePlayerStore((s) => s.sessionMode);
  const devices = usePlayerStore((s) => s.devices);
  const deviceId = usePlayerStore((s) => s.deviceId);
  const localDeviceId = usePlayerStore((s) => s.localDeviceId);
  const refreshDevices = usePlayerStore((s) => s.refreshDevices);
  const selectDevice = usePlayerStore((s) => s.selectDevice);

  if (sessionMode !== 'spotify' && mode !== 'spotify') return null;

  return (
    <Popover.Root onOpenChange={(open) => { if (open) void refreshDevices(); }}>
      <Popover.Trigger asChild>
        <button
          type="button"
          title="Spotify Connect Cihazları"
          aria-label="Cihaz Seçici"
          className="uiverse-btn deck-dock-icon flex h-8 items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)]/70 px-2 text-xs text-[var(--color-muted)] hover:text-[var(--color-text)]"
        >
          <MonitorSpeaker className="h-3.5 w-3.5 text-[var(--color-accent)]" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={8}
          align="end"
          className="deck-panel z-50 w-72 p-3 shadow-2xl outline-none"
        >
          <div className="mb-2 flex items-center justify-between border-b border-[var(--color-border)] pb-1.5">
            <span className="text-xs font-semibold text-[var(--color-text)]">
              Spotify Connect Cihazları
            </span>
            <button
              type="button"
              onClick={() => void refreshDevices()}
              aria-label="Cihazları yenile"
              className="rounded p-1 text-[var(--color-muted)] hover:text-[var(--color-text)]"
            >
              <RefreshCw className="h-3 w-3" />
            </button>
          </div>

          {localDeviceId && deviceId !== localDeviceId && (
            <button
              type="button"
              onClick={() => void selectDevice(localDeviceId)}
              className="mb-2 w-full rounded-lg border border-[var(--color-accent)]/60 bg-[var(--color-surface-elevated)] px-2.5 py-1.5 text-left text-[11px] font-medium text-[var(--color-accent)]"
            >
              Bu bilgisayarda devam et (Müzik)
            </button>
          )}

          {devices.length === 0 ? (
            <p className="py-3 text-center text-[11px] text-[var(--color-muted)]">
              Aktif Spotify cihazı bulunamadı.
            </p>
          ) : (
            <ul className="space-y-1">
              {devices.map((d) => {
                const active = d.id === deviceId || d.isActive;
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      disabled={d.isRestricted}
                      onClick={() => void selectDevice(d.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                        active
                          ? 'bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                          : 'text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)]/60'
                      } disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        {renderDeviceIcon(d.type)}
                        <span className="truncate">{d.name}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-[var(--color-muted)]">
                        {d.isRestricted ? 'Kısıtlı' : active ? 'Aktif' : d.type}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
