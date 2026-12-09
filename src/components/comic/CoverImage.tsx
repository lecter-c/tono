import { memo, useEffect, useState } from 'react';
import { ComicCover } from './ComicCover';
import './comic-kit.css';

export interface CoverImageProps {
  src?: string | null;
  title: string;
  seed: string;
  alt?: string;
  className?: string;
}

function CoverImageBase({ src, title, seed, alt, className }: CoverImageProps) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showImg = !!src && !failed;
  return (
    <div className={`comic-cover-frame${className ? ` ${className}` : ''}`}>
      {showImg ? (
        <img
          src={src as string}
          alt={alt ?? title}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <ComicCover title={title} seed={seed} />
      )}
    </div>
  );
}

export const CoverImage = memo(CoverImageBase);
