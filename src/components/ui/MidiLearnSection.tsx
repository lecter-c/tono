import { useEffect, useRef, useState } from 'react';
import { Usb } from 'lucide-react';
import {
  isWebMidiSupported,
  loadMidiMappings,
  parseMidiMessage,
  saveMidiMappings,
  type MidiMapping,
  type MidiTargetAction,
} from '../../lib/midiBridge';
import { usePlayerStore } from '../../store/playerStore';

const MIDI_ACTIONS: Array<{ action: MidiTargetAction; label: string }> = [
  { action: 'togglePlay', label: 'Oynat / Duraklat' },
  { action: 'nextTrack', label: 'Sonraki Parça' },
  { action: 'prevTrack', label: 'Önceki Parça' },
  { action: 'volume', label: 'Ses Seviyesi' },
  { action: 'seek', label: 'Parça Konumu' },
];

export function MidiLearnSection({ active }: { active: boolean }) {
  const [mappings, setMappings] = useState<MidiMapping[]>(() => loadMidiMappings());
  const [learningFor, setLearningFor] = useState<MidiTargetAction | null>(null);
  const [midiStatus, setMidiStatus] = useState('Bağlı değil');

  const mappingsRef = useRef(mappings);
  const learningRef = useRef(learningFor);
  const lastValueRef = useRef<Map<string, number>>(new Map());
  mappingsRef.current = mappings;
  learningRef.current = learningFor;

  useEffect(() => {
    if (!active || !isWebMidiSupported()) return;
    let mounted = true;
    let access: MIDIAccess | null = null;

    const handleMessage = (ev: MIDIMessageEvent) => {
      if (!mounted || !ev.data) return;
      const parsed = parseMidiMessage(ev.data);
      if (!parsed) return;
      const prev = lastValueRef.current.get(parsed.codeKey);
      const rawValue = Math.round(parsed.value * 127);
      lastValueRef.current.set(parsed.codeKey, rawValue);
      const isRelease = parsed.codeKey.startsWith('note:') && !parsed.isTrigger;
      const rising = parsed.isTrigger && (prev === undefined || prev < 64);
      const learning = learningRef.current;
      const current = mappingsRef.current;
      if (learning) {
        if (isRelease) return;
        const next = current.filter((m) => m.action !== learning);
        next.push({ codeKey: parsed.codeKey, action: learning });
        mappingsRef.current = next;
        learningRef.current = null;
        setMappings(next);
        saveMidiMappings(next);
        setLearningFor(null);
        return;
      }
      const match = current.find((m) => m.codeKey === parsed.codeKey);
      if (!match || isRelease) return;
      const st = usePlayerStore.getState();
      if (match.action === 'togglePlay' && rising) void st.togglePlay();
      if (match.action === 'nextTrack' && rising) void st.nextTrack();
      if (match.action === 'prevTrack' && rising) void st.prevTrack();
      if (match.action === 'volume') void st.setVolume(parsed.value);
      if (match.action === 'seek' && st.playback.durationMs > 0) {
        void st.seekTo(parsed.value * st.playback.durationMs);
      }
    };

    const attach = (acc: MIDIAccess) => {
      acc.inputs.forEach((input) => {
        input.onmidimessage = handleMessage;
      });
      setMidiStatus(`${acc.inputs.size} MIDI girişi`);
    };

    void navigator
      .requestMIDIAccess()
      .then((acc) => {
        if (!mounted) return;
        access = acc;
        attach(acc);
        acc.onstatechange = () => {
          if (mounted) attach(acc);
        };
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        const name = (err as { name?: string } | null)?.name;
        setMidiStatus(
          name === 'SecurityError' || name === 'NotAllowedError'
            ? 'MIDI izni reddedildi'
            : 'MIDI kullanılamıyor'
        );
      });

    return () => {
      mounted = false;
      if (access) {
        access.onstatechange = null;
        access.inputs.forEach((input) => {
          input.onmidimessage = null;
        });
      }
    };
  }, [active]);

  return (
    <div className="tm-midi">
      <div className="tm-midi__head">
        <span className="tm-midi__title">
          <Usb className="h-4 w-4" />
          <span>USB MIDI Öğren</span>
        </span>
        <span className="tm-midi__status">
          {isWebMidiSupported() ? midiStatus : 'Tarayıcı desteklemiyor'}
        </span>
      </div>
      {isWebMidiSupported() &&
        MIDI_ACTIONS.map((item) => {
          const mapped = mappings.find((m) => m.action === item.action);
          const isLearning = learningFor === item.action;
          return (
            <div key={item.action} className="tm-midi__row">
              <span className="tm-midi__label">{item.label}</span>
              <button
                type="button"
                onClick={() => setLearningFor(isLearning ? null : item.action)}
                data-learning={isLearning || undefined}
                data-mapped={mapped ? true : undefined}
                className="tm-key"
              >
                {isLearning ? 'Düğmeye bas...' : mapped ? mapped.codeKey : 'Öğren'}
              </button>
            </div>
          );
        })}
    </div>
  );
}
