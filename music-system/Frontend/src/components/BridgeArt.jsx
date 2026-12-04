import { useMemo } from 'react';

export default function BridgeArt() {
  const { cables, hangers, lights, windows, streaks } = useMemo(() => {
    const deckY = 640;
    const T1 = { x: 470, top: 120 };
    const T2 = { x: 1180, top: 120 };
    // y of a sagging cable between two points
    const seg = (x0, y0, x1, y1, sag) => (x) => {
      const t = (x - x0) / (x1 - x0);
      return y0 + (y1 - y0) * t + sag * 4 * t * (1 - t);
    };
    const parts = [
      { x0: -20, x1: T1.x, f: seg(-20, 470, T1.x, T1.top, 60) },
      { x0: T1.x, x1: T2.x, f: seg(T1.x, T1.top, T2.x, T2.top, 260) },
      { x0: T2.x, x1: 1620, f: seg(T2.x, T2.top, 1620, 470, 60) },
    ];
    const cableY = (x) => parts.find((p) => x >= p.x0 && x <= p.x1).f(x);

    const cables = parts.map((p) => {
      let d = '';
      for (let x = p.x0; x <= p.x1; x += 10) d += `${d ? 'L' : 'M'}${x},${p.f(x).toFixed(1)}`;
      return d;
    });
    const hangers = [];
    const lights = [];
    for (let x = 0; x <= 1600; x += 26) {
      const y = cableY(x);
      hangers.push({ x, y, h: deckY - y });
      lights.push({ x, y });
    }
    const windows = [];
    for (let i = 0; i < 90; i++) {
      windows.push({ x: (i * 97) % 1600, y: 700 + ((i * 53) % 26), o: 0.25 + ((i * 7) % 10) / 20 });
    }
    const streaks = [];
    for (let i = 0; i < 26; i++) streaks.push({ x: (i * 211) % 1500, y: 720 + ((i * 37) % 170), w: 40 + ((i * 29) % 120) });
    return { cables, hangers, lights, windows, streaks };
  }, []);

  return (
    <svg className="bridge-art" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b343c" />
          <stop offset="0.6" stopColor="#4b5761" />
          <stop offset="1" stopColor="#6a7680" />
        </linearGradient>
        <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#38434c" />
          <stop offset="1" stopColor="#12181d" />
        </linearGradient>
        <linearGradient id="fog" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7d8892" stopOpacity="0" />
          <stop offset="1" stopColor="#7d8892" stopOpacity="0.55" />
        </linearGradient>
        <radialGradient id="glow">
          <stop offset="0" stopColor="#ffeab8" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffeab8" stopOpacity="0" />
        </radialGradient>
        <filter id="soft"><feGaussianBlur stdDeviation="1.2" /></filter>
      </defs>
      <rect width="1600" height="900" fill="url(#sky)" />
      <rect y="690" width="1600" height="210" fill="url(#water)" />
      {/* skyline */}
      <g fill="#2a323a" opacity="0.8">
        <rect x="60" y="640" width="40" height="60" /><rect x="120" y="610" width="30" height="90" /><rect x="170" y="650" width="60" height="50" />
        <rect x="300" y="625" width="26" height="75" /><rect x="640" y="640" width="70" height="60" /><rect x="740" y="600" width="34" height="100" />
        <rect x="800" y="630" width="50" height="70" /><rect x="900" y="645" width="80" height="55" /><rect x="1330" y="620" width="34" height="80" />
        <rect x="1400" y="650" width="70" height="50" /><rect x="1500" y="615" width="40" height="85" />
      </g>
      <g fill="#ffd9a0">{windows.map((w, i) => <rect key={i} x={w.x} y={w.y} width="3" height="3" opacity={w.o} />)}</g>
      <g stroke="#ffcf8a" strokeWidth="2" opacity="0.18" strokeLinecap="round">
        {streaks.map((s, i) => <line key={i} x1={s.x} y1={s.y} x2={s.x + s.w} y2={s.y} />)}
      </g>
      {/* towers */}
      {[470, 1180].map((x) => (
        <g key={x} stroke="#161c21" fill="none">
          <rect x={x - 46} y="120" width="14" height="560" fill="#161c21" />
          <rect x={x + 32} y="120" width="14" height="560" fill="#161c21" />
          <rect x={x - 46} y="116" width="92" height="12" fill="#161c21" />
          <g strokeWidth="6">
            {[0, 1, 2, 3, 4].map((i) => {
              const y0 = 140 + i * 100;
              return (
                <g key={i}>
                  <line x1={x - 36} y1={y0} x2={x + 38} y2={y0 + 100} />
                  <line x1={x + 38} y1={y0} x2={x - 36} y2={y0 + 100} />
                </g>
              );
            })}
          </g>
        </g>
      ))}
      {/* hangers + cables */}
      <g stroke="#10151a" strokeWidth="1.4" opacity="0.85">
        {hangers.map((h, i) => <line key={i} x1={h.x} y1={h.y} x2={h.x} y2={h.y + h.h} />)}
      </g>
      <g stroke="#10151a" strokeWidth="4" fill="none">{cables.map((d, i) => <path key={i} d={d} />)}</g>
      {/* deck */}
      <rect y="636" width="1600" height="14" fill="#12181d" />
      <rect y="650" width="1600" height="26" fill="#1c2127" />
      <g fill="#e88a3c" opacity="0.7">
        {Array.from({ length: 80 }, (_, i) => <rect key={i} x={i * 20 + 4} y="654" width="7" height="16" />)}
      </g>
      {/* cable lights */}
      <g>
        {lights.map((l, i) => (
          <g key={i}>
            <circle cx={l.x} cy={l.y} r="9" fill="url(#glow)" opacity="0.6" />
            <circle cx={l.x} cy={l.y} r="2.2" fill="#fff3d1" filter="url(#soft)" />
          </g>
        ))}
      </g>
      <rect y="420" width="1600" height="480" fill="url(#fog)" />
      <rect width="1600" height="900" fill="#0b0f13" opacity="0.18" />
    </svg>
  );
}
