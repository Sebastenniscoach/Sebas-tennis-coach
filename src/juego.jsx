import { estilo } from './avatar.jsx';
import React, { useEffect, useRef, useState } from 'react';

// Reto de saque SEBT: mini juego de tiempo con récords semanales compartidos (tabla game_scores).
export const W = 600, H = 800;
export const P = (x, y) => { const w = 160 + y * 300; return [W / 2 + (x - .5) * w * 2, 120 + y * 560]; };
export const corto = n => { const p = String(n || '').trim().split(/\s+/); return p[0] ? (p[0] + (p[1] ? ' ' + p[1][0] + '.' : '')).slice(0, 20) : 'Jugador'; };

function dibujarCancha(cx, g, t) {
  cx.fillStyle = '#0b1f40'; cx.fillRect(0, 0, W, H);
  const gr = cx.createRadialGradient(W / 2, -80, 40, W / 2, -80, 700); gr.addColorStop(0, '#2a4f8a'); gr.addColorStop(1, '#0b1f40'); cx.fillStyle = gr; cx.fillRect(0, 0, W, H * .45);
  const poly = (pts, f) => { cx.beginPath(); pts.forEach((p, i) => { const q = P(...p); i ? cx.lineTo(...q) : cx.moveTo(...q); }); cx.closePath(); cx.fillStyle = f; cx.fill(); };
  const E = estilo(); poly([[0, 0], [1, 0], [1, 1], [0, 1]], E.cancha);
  poly([[.12, .22], [.5, .22], [.5, .5], [.12, .5]], E.cancha2);
  cx.lineWidth = 3; cx.strokeStyle = '#fff';
  [[[0, 0], [1, 0]], [[0, 1], [1, 1]], [[0, 0], [0, 1]], [[1, 0], [1, 1]], [[.12, 0], [.12, 1]], [[.88, 0], [.88, 1]], [[.12, .78], [.88, .78]], [[.12, .22], [.88, .22]], [[.5, .22], [.5, .78]]]
    .forEach(([a, b]) => { cx.beginPath(); cx.moveTo(...P(...a)); cx.lineTo(...P(...b)); cx.stroke(); });
  const n1 = P(0, .5), n2 = P(1, .5);
  cx.fillStyle = '#0b1f40'; cx.fillRect(n1[0] - 14, n1[1] - 34, n2[0] - n1[0] + 28, 34);
  cx.strokeStyle = '#e9e9e9'; cx.lineWidth = 1; for (let x = n1[0]; x < n2[0]; x += 10) { cx.beginPath(); cx.moveTo(x, n1[1] - 34); cx.lineTo(x, n1[1]); cx.stroke(); }
  cx.fillStyle = '#fff'; cx.fillRect(n1[0] - 14, n1[1] - 38, n2[0] - n1[0] + 28, 6);
  const a = P(.15, .25), b = P(.47, .47);
  cx.strokeStyle = '#e9b949'; cx.setLineDash([8, 6]); cx.lineWidth = 2; cx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); cx.setLineDash([]);
  const t2 = P(.15 + g.target.x * .32, .27 + .18 * g.target.y);
  cx.fillStyle = 'rgba(233,185,73,.25)'; cx.beginPath(); cx.ellipse(t2[0], t2[1], 26, 12, 0, 0, 7); cx.fill(); cx.strokeStyle = '#e9b949'; cx.lineWidth = 2; cx.stroke();
  cx.font = '800 18px DM Sans, sans-serif'; cx.textAlign = 'center'; cx.fillStyle = '#e9b949'; cx.fillText('SEBT', W / 2, P(.5, 1)[1] + 44);
  const x = W * .66, y = H - 40, up = g.state === 'fly';
  cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(x, y + 4, 40, 10, 0, 0, 7); cx.fill();
  cx.fillStyle = '#102a52'; cx.fillRect(x - 14, y - 70, 28, 64);
  cx.fillStyle = '#e9b949'; cx.fillRect(x - 16, y - 118, 32, 52);
  cx.fillStyle = '#f2c9a0'; cx.beginPath(); cx.arc(x, y - 134, 15, 0, 7); cx.fill();
  cx.fillStyle = '#102a52'; cx.fillRect(x - 16, y - 148, 32, 8);
  cx.strokeStyle = '#f2c9a0'; cx.lineWidth = 8; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(x + 14, y - 112); cx.lineTo(x + 32, up ? y - 176 : y - 150); cx.stroke();
  cx.strokeStyle = '#ddd'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(x + 32, up ? y - 176 : y - 150); cx.lineTo(x + 36, up ? y - 206 : y - 186); cx.stroke();
  cx.strokeStyle = E.raqueta === '#1d1a18' || E.raqueta === '#102a52' ? '#e9b949' : E.raqueta; cx.lineWidth = 4; cx.beginPath(); cx.ellipse(x + 38, up ? y - 222 : y - 202, 13, 18, .1, 0, 7); cx.stroke();
  const ball = (bx, by, r) => { cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(bx, by + r * 1.6, r, r * .4, 0, 0, 7); cx.fill(); cx.fillStyle = E.bola; cx.beginPath(); cx.arc(bx, by, r, 0, 7); cx.fill(); cx.strokeStyle = '#fff'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(bx - r * .6, by, r * .8, -1, 1); cx.stroke(); };
  if (g.anim) {
    const k = Math.min(1, (t - g.anim.t0) / 520);
    ball(g.anim.from[0] + (g.anim.to[0] - g.anim.from[0]) * k, g.anim.from[1] + (g.anim.to[1] - g.anim.from[1]) * k - Math.sin(k * Math.PI) * 120, 14 - 6 * k);
    return k >= 1;
  }
  if (g.state === 'aim') ball(W * .66 + 38, H - 222 - Math.abs(Math.sin(t / 400)) * 40, 14);
  return false;
}

