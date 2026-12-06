import { estilo } from './avatar.jsx';
import React, { useEffect, useRef, useState } from 'react';

// Reflejos de volea: toca las pelotas antes de que pasen la red. 3 vidas; cada vez más rápido.
const W = 600, H = 800;

function fondo(cx) {
  const E = estilo(); cx.fillStyle = E.cancha; cx.fillRect(0, 0, W, H);
  cx.fillStyle = E.cancha2; cx.fillRect(60, 0, W - 120, H);
  cx.strokeStyle = '#fff'; cx.lineWidth = 3;
  cx.strokeRect(60, -10, W - 120, H - 120); cx.beginPath(); cx.moveTo(W / 2, 260); cx.lineTo(W / 2, H - 130); cx.stroke();
  cx.beginPath(); cx.moveTo(60, 260); cx.lineTo(W - 60, 260); cx.stroke();
  // red al frente
  const ny = H - 150;
  cx.fillStyle = '#0b1f40'; cx.fillRect(20, ny, W - 40, 70);
  cx.strokeStyle = '#d9e0ea'; cx.lineWidth = 1;
  for (let x = 20; x < W - 20; x += 12) { cx.beginPath(); cx.moveTo(x, ny); cx.lineTo(x, ny + 70); cx.stroke(); }
  for (let y = ny; y < ny + 70; y += 12) { cx.beginPath(); cx.moveTo(20, y); cx.lineTo(W - 20, y); cx.stroke(); }
  cx.fillStyle = '#fff'; cx.fillRect(14, ny - 6, W - 28, 8);
  cx.fillStyle = '#0b1f40'; cx.fillRect(0, H - 80, W, 80);
  cx.font = '800 18px DM Sans, sans-serif'; cx.textAlign = 'center'; cx.fillStyle = '#e9b949'; cx.fillText('SEBT', W / 2, H - 34);
}

export function RetoVolea({ onEnd, runKey }) {
  const cvRef = useRef(null), g = useRef(null), endRef = useRef(onEnd); endRef.current = onEnd;
  const [hud, setHud] = useState({ score: 0, lives: 3 }), [msg, setMsg] = useState('');
  const decir = t => { setMsg(t); clearTimeout(decir.t); decir.t = setTimeout(() => setMsg(''), 700); };

  useEffect(() => {
    g.current = { balls: [], score: 0, lives: 3, next: 0, last: 0, over: false, pops: [] };
    setHud({ score: 0, lives: 3 }); setMsg('');
  }, [runKey]);

  useEffect(() => {
    let raf, vivo = true;
    const loop = t => {
      const G = g.current, cx = cvRef.current?.getContext('2d');
      if (!G || !cx) { raf = requestAnimationFrame(loop); return; }
      const dt = Math.min(.05, (t - G.last) / 1000 || 0); G.last = t;
      if (!G.over) {
        const nivel = G.score;
        if (t > G.next) {
          G.balls.push({ x: 110 + Math.random() * (W - 220), y: 280 + Math.random() * 40, r: 10, vy: 150 + nivel * 9 + Math.random() * 40, vx: (Math.random() - .5) * 80 });
          G.next = t + Math.max(380, 1100 - nivel * 35);
        }
        for (const b of G.balls) { b.y += b.vy * dt; b.x += b.vx * dt; b.r = 10 + (b.y - 280) / 16; }
        const pasadas = G.balls.filter(b => b.y > H - 110);
        if (pasadas.length) {
          G.balls = G.balls.filter(b => b.y <= H - 110);
          G.lives -= pasadas.length; decir('¡Se fue!');
          if (G.lives <= 0) { G.lives = 0; G.over = true; setTimeout(() => endRef.current(G.score), 600); }
          setHud({ score: G.score, lives: G.lives });
        }
      }
      fondo(cx);
      G.pops = G.pops.filter(p => t - p.t < 300);
      for (const p of G.pops) { cx.strokeStyle = '#e9b949'; cx.lineWidth = 4; cx.beginPath(); cx.arc(p.x, p.y, 20 + (t - p.t) / 6, 0, 7); cx.stroke(); }
      for (const b of G.balls) {
        cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(b.x, b.y + b.r * 1.4, b.r, b.r * .35, 0, 0, 7); cx.fill();
        cx.fillStyle = estilo().bola; cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, 7); cx.fill();
        cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.beginPath(); cx.arc(b.x - b.r * .6, b.y, b.r * .8, -1, 1); cx.stroke();
      }
      if (vivo) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { vivo = false; cancelAnimationFrame(raf); };
  }, []);

  const tocar = e => {
    e.preventDefault();
    const G = g.current; if (!G || G.over) return;
    const r = cvRef.current.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
    let mejor = null, d0 = 1e9;
    for (const b of G.balls) { const d = Math.hypot(b.x - x, b.y - y); if (d < Math.max(46, b.r * 2.4) && d < d0) { d0 = d; mejor = b; } }
    if (mejor) { G.balls = G.balls.filter(b => b !== mejor); G.score++; G.pops.push({ x: mejor.x, y: mejor.y, t: performance.now() }); if (G.score % 10 === 0) decir('¡Muro en la red!'); setHud({ score: G.score, lives: G.lives }); }
  };

  return <div className="rs-stage" onPointerDown={tocar} role="button" aria-label="Toca las pelotas antes de que pasen la red">
    <canvas ref={cvRef} width={W} height={H} />
    <div className="rs-serve">Voleas: {hud.score} · Vidas: {'●'.repeat(hud.lives)}{'○'.repeat(3 - hud.lives)}</div>
    <div className="rs-msg">{msg}</div>
    <p className="rs-hint">Toca cada pelota antes de que pase la red. Si se te escapan 3, termina el reto.</p>
  </div>;
}
