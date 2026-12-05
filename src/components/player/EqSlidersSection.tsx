import { EQ_FREQUENCIES } from '../../lib/eqPresets';
import { useEqAndMacroStore } from '../../store/eqAndMacroStore';

export function EqSlidersSection() {
  const eqEnabled = useEqAndMacroStore((s) => s.eqEnabled);
  const preampDb = useEqAndMacroStore((s) => s.preampDb);
  const gains = useEqAndMacroStore((s) => s.gains);
  const setPreampDb = useEqAndMacroStore((s) => s.setPreampDb);
  const setBandGain = useEqAndMacroStore((s) => s.setBandGain);

  const curve = gains
    .map(
      (g, i) =>
        `${i === 0 ? 'M' : 'L'} ${((i / 9) * 280).toFixed(1)} ${(32 - ((eqEnabled ? g : 0) / 12) * 24).toFixed(1)}`
    )
    .join(' ');

  return (
    <>
      <div className="mb-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/80 p-2">
        <svg viewBox="0 0 280 64" className="h-14 w-full overflow-visible">
          <line x1="0" y1="32" x2="280" y2="32" stroke="var(--color-border)" strokeDasharray="3 3" />
          <path d={curve} fill="none" stroke="var(--color-accent)" strokeWidth="2" />
        </svg>
      </div>

      <div className="mb-4 grid grid-cols-6 gap-2 sm:grid-cols-11">
        <div className="flex flex-col items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/50 p-1.5">
          <span className="font-mono text-[9px] text-[var(--color-accent)]">PRE</span>
          <input
            type="range"
            min={-12}
            max={12}
            step={0.5}
            value={preampDb}
            onChange={(e) => setPreampDb(Number(e.target.value))}
            className="h-20 w-2 accent-[var(--color-accent)] [writing-mode:vertical-lr] [direction:rtl]"
          />
          <span className="font-mono text-[9px] tabular-nums">{preampDb}</span>
        </div>
        {EQ_FREQUENCIES.map((freq, idx) => (
          <div
            key={freq}
            className="flex flex-col items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/40 p-1.5"
          >
            <span className="font-mono text-[9px] text-[var(--color-muted)]">
              {freq >= 1000 ? `${freq / 1000}k` : freq}
            </span>
            <input
              type="range"
              min={-12}
              max={12}
              step={0.5}
              value={gains[idx]}
              onChange={(e) => setBandGain(idx, Number(e.target.value))}
              aria-label={`${freq} Hz`}
              className="h-20 w-2 accent-[var(--color-accent)] [writing-mode:vertical-lr] [direction:rtl]"
            />
            <span className="font-mono text-[9px] tabular-nums">{gains[idx]}</span>
          </div>
        ))}
      </div>
    </>
  );
}