export function RetoSaque({ onEnd, runKey }) {
  const cvRef = useRef(null), markRef = useRef(null), g = useRef({ state: 'aim', pos: 0, dir: 1, speed: .55, zoneX: .37, zoneW: .26, target: { x: .5, y: .5 }, anim: null, last: 0 });
  const [score, setScore] = useState(0), [second, setSecond] = useState(false), [zone, setZone] = useState({ x: .37, w: .26 }), [msg, setMsg] = useState('');
  const scoreRef = useRef(0), secondRef = useRef(false), endRef = useRef(onEnd); endRef.current = onEnd;

  const nuevoPunto = () => {
    const s = scoreRef.current, G = g.current;
    G.zoneW = Math.max(.09, .26 - s * .012); G.speed = Math.min(1.6, .55 + s * .06);
    G.zoneX = .05 + Math.random() * (.9 - G.zoneW); G.target = { x: .25 + Math.random() * .5, y: .5 };
    setZone({ x: G.zoneX, w: G.zoneW }); G.state = 'aim';
  };
  const decir = t => { setMsg(t); clearTimeout(decir.t); decir.t = setTimeout(() => setMsg(''), 900); };
  const terminarTiro = () => {
    const { inside, ace } = g.current.anim; g.current.anim = null;
    if (inside) { scoreRef.current++; setScore(scoreRef.current); secondRef.current = false; setSecond(false); decir(ace ? '¡Ace!' : '¡Adentro!'); setTimeout(nuevoPunto, 650); }
    else if (!secondRef.current) { secondRef.current = true; setSecond(true); decir('Falta'); setTimeout(() => { g.current.state = 'aim'; }, 650); }
    else { decir('Doble falta'); g.current.state = 'over'; setTimeout(() => endRef.current(scoreRef.current), 600); }
  };
  const sacar = () => {
    const G = g.current; if (G.state !== 'aim') return;
    const c = G.zoneX + G.zoneW / 2, inside = G.pos >= G.zoneX && G.pos <= G.zoneX + G.zoneW, ace = inside && Math.abs(G.pos - c) <= G.zoneW * .15;
    const good = P(.15 + G.target.x * .32, .27 + .18 * G.target.y);
    const miss = G.pos < G.zoneX ? P(.2 + Math.random() * .25, .5) : P(.15 + Math.random() * .3, .04 + Math.random() * .1);
    G.anim = { t0: performance.now(), from: [W * .66 + 38, H - 222], to: inside ? good : miss, inside, ace }; G.state = 'fly';
  };
  useEffect(() => { scoreRef.current = 0; secondRef.current = false; setScore(0); setSecond(false); setMsg(''); g.current.anim = null; nuevoPunto(); }, [runKey]);
  useEffect(() => {
    let raf, vivo = true;
    const loop = t => {
      const G = g.current, dt = Math.min(.05, (t - G.last) / 1000 || 0); G.last = t;
      if (G.state === 'aim') { G.pos += G.dir * G.speed * dt; if (G.pos > 1) { G.pos = 1; G.dir = -1; } if (G.pos < 0) { G.pos = 0; G.dir = 1; } }
      if (markRef.current) markRef.current.style.left = G.pos * 100 + '%';
      const cx = cvRef.current?.getContext('2d');
      if (cx && dibujarCancha(cx, G, t)) terminarTiro();
      if (vivo) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const key = e => { if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement?.tagName || '')) { e.preventDefault(); sacar(); } };
    document.addEventListener('keydown', key);
    return () => { vivo = false; cancelAnimationFrame(raf); document.removeEventListener('keydown', key); };
  }, []);
  return <div className="rs-stage" onPointerDown={e => { e.preventDefault(); sacar(); }} role="button" aria-label="Cancha. Toca para sacar">
    <canvas ref={cvRef} width={W} height={H} />
    <div className="rs-serve">{second ? '2º saque' : '1er saque'} · {score} seguidos</div>
    <div className="rs-msg">{msg}</div>
    <div className="rs-bar"><div className="rs-zone" style={{ left: zone.x * 100 + '%', width: zone.w * 100 + '%' }}><i /></div><div className="rs-mark" ref={markRef} /></div>
    <p className="rs-hint">Toca la cancha cuando la línea blanca pase por lo verde. Lo verde claro es un ace. Dos fallas seguidas = doble falta.</p>
  </div>;
}
