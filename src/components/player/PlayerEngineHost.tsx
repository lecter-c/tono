import { useThemeStore } from '../../store/themeStore';
import { Transport3DCanvas } from '../deck3d/Transport3DCanvas';
import { OrganicPlayerStage } from './OrganicPlayerStage';

export function PlayerEngineHost() {
  const playerStyle = useThemeStore((s) => s.theme.controls3D.playerStyle);

  if (playerStyle === 'mechanical') {
    return <Transport3DCanvas />;
  }

  return <OrganicPlayerStage styleMode={playerStyle} />;
}
