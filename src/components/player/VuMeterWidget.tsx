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
          el.style.opacity = i < activeCount ? '1' : '0.18';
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
      className={`items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/70 px-2 py-1 ${
        alwaysVisible ? 'flex' : 'hidden lg:flex'
      }`}
    >
      {vuStyle === 'analog' ? (
        <div className="flex items-center gap-1.5">
          {[needleLRef, needleRRef].map((refObj, idx) => (
            <svg key={idx} viewBox="0 0 40 24" className="h-5 w-8 overflow-visible">
              <path
                d="M 4 21 A 17 17 0 0 1 36 21"
                fill="none"
                stroke="var(--color-border)"
                strokeWidth="1.5"
              />
              <path
                d="M 27 8 A 17 17 0 0 1 36 21"
                fill="none"
                stroke="var(--color-accent-2, var(--color-accent))"
                strokeWidth="1.8"
                opacity="0.7"
              />
              <line
                ref={refObj}
                x1="20"
                y1="22"
                x2="20"
                y2="5"
                stroke="var(--color-accent)"
                strokeWidth="1.6"
                strokeLinecap="round"
                style={{ transformOrigin: '20px 22px', transform: 'rotate(-42deg)' }}
              />
              <circle cx="20" cy="22" r="2" fill="var(--color-text)" />
            </svg>
          ))}
        </div>
      ) : (
        <div ref={ledBarsRef} className="flex items-end gap-0.5 py-0.5">
          {Array.from({ length: 10 }).map((_, i) => (
            <span
              key={i}
              className="h-3.5 w-1 rounded-xs transition-opacity duration-75"
              style={{
                backgroundColor:
                  i >= 8
                    ? 'var(--color-accent-2, var(--color-accent))'
                    : 'var(--color-accent)',
                opacity: 0.18,
              }}
            />
          ))}
        </div>
      )}
      <span className="font-mono text-[9px] uppercase tracking-wider text-[var(--color-muted)]">
        SIM
      </span>
    </div>
  );
}
