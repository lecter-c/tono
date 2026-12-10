import { EQ_FREQUENCIES } from '../../lib/eqPresets';
import { useEqAndMacroStore } from '../../store/eqAndMacroStore';
import '../../styles/comic-studio.css';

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
      <div className="cp-curve">
        <svg viewBox="-22 -4 312 72" className="cp-curve__svg h-20 w-full overflow-visible" aria-hidden="true" focusable="false">
          {EQ_FREQUENCIES.map((f, i) => (
            <line key={f} className="cp-curve__tick" x1={(i / 9) * 280} y1="0" x2={(i / 9) * 280} y2="64" />
          ))}
          <line className="cp-curve__grid" x1="0" y1="8" x2="280" y2="8" strokeDasharray="2 5" />
          <line className="cp-curve__grid" x1="0" y1="56" x2="280" y2="56" strokeDasharray="2 5" />
          <line className="cp-curve__zero" x1="0" y1="32" x2="280" y2="32" />
          <text className="cp-curve__label" x="-20" y="35">0 dB</text>
          <text className="cp-curve__label" x="-20" y="11">+12</text>
          <text className="cp-curve__label" x="-20" y="59">-12</text>
          <path className="cp-curve__line" d={curve} />
          <path className="cp-curve__line cp-curve__line--top" d={curve} />
        </svg>
      </div>

      <div className="cp-bands">
        <div className="cp-band cp-band--pre">
          <span className="cp-band__tag">PRE</span>
          <input
            type="range"
            min={-12}
            max={12}
            step={0.5}
            value={preampDb}
            onChange={(e) => setPreampDb(Number(e.target.value))}
            className="cp-vslider"
          />
          <span className="cp-band__val">{preampDb}</span>
        </div>
        {EQ_FREQUENCIES.map((freq, idx) => (
          <div key={freq} className="cp-band">
            <span className="cp-band__tag">{freq >= 1000 ? `${freq / 1000}k` : freq}</span>
            <input
              type="range"
              min={-12}
              max={12}
              step={0.5}
              value={gains[idx]}
              onChange={(e) => setBandGain(idx, Number(e.target.value))}
              aria-label={`${freq} Hz`}
              className="cp-vslider"
            />
            <span className="cp-band__val">{gains[idx]}</span>
          </div>
        ))}
      </div>
    </>
  );
}
