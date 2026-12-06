import { estilo } from './avatar.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { W, H, P } from './juego.jsx';

// Precisión de derecha: desliza el dedo hacia la zona iluminada. Dirección = hacia dónde va; largo = qué tan profundo.
const ZONAS = [
  { n: 'Cruzado', x0: .02, x1: .36, y0: .02, y1: .24 },
  { n: 'Paralelo', x0: .64, x1: .98, y0: .02, y1: .24 },
  { n: 'Profundo al centro', x0: .33, x1: .67, y0: .02, y1: .16 },
];

function dibujar(cx, G, t) {
  cx.fillStyle = '#0b1f40'; cx.fillRect(0, 0, W, H);
  const poly = (pts, f) => { cx.beginPath(); pts.forEach((p, i) => { const q = P(...p); i ? cx.lineTo(...q) : cx.moveTo(...q); }); cx.closePath(); cx.fillStyle = f; cx.fill(); };
  const E = estilo(); poly([[0, 0], [1, 0], [1, 1], [0, 1]], E.cancha);
  const z = G.zona, k = G.esc;
  const cxm = (z.x0 + z.x1) / 2, cym = (z.y0 + z.y1) / 2, hw = (z.x1 - z.x0) / 2 * k, hh = (z.y1 - z.y0) / 2 * k;
  G.box = { x0: cxm - hw, x1: cxm + hw, y0: cym - hh, y1: cym + hh };
  const pulso = .35 + .2 * Math.sin(t / 250);
  poly([[G.box.x0, G.box.y0], [G.box.x1, G.box.y0], [G.box.x1, G.box.y1], [G.box.x0, G.box.y1]], `rgba(233,185,73,${pulso})`);
  cx.strokeStyle = '#fff'; cx.lineWidth = 3;
  [[[0, 0], [1, 0]], [[0, 1], [1, 1]], [[0, 0], [0, 1]], [[1, 0], [1, 1]], [[.12, 0], [.12, 1]], [[.88, 0], [.88, 1]], [[.12, .22], [.88, .22]], [[.12, .78], [.88, .78]], [[.5, .22], [.5, .78]]]
    .forEach(([a, b]) => { cx.beginPath(); cx.moveTo(...P(...a)); cx.lineTo(...P(...b)); cx.stroke(); });
  const n1 = P(0, .5), n2 = P(1, .5);
  cx.fillStyle = '#0b1f40'; cx.fillRect(n1[0] - 14, n1[1] - 30, n2[0] - n1[0] + 28, 30);
  cx.fillStyle = '#fff'; cx.fillRect(n1[0] - 14, n1[1] - 34, n2[0] - n1[0] + 28, 5);
  cx.font = '800 22px DM Sans, sans-serif'; cx.textAlign = 'center'; cx.fillStyle = '#fde68a'; cx.fillText(z.n, W / 2, 60);
  // jugador
  const px = W * .58, py = H - 40;
  cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(px, py + 4, 40, 10, 0, 0, 7); cx.fill();
  cx.fillStyle = '#102a52'; cx.fillRect(px - 14, py - 70, 28, 64);
  cx.fillStyle = '#e9b949'; cx.fillRect(px - 16, py - 118, 32, 52);
  cx.fillStyle = '#f2c9a0'; cx.beginPath(); cx.arc(px, py - 134, 15, 0, 7); cx.fill();
  cx.fillStyle = '#102a52'; cx.fillRect(px - 16, py - 148, 32, 8);
  cx.strokeStyle = E.raqueta === '#1d1a18' || E.raqueta === '#102a52' ? '#e9b949' : E.raqueta; cx.lineWidth = 4; cx.beginPath(); cx.ellipse(px + 44, py - 96, 13, 18, -.6, 0, 7); cx.stroke();
  // trazo
  if (G.drag) { cx.strokeStyle = 'rgba(255,255,255,.8)'; cx.lineWidth = 5; cx.setLineDash([10, 8]); cx.beginPath(); cx.moveTo(G.drag.x0, G.drag.y0); cx.lineTo(G.drag.x, G.drag.y); cx.stroke(); cx.setLineDash([]); }
  const ball = (bx, by, r) => { cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(bx, by + r * 1.6, r, r * .4, 0, 0, 7); cx.fill(); cx.fillStyle = E.bola; cx.beginPath(); cx.arc(bx, by, r, 0, 7); cx.fill(); };
  if (G.anim) {
    const a = G.anim, q = Math.min(1, (t - a.t0) / 650);
    ball(a.from[0] + (a.to[0] - a.from[0]) * q, a.from[1] + (a.to[1] - a.from[1]) * q - Math.sin(q * Math.PI) * 150, 13 - 6 * q);
    return q >= 1;
  }
  if (!G.over) ball(px + 70, py - 70 - Math.abs(Math.sin(t / 300)) * 25, 13);
  return false;
}

