import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MidiLearnSection } from './MidiLearnSection';
import { usePlayerStore } from '../../store/playerStore';

describe('MidiLearnSection', () => {
  let input: { onmidimessage: ((ev: { data: Uint8Array }) => void) | null };
  let access: { inputs: Map<string, typeof input>; onstatechange: unknown };
  let requestMIDIAccess: ReturnType<typeof vi.fn>;
  const original = (navigator as { requestMIDIAccess?: unknown }).requestMIDIAccess;

  beforeEach(() => {
    localStorage.clear();
    input = { onmidimessage: null };
    access = { inputs: new Map([['i1', input]]), onstatechange: null };
    requestMIDIAccess = vi.fn().mockResolvedValue(access);
    (navigator as unknown as { requestMIDIAccess: unknown }).requestMIDIAccess = requestMIDIAccess;
  });

  afterEach(() => {
    (navigator as unknown as { requestMIDIAccess: unknown }).requestMIDIAccess = original;
  });

  it('"Öğren" tıklamak MIDI erişimini yeniden istemez; kapanınca handler temizlenir', async () => {
    const togglePlay = vi.fn();
    usePlayerStore.setState({ togglePlay } as never);
    const user = userEvent.setup();
    const { unmount } = render(<MidiLearnSection active />);
    await waitFor(() => expect(input.onmidimessage).toBeTypeOf('function'));

    await user.click(screen.getAllByRole('button', { name: 'Öğren' })[0]);
    const handler = input.onmidimessage!;
    act(() => handler({ data: new Uint8Array([0x90, 60, 100]) }));
    expect(requestMIDIAccess).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByText('note:60')).toBeInTheDocument());

    // Öğrenilen eşleme güncel ref'ten okunur.
    act(() => handler({ data: new Uint8Array([0x80, 60, 0]) }));
    act(() => handler({ data: new Uint8Array([0x90, 60, 100]) }));
    expect(togglePlay).toHaveBeenCalledTimes(1);

    unmount();
    expect(input.onmidimessage).toBeNull();
    expect(access.onstatechange).toBeNull();
  });
  it('togglePlay yalnızca yükselen kenarda tetiklenir', async () => {
    localStorage.setItem('muzik.midi.mappings.v1', JSON.stringify([{ codeKey: 'cc:7', action: 'togglePlay' }]));
    const togglePlay = vi.fn();
    usePlayerStore.setState({ togglePlay } as never);
    render(<MidiLearnSection active />);
    await waitFor(() => expect(input.onmidimessage).toBeTypeOf('function'));
    const h = input.onmidimessage!;
    act(() => h({ data: new Uint8Array([0xb0, 7, 70]) }));
    act(() => h({ data: new Uint8Array([0xb0, 7, 90]) }));
    act(() => h({ data: new Uint8Array([0xb0, 7, 100]) }));
    expect(togglePlay).toHaveBeenCalledTimes(1);
    act(() => h({ data: new Uint8Array([0xb0, 7, 10]) }));
    act(() => h({ data: new Uint8Array([0xb0, 7, 80]) }));
    expect(togglePlay).toHaveBeenCalledTimes(2);
  });

  it('izin hatası ile diğer hataları ayırır', async () => {
    requestMIDIAccess.mockRejectedValue(Object.assign(new Error('x'), { name: 'SecurityError' }));
    const { unmount } = render(<MidiLearnSection active />);
    await waitFor(() => expect(screen.getByText('MIDI izni reddedildi')).toBeInTheDocument());
    unmount();
    requestMIDIAccess.mockRejectedValue(new Error('boom'));
    render(<MidiLearnSection active />);
    await waitFor(() => expect(screen.getByText('MIDI kullanılamıyor')).toBeInTheDocument());
  });
});
