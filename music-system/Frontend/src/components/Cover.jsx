
import { Music2 } from 'lucide-react';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || ''
).replace(/\/$/, '');

const PALETTES = [
  ['#5b3a7d', '#d8788f'],
  ['#2f4b7c', '#c98bb0'],
  ['#7a3b5c', '#e9a07c'],
  ['#2e5d6b', '#9d7fc4'],
  ['#5a3e6f', '#e58e9a'],
  ['#34506e', '#e3b178'],
];

function getCoverUrl(src) {
  if (!src) return '';

  // Already an absolute URL
  if (/^https?:\/\//i.test(src)) {
    return src;
  }

  // Convert relative path into Render backend URL
  return `${API_BASE_URL}${src.startsWith('/') ? '' : '/'}${src}`;
}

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
        src={getCoverUrl(src)}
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
