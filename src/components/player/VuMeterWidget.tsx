import { useEffect, useRef } from 'react';
import { sampleRhythmFrame } from '../../lib/rhythmEngine';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

export function VuMeterWidget({ alwaysVisible = false }: { alwaysVisible?: boolean } = {}) {
  const vuStyle = useThemeStore((s) => s.theme.layout.vuMeterStyle);
  const needleLRef = useRef<SVGLineElement>(null);
  const needleRRef = useRef<SVGLineElement>(null);
  const ledBarsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (vuStyle === 'off') return;
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let raf = 0;
    let smoothL = 0;
    let smoothR = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const pb = usePlayerStore.getState().playback;
      const frame = sampleRhythmFrame(t, pb.isPlaying, pb.currentTrack?.id ?? null);

      const targetL = pb.isPlaying && !reduced ? Math.min(1, frame.bass * 0.85 + frame.mid * 0.35) : 0;
      const targetR = pb.isPlaying && !reduced ? Math.min(1, frame.mid * 0.75 + frame.treble * 0.45) : 0;

      smoothL += (targetL - smoothL) * 0.16;
      smoothR += (targetR - smoothR) * 0.16;

      if (vuStyle === 'analog') {
        const degL = -42 + smoothL * 84;
        const degR = -42 + smoothR * 84;
        if (needleLRef.current) needleLRef.current.style.transform = `rotate(${degL.toFixed(1)}deg)`;
        if (needleRRef.current) needleRRef.current.style.transform = `rotate(${degR.toFixed(1)}deg)`;
      } else if (vuStyle === 'led' && ledBarsRef.current) {
        const children = ledBarsRef.current.children;
        const activeCount = Math.round(((smoothL + smoothR) * 0.5) * children.length);
        for (let i = 0; i < children.length; i++) {
          const el = children[i] as HTMLElement;
          el.style.opacity = i < activeCount ? '1' : '0.2';
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [vuStyle]);

  if (vuStyle === 'off') return null;

  return (
    <div
      data-testid="vu-meter-widget"
      title="Görsel Ritim Simülasyonu (gerçek ses ölçümü değildir)"
      className="cp-vu"
      data-auto={alwaysVisible ? undefined : ''}
    >
      {vuStyle === 'analog' ? (
        <div className="cp-vu__dials">
          {[needleLRef, needleRRef].map((refObj, idx) => (
            <svg key={idx} viewBox="0 0 40 24" className="cp-vu__dial" aria-hidden="true" focusable="false">
              <path className="cp-vu__face" d="M 2 22 A 18 18 0 0 1 38 22 Z" />
              <path className="cp-vu__zone" d="M 29.5 8.5 A 15 15 0 0 1 35 22" />
              <line
                ref={refObj}
                className="cp-vu__needle"
                x1="20"
                y1="22"
                x2="20"
                y2="7"
                style={{ transformOrigin: '20px 22px', transform: 'rotate(-42deg)' }}
              />
              <circle className="cp-vu__hub" cx="20" cy="22" r="2.6" />
            </svg>
          ))}
        </div>
      ) : (
        <div ref={ledBarsRef} className="cp-vu__leds">
          {Array.from({ length: 10 }).map((_, i) => (
            <span
              key={i}
              className="cp-vu__led"
              data-hot={i >= 8 ? '' : undefined}
              style={{ opacity: 0.2 }}
            />
          ))}
        </div>
      )}
      <span className="cp-vu__tag">SIM</span>
    </div>
  );
}