export function RetoDerecha({ onEnd, runKey }) {
  const cvRef = useRef(null), g = useRef(null), endRef = useRef(onEnd); endRef.current = onEnd;
  const [hud, setHud] = useState({ score: 0, lives: 3 }), [msg, setMsg] = useState('');
  const decir = t => { setMsg(t); clearTimeout(decir.t); decir.t = setTimeout(() => setMsg(''), 900); };
  const nueva = G => { G.zona = ZONAS[Math.floor(Math.random() * ZONAS.length)]; G.esc = Math.max(.45, 1 - G.score * .05); };

  useEffect(() => { const G = { score: 0, lives: 3, anim: null, drag: null, over: false }; nueva(G); g.current = G; setHud({ score: 0, lives: 3 }); setMsg(''); }, [runKey]);
  useEffect(() => {
    let raf, vivo = true;
    const loop = t => {
      const G = g.current, cx = cvRef.current?.getContext('2d');
      if (G && cx && dibujar(cx, G, t)) {
        const { ok, motivo } = G.anim; G.anim = null;
        if (ok) { G.score++; decir('¡Adentro!'); nueva(G); }
        else { G.lives--; decir(motivo); if (G.lives <= 0) { G.over = true; setTimeout(() => endRef.current(G.score), 600); } }
        setHud({ score: G.score, lives: G.lives });
      }
      if (vivo) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { vivo = false; cancelAnimationFrame(raf); };
  }, []);

  const pt = e => { const r = cvRef.current.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
  const down = e => { e.preventDefault(); const G = g.current; if (!G || G.over || G.anim) return; const p = pt(e); G.drag = { x0: p.x, y0: p.y, x: p.x, y: p.y }; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const move = e => { const G = g.current; if (G?.drag) { const p = pt(e); G.drag.x = p.x; G.drag.y = p.y; } };
  const up = () => {
    const G = g.current; if (!G?.drag) return;
    const { x0, y0, x, y } = G.drag; G.drag = null;
    const dx = x - x0, dy = y - y0;
    if (-dy < 40) { decir('Desliza hacia arriba'); return; }
    const cxL = .5 + (dx / -dy) * .9, cyL = .52 - (-dy / (H * .8)) * .5;
    const b = G.box, ok = cxL >= b.x0 && cxL <= b.x1 && cyL >= b.y0 && cyL <= b.y1;
    const motivo = cyL > .5 ? 'A la red' : cyL < 0 ? 'Larga' : (cxL < 0 || cxL > 1) ? 'Afuera' : 'Fuera de la zona';
    const to = P(Math.max(-.3, Math.min(1.3, cxL)), Math.max(-.15, Math.min(.5, cyL)));
    G.anim = { t0: performance.now(), from: [W * .58 + 70, H - 110], to, ok, motivo };
  };

  return <div className="rs-stage" style={{ touchAction: "none" }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { if (g.current) g.current.drag = null; }} role="button" aria-label="Desliza hacia la zona iluminada">
    <canvas ref={cvRef} width={W} height={H} style={{ touchAction: 'none' }} />
    <div className="rs-serve">Derechas: {hud.score} · Vidas: {'●'.repeat(hud.lives)}{'○'.repeat(3 - hud.lives)}</div>
    <div className="rs-msg">{msg}</div>
    <p className="rs-hint">Desliza el dedo hacia la zona dorada: la dirección marca hacia dónde va y el largo, qué tan profundo. Con 3 fallas termina el reto.</p>
  </div>;
}
