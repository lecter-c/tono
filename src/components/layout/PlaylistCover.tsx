import { useMemo, type CSSProperties } from 'react';
import { coverColors, coverSpec } from '../../lib/playlistCover';
import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';

interface Props {
  id: string;
  name: string;
  playing?: boolean;
  className?: string;
}

/** Tipografik kapak: monogram + saf CSS deseni; görsel dosya/canvas yok. */
export function PlaylistCover({ id, name, playing = false, className }: Props) {
  const accent = useThemeStore((s) => s.theme.design?.accent ?? s.theme.colors.accent);
  const tone = useThemeStore((s) => s.theme.design?.tone ?? 'dark');
  const badge = useUiPreferencesStore((s) => s.playlistBadges[id]);
  const view = useMemo(() => {
    const spec = coverSpec(name, accent, badge);
    const colors = coverColors(spec.hue, tone === 'light' ? 'light' : 'dark');
    return { spec, colors };
  }, [name, accent, badge, tone]);
  const style = {
    '--cv-from': view.colors.from,
    '--cv-to': view.colors.to,
    '--cv-ink': view.colors.ink,
    '--cv-angle': `${view.spec.angle}deg`,
  } as CSSProperties;
  return (
    <span className={`tono-cover${className ? ` ${className}` : ''}`} data-pattern={view.spec.pattern} data-testid="playlist-cover" style={style} aria-hidden="true">
      <span className="tono-cover-pattern" />
      <span className="tono-cover-mono">{view.spec.monogram}</span>
      {playing && <span className="tono-eq" data-testid="playlist-eq"><i /><i /><i /></span>}
    </span>
  );
}
