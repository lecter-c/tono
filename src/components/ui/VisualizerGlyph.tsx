import type { VisualizerStyle } from '../../types/theme';

export function VisualizerGlyph({ id }: { id: VisualizerStyle }) {
  const stroke = 'currentColor';
  switch (id) {
    case 'bars':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <path d="M5 20v-6M9.5 20V9M14 20V6M18.5 20v-9M23 20v-5" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'halo':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="8.5" stroke={stroke} strokeWidth="1.5" strokeDasharray="3 2" />
          <circle cx="14" cy="14" r="4.5" stroke={stroke} strokeWidth="1.4" opacity="0.65" />
        </svg>
      );
    case 'wave':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <path d="M3 14c3-6 5-6 8 0s5 6 8 0 4-4 6 0" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M3 16c3 4 5 4 8 0s5-4 8 0 4 3 6 0" stroke={stroke} strokeWidth="1.1" opacity="0.55" strokeLinecap="round" />
        </svg>
      );
    case 'orbitRings':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <path d="M14 5a9 9 0 0 1 8.5 6M22 17a9 9 0 0 1-14 4M6 12a9 9 0 0 1 5-6" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="14" cy="14" r="3.5" stroke={stroke} strokeWidth="1.3" opacity="0.7" />
        </svg>
      );
    case 'ditherOled':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="currentColor" aria-hidden="true">
          <rect x="5" y="7" width="3" height="3" rx="0.5" />
          <rect x="11" y="7" width="3" height="3" rx="0.5" opacity="0.6" />
          <rect x="17" y="7" width="3" height="3" rx="0.5" />
          <rect x="8" y="12" width="3" height="3" rx="0.5" />
          <rect x="14" y="12" width="3" height="3" rx="0.5" />
          <rect x="20" y="12" width="3" height="3" rx="0.5" opacity="0.5" />
          <rect x="5" y="17" width="3" height="3" rx="0.5" opacity="0.7" />
          <rect x="11" y="17" width="3" height="3" rx="0.5" />
          <rect x="17" y="17" width="3" height="3" rx="0.5" />
        </svg>
      );
    case 'kineticRibbon':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <path d="M6 15c0-4 3.5-6 8-2s8 2 8-2c0-3.5-3.5-5-8-1s-8 2-8 5Z" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case 'sculpture3d':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <polygon points="14,4 23,9.5 23,18.5 14,24 5,18.5 5,9.5" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M14 4v20M5 9.5l9 4.5 9-4.5" stroke={stroke} strokeWidth="1.2" opacity="0.65" />
        </svg>
      );
    case 'gyroscope3d':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <ellipse cx="14" cy="14" rx="9.5" ry="4.5" transform="rotate(28 14 14)" stroke={stroke} strokeWidth="1.4" />
          <ellipse cx="14" cy="14" rx="9.5" ry="4.5" transform="rotate(-28 14 14)" stroke={stroke} strokeWidth="1.4" />
          <circle cx="14" cy="14" r="2.2" fill={stroke} />
        </svg>
      );
    case 'kineticIris3d':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="9" stroke={stroke} strokeWidth="1.4" />
          <path d="M14 5l4 7h-8l4-7ZM22 14l-7 4v-8l7 4ZM14 23l-4-7h8l-4 7ZM6 14l7-4v8l-7-4Z" stroke={stroke} strokeWidth="1.15" opacity="0.8" />
        </svg>
      );
    default:
      return <VisualizerGlyphSecondary id={id} />;
  }
}


function VisualizerGlyphSecondary({ id }: { id: VisualizerStyle }) {
  const stroke = 'currentColor';
  switch (id) {
    case 'doubleHelix3d':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <path d="M9 5c6 3 6 6 0 9s-6 6 0 9M19 5c-6 3-6 6 0 9s6 6 0 9" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M10.5 9.5h7M10.5 18.5h7" stroke={stroke} strokeWidth="1.2" opacity="0.65" />
        </svg>
      );
    case 'crystalCluster3d':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <polygon points="14,4 18,12 14,22 10,12" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="8,10 11,15 8,21 5,15" stroke={stroke} strokeWidth="1.2" opacity="0.7" strokeLinejoin="round" />
          <polygon points="20,10 23,15 20,21 17,15" stroke={stroke} strokeWidth="1.2" opacity="0.7" strokeLinejoin="round" />
        </svg>
      );
    case 'origamiFlower3d':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <path d="M14 5l3.5 6.5L24 14l-6.5 2.5L14 23l-3.5-6.5L4 14l6.5-2.5Z" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case 'tensegrity3d':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <path d="M7 20L19 7M9 7l12 13M6 14h16" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          <polygon points="14,5 22,14 14,23 6,14" stroke={stroke} strokeWidth="1" opacity="0.55" />
        </svg>
      );
    case 'lissajous3d':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <path d="M14 5c5 0 8 4 8 9s-3 9-8 9-8-4-8-9 3-9 8-9Z" stroke={stroke} strokeWidth="1.2" opacity="0.45" />
          <path d="M7 14c0-5 14 5 14 0s-14-5-14 0Z" stroke={stroke} strokeWidth="1.6" />
        </svg>
      );
    case 'helicoid3d':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <path d="M14 4v20M7 7h14M8 11.5h12M7 16h14M8 20.5h12" stroke={stroke} strokeWidth="1.45" strokeLinecap="round" />
        </svg>
      );
    case 'metaball3d':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <circle cx="12" cy="14" r="5.5" stroke={stroke} strokeWidth="1.5" />
          <circle cx="19" cy="11" r="3.5" stroke={stroke} strokeWidth="1.4" />
          <circle cx="18" cy="18.5" r="2.5" stroke={stroke} strokeWidth="1.3" opacity="0.75" />
        </svg>
      );
    case 'waveDisc3d':
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <ellipse cx="14" cy="14" rx="9.5" ry="5" stroke={stroke} strokeWidth="1.5" />
          <path d="M8 14v-3M11 14v-4.5M14 14V8M17 14v-4.5M20 14v-3" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="7.5" stroke={stroke} strokeWidth="1.4" opacity="0.6" />
          <path d="M9 19L19 9" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
  }
}
