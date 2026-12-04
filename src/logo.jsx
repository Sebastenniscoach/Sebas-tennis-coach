// Logo oficial Sebas Tennis Coach: bola S dorada e insignia "SEBT • TENNIS COACH" (azul marino y oro).
import React from 'react';

export const NAVY = '#102a52';
const S = 'M78 20 C44 16 30 40 50 50 C70 60 58 86 22 80';

function Gold({ id }) {
  return <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stopColor="#fde68a" />
    <stop offset=".5" stopColor="#eab308" />
    <stop offset="1" stopColor="#b7791f" />
  </linearGradient>;
}

// Bola de tenis dorada cuya costura forma la S. `id` debe ser único en la página.
export function BolaS({ size = 40, id = 'bolas', ring = true, title }) {
  return <svg width={size} height={size} viewBox="0 0 100 100" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
    <defs><Gold id={id} /></defs>
    {ring && <circle cx="50" cy="50" r="49" fill={NAVY} />}
    <circle cx="50" cy="50" r={ring ? 40 : 46} fill={`url(#${id})`} />
    <path d={S} transform={ring ? 'translate(6.5 6.5) scale(.87)' : undefined} fill="none" stroke={NAVY} strokeWidth="11" strokeLinecap="round" />
  </svg>;
}

// Insignia circular completa con el nombre alrededor.
export function Insignia({ size = 220, id = 'insignia', title = 'Sebas Tennis Coach' }) {
  return <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label={title}>
    <defs>
      <Gold id={id} />
      <path id={`${id}-ring`} d="M100 100 m-70 0 a70 70 0 1 1 140 0 a70 70 0 1 1 -140 0" />
    </defs>
    <circle cx="100" cy="100" r="96" fill={NAVY} />
    <circle cx="100" cy="100" r="93" fill="none" stroke={`url(#${id})`} strokeWidth="5" />
    <circle cx="100" cy="100" r="85" fill="none" stroke={`url(#${id})`} strokeWidth="4" />
    <text fontFamily="DM Sans, sans-serif" fontSize="20" fontWeight="800" letterSpacing="7" fill={`url(#${id})`}>
      <textPath href={`#${id}-ring`} textLength="436" lengthAdjust="spacing">SEBT • TENNIS COACH •</textPath>
    </text>
    <g transform="translate(56 56) scale(.88)">
      <circle cx="50" cy="50" r="46" fill={`url(#${id})`} />
      <path d={S} fill="none" stroke={NAVY} strokeWidth="11" strokeLinecap="round" />
    </g>
  </svg>;
}
