import type { CSSProperties } from 'react';
import { CoverImage } from '../comic/CoverImage';
import { hashString } from '../comic/seed';
import { useResolvedCover } from '../covers/useResolvedCover';
import '../../styles/comic-covers.css';

interface Props {
  /** Kapak anahtarı: spotify:<id> | local:<id> | liked. */
  coverKey: string;
  name: string;
  imageUrl?: string | null;
  playing?: boolean;
  className?: string;
}

/** Deterministik hafif açı (-1.5..1.5°): aynı anahtar her zaman aynı eğim. */
export function coverTilt(seed: string): number {
  return ((hashString(seed) % 31) - 15) / 10;
}

/** Çizgi roman paneli kapak: kayıtlı tercih > liste görseli > ComicCover. */
export function PlaylistCover({ coverKey, name, imageUrl, playing = false, className }: Props) {
  const src = useResolvedCover(coverKey, { imageUrl });
  const style = { '--cv-tilt': `${coverTilt(coverKey)}deg` } as CSSProperties;
  return (
    <span className={`tono-cover tcv${className ? ` ${className}` : ''}`} data-testid="playlist-cover" style={style} aria-hidden="true">
      <CoverImage src={src} title={name} seed={coverKey} alt="" />
      {playing && <span className="tcv-eq" data-testid="playlist-eq"><i /><i /><i /></span>}
    </span>
  );
}
