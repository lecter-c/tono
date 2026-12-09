import * as Popover from '@radix-ui/react-popover';
import { Laptop, MonitorSpeaker, RefreshCw, Smartphone, Speaker } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import '../../styles/comic-player.css';

function renderDeviceIcon(type: string) {
  const t = type.toLowerCase();
  if (t.includes('smartphone')) return <Smartphone aria-hidden="true" />;
  if (t.includes('speaker')) return <Speaker aria-hidden="true" />;
  return <Laptop aria-hidden="true" />;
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
          className="cp-device-trigger"
        >
          <MonitorSpeaker aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={8}
          align="end"
          className="cp-device z-50"
        >
          <div className="cp-device__head">
            <span>
              Spotify Connect Cihazları
            </span>
            <button
              type="button"
              onClick={() => void refreshDevices()}
              aria-label="Cihazları yenile"
              className="cp-btn cp-btn--icon"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>

          {localDeviceId && deviceId !== localDeviceId && (
            <button
              type="button"
              onClick={() => void selectDevice(localDeviceId)}
              className="cp-btn cp-device__here"
            >
              Bu bilgisayarda devam et (Tono)
            </button>
          )}

          {devices.length === 0 ? (
            <p className="cp-device__empty">
              Aktif Spotify cihazı bulunamadı.
            </p>
          ) : (
            <ul className="cp-device__list">
              {devices.map((d) => {
                const active = d.id === deviceId || d.isActive;
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      disabled={d.isRestricted}
                      onClick={() => void selectDevice(d.id)}
                      className="cp-device__item"
                      data-active={active ? '' : undefined}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        {renderDeviceIcon(d.type)}
                        <span className="truncate">{d.name}</span>
                      </span>
                      <span className="cp-device__meta">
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
