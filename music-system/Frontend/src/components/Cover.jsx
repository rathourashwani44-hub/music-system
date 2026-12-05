
import { Music2 } from 'lucide-react';
import { mediaUrl } from '../api.js';

const PALETTES = [
  ['#5b3a7d', '#d8788f'],
  ['#2f4b7c', '#c98bb0'],
  ['#7a3b5c', '#e9a07c'],
  ['#2e5d6b', '#9d7fc4'],
  ['#5a3e6f', '#e58e9a'],
  ['#34506e', '#e3b178'],
];

export default function Cover({
  src,
  seed = '',
  className = '',
  alt = '',
}) {
  if (src) {
    return (
      <img
        className={`cover ${className}`}
        src={mediaUrl(src)}
        alt={alt}
        loading="lazy"
        draggable="false"
        onError={(e) => {
          e.currentTarget.style.display = 'none';
        }}
      />
    );
  }

  let h = 0;

  for (const c of String(seed)) {
    h = (h * 31 + c.charCodeAt(0)) >>> 0;
  }

  const [a, b] = PALETTES[h % PALETTES.length];

  return (
    <div
      className={`cover cover-fallback ${className}`}
      style={{
        background: `linear-gradient(145deg, ${a}, ${b})`,
      }}
      aria-label={alt}
    >
      <Music2 size={28} />
    </div>
  );
}
