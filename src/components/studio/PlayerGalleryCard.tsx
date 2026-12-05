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
        <path d="M 4 14 Q 22 6 40 14 T 76 14" fill="none" stroke="var(--color-accent)" strokeWidth="2" />
        <circle cx="40" cy="14" r="7" fill="none" stroke="var(--color-accent)" strokeWidth="1" opacity="0.6" />
      </svg>
    );
  }
  if (id === 'smoke') {
    return (
      <svg viewBox="0 0 80 28" className="h-7 w-full">
        <ellipse cx="40" cy="14" rx="20" ry="9" fill="none" stroke="var(--color-accent)" strokeWidth="4" opacity="0.45" />
        <ellipse cx="40" cy="14" rx="16" ry="7" fill="none" stroke="var(--color-accent-2, var(--color-accent))" strokeWidth="2" opacity="0.8" />
      </svg>
    );
  }
  if (id === 'cloud') {
    return (
      <svg viewBox="0 0 80 28" className="h-7 w-full">
        <circle cx="28" cy="16" r="7" fill="var(--color-accent)" opacity="0.38" />
        <circle cx="40" cy="12" r="10" fill="var(--color-text)" opacity="0.4" />
        <circle cx="52" cy="16" r="7" fill="var(--color-accent-2, var(--color-accent))" opacity="0.38" />
      </svg>
    );
  }
  if (id === 'ink') {
    return (
      <svg viewBox="0 0 80 28" className="h-7 w-full">
        <path d="M 4 10 C 24 2, 56 22, 76 10" fill="none" stroke="var(--color-accent)" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
        <path d="M 4 18 C 24 26, 56 6, 76 18" fill="none" stroke="var(--color-accent-2, var(--color-accent))" strokeWidth="3.5" strokeLinecap="round" opacity="0.65" />
      </svg>
    );
  }
  if (id === 'jelly') {
    return (
      <svg viewBox="0 0 80 28" className="h-7 w-full">
        <line x1="20" y1="14" x2="60" y2="14" stroke="var(--color-accent)" strokeWidth="4" strokeLinecap="round" opacity="0.4" />
        <circle cx="20" cy="14" r="5" fill="var(--color-accent-2, var(--color-accent))" opacity="0.8" />
        <circle cx="40" cy="14" r="8" fill="var(--color-accent)" opacity="0.85" />
        <circle cx="60" cy="14" r="5" fill="var(--color-accent-2, var(--color-accent))" opacity="0.8" />
      </svg>
    );
  }
  if (id === 'liquidGlass') {
    return (
      <svg viewBox="0 0 80 28" className="h-7 w-full">
        <rect x="14" y="4" width="52" height="20" rx="10" fill="rgba(255,255,255,0.08)" stroke="var(--color-accent)" strokeWidth="1.5" />
        <line x1="24" y1="9" x2="46" y2="9" stroke="white" strokeWidth="1.2" opacity="0.45" strokeLinecap="round" />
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
