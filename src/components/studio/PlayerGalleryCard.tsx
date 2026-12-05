import { useThemeStore } from '../../store/themeStore';
import type { PlayerEngineStyle } from '../../types/theme';
import { SliderRow, StudioCard } from './StudioPrimitives';

const PLAYER_SYSTEMS: Array<{ id: PlayerEngineStyle; name: string; desc: string }> = [
  { id: 'mechanical', name: 'Mekanik Deck', desc: 'Fiziksel 3D tuşlar & makara' },
  { id: 'water', name: 'Su Yüzeyi', desc: 'Dalgalanan havuz & halkalar' },
  { id: 'smoke', name: 'Duman Halkası', desc: 'Akışkan duman çemberi' },
  { id: 'cloud', name: 'Bulut Adası', desc: 'Yumuşak prosedürel bulut' },
  { id: 'ink', name: 'Mürekkep Akışı', desc: 'Çift tonlu akan sıvı şerit' },
  { id: 'jelly', name: 'Jel Adası', desc: 'Bağlı 3 organik metaball lobu' },
  { id: 'liquidGlass', name: 'Sıvı Cam', desc: 'Kırınımlı cam mercek yüzeyi' },
];

function SystemPreview({ id }: { id: PlayerEngineStyle }) {
  if (id === 'water') {
    return (
      <svg viewBox="0 0 80 28" className="h-7 w-full">
        <path d="M 18 14 C 18 22, 62 22, 62 14" fill="none" stroke="var(--color-muted)" strokeWidth="2.5" />
        <ellipse cx="40" cy="13" rx="20" ry="5" fill="var(--color-accent)" opacity="0.28" stroke="var(--color-accent)" strokeWidth="1.2" />
        <ellipse cx="40" cy="13" rx="9" ry="2.2" fill="none" stroke="white" strokeWidth="0.9" opacity="0.7" />
      </svg>
    );
  }
  if (id === 'smoke') {
    return (
      <svg viewBox="0 0 80 28" className="h-7 w-full">
        <ellipse cx="40" cy="14" rx="18" ry="9" fill="none" stroke="var(--color-accent)" strokeWidth="5" opacity="0.38" />
        <ellipse cx="40" cy="14" rx="14" ry="7" fill="none" stroke="var(--color-accent-2, var(--color-accent))" strokeWidth="2" strokeDasharray="8 3" opacity="0.85" />
      </svg>
    );
  }
  if (id === 'cloud') {
    return (
      <svg viewBox="0 0 80 28" className="h-7 w-full">
        <path d="M 22 20 Q 18 14 25 12 Q 28 5 38 7 Q 45 3 52 10 Q 61 11 58 20 Z" fill="var(--color-text)" opacity="0.45" stroke="var(--color-accent)" strokeWidth="1" />
      </svg>
    );
  }
  if (id === 'ink') {
    return (
      <svg viewBox="0 0 80 28" className="h-7 w-full">
        <path d="M 46 4 C 38 11, 27 14, 30 21 C 32 26, 48 26, 51 20 C 53 15, 45 10, 46 4 Z" fill="var(--color-bg)" stroke="var(--color-accent)" strokeWidth="1.8" />
      </svg>
    );
  }
  if (id === 'jelly') {
    return (
      <svg viewBox="0 0 80 28" className="h-7 w-full">
        <rect x="26" y="4" width="28" height="20" rx="6" fill="var(--color-accent)" opacity="0.35" stroke="var(--color-accent)" strokeWidth="1.5" />
        <rect x="32" y="8" width="16" height="12" rx="3" fill="none" stroke="white" strokeWidth="1" opacity="0.55" />
      </svg>
    );
  }
  if (id === 'liquidGlass') {
    return (
      <svg viewBox="0 0 80 28" className="h-7 w-full">
        <polygon points="26,4 54,4 62,10 62,18 54,24 26,24 18,18 18,10" fill="rgba(255,255,255,0.08)" stroke="var(--color-accent)" strokeWidth="1.5" />
        <polygon points="31,8 49,8 54,12 54,16 49,20 31,20 26,16 26,12" fill="none" stroke="white" strokeWidth="0.9" opacity="0.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 80 28" className="h-7 w-full">
      <rect x="12" y="6" width="14" height="16" rx="3" fill="var(--color-surface-elevated)" stroke="var(--color-border)" />
      <rect x="31" y="4" width="18" height="20" rx="4" fill="var(--color-surface-elevated)" stroke="var(--color-accent)" />
      <rect x="54" y="6" width="14" height="16" rx="3" fill="var(--color-surface-elevated)" stroke="var(--color-border)" />
    </svg>
  );
}

export function PlayerGalleryCard({ searchQuery }: { searchQuery: string }) {
  const playerStyle = useThemeStore((s) => s.theme.controls3D.playerStyle);
  const organicIntensity = useThemeStore((s) => s.theme.controls3D.organicIntensity);
  const setControls3D = useThemeStore((s) => s.setControls3D);

  return (
    <StudioCard title="3D Tuş Ailesi Galerisi" badge="7 Sistem" searchQuery={searchQuery} keywords="tuş ailesi 3d sistem mekanik su duman bulut mürekkep jel sıvı cam">
      <div className="grid grid-cols-2 gap-2">
        {PLAYER_SYSTEMS.map((sys) => {
          const active = playerStyle === sys.id;
          return (
            <button
              key={sys.id}
              type="button"
              onClick={() => setControls3D({ playerStyle: sys.id })}
              className={`flex flex-col gap-1.5 rounded-xl border p-2 text-left transition-colors ${
                active ? 'deck-glow-border bg-[var(--color-surface-elevated)]' : 'border-[var(--color-border)] bg-[var(--color-bg)]/60 hover:border-[var(--color-accent)]/60'
              }`}
            >
              <div className="flex h-8 w-full items-center justify-center rounded-lg bg-[var(--color-bg)]/80 px-1">
                <SystemPreview id={sys.id} />
              </div>
              <div>
                <div className="text-xs font-medium text-[var(--color-text)]">{sys.name}</div>
                <div className="text-[10px] text-[var(--color-muted)]">{sys.desc}</div>
              </div>
            </button>
          );
        })}
      </div>
      {playerStyle !== 'mechanical' && (
        <div className="pt-2">
          <SliderRow label="Organik Yüzey Yoğunluğu" valueText={`${Math.round(organicIntensity * 100)}%`} value={organicIntensity} min={0.2} max={1.5} step={0.05} onChange={(v) => setControls3D({ organicIntensity: v })} />
        </div>
      )}
    </StudioCard>
  );
}
