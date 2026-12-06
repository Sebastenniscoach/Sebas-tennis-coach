import React, { useEffect, useRef, useState } from 'react';

// Avatar SEBT: lo básico es libre; ropa, accesorios, raqueta, bola y cancha se desbloquean con puntos y constancia.
export const PIEL = ['#f8d9c0', '#eec19b', '#d9a066', '#b97a48', '#8d5a33', '#5e3a22'];
export const PELO_COLOR = ['#1d1a18', '#4a2c1a', '#7a4a24', '#b8742f', '#e2c06b', '#c4452c'];
export const PELO = [['corto', 'Corto'], ['medio', 'Medio'], ['largo', 'Largo'], ['coleta', 'Coleta'], ['chongo', 'Chongo'], ['rizado', 'Rizado'], ['rapado', 'Rapado']];
export const CUERPO = [['delgado', 'Delgado', 44], ['medio', 'Medio', 52], ['robusto', 'Robusto', 62]];
export const NIVELES = [[0, 'Novato'], [200, 'Bronce'], [600, 'Plata'], [1200, 'Oro'], [2500, 'Élite SEBT']];
export const nivelDe = pts => NIVELES.reduce((a, n) => pts >= n[0] ? n : a, NIVELES[0]);

// req: pts (puntos ganados en total), racha (mejor racha de días), clases (clases asistidas), duelos (duelos ganados)
export const ITEMS = {
  top: [
    { id: 'blanca', n: 'Playera blanca', c: '#f4f6fb' }, { id: 'azul', n: 'Playera azul', c: '#1c4580' },
    { id: 'roja', n: 'Playera roja', c: '#d6453a', req: { pts: 200 } }, { id: 'verde', n: 'Playera verde', c: '#3b9a37', req: { pts: 200 } },
    { id: 'rosa', n: 'Playera rosa', c: '#e86fa0', req: { pts: 400 } }, { id: 'tank', n: 'Tank morado', c: '#7b5bd6', req: { pts: 600 }, tank: true },
    { id: 'dorada', n: 'Playera dorada', c: '#e9b949', req: { pts: 1200 } }, { id: 'sebt', n: 'Polo oficial SEBT', c: '#102a52', req: { pts: 2500 }, polo: true },
  ],
  bottom: [
    { id: 'short', n: 'Short azul', c: '#102a52', t: 'short' }, { id: 'falda', n: 'Falda azul', c: '#102a52', t: 'falda' },
    { id: 'shortb', n: 'Short blanco', c: '#f4f6fb', t: 'short', req: { pts: 200 } }, { id: 'faldab', n: 'Falda blanca', c: '#f4f6fb', t: 'falda', req: { pts: 200 } },
    { id: 'vestido', n: 'Vestido azul', c: '#1c4580', t: 'vestido', req: { pts: 600 } }, { id: 'faldap', n: 'Falda plisada rosa', c: '#e86fa0', t: 'falda', req: { pts: 800 } },
    { id: 'shortm', n: 'Short morado (como Sebas)', c: '#5b2a86', t: 'short', req: { pts: 400 } }, { id: 'vestidod', n: 'Vestido dorado', c: '#e9b949', t: 'vestido', req: { pts: 1200 } }, { id: 'shortd', n: 'Short dorado', c: '#e9b949', t: 'short', req: { pts: 1200 } },
  ],
  cabeza: [
    { id: 'nada', n: 'Sin accesorio' }, { id: 'banda', n: 'Banda para la cabeza', req: { racha: 7 } },
    { id: 'gorra', n: 'Gorra SEBT', req: { pts: 200 } }, { id: 'gorrab', n: 'Gorra blanca (como Sebas)', req: { pts: 400 } }, { id: 'visera', n: 'Visera', req: { pts: 600 } },
    { id: 'gorrad', n: 'Gorra dorada', req: { clases: 25 } }, { id: 'corona', n: 'Corona de campeón', req: { duelos: 5 } },
  ],
  munecas: [{ id: 'nada', n: 'Sin muñequeras' }, { id: 'blancas', n: 'Muñequeras blancas', req: { pts: 200 } }, { id: 'doradas', n: 'Muñequeras doradas', req: { clases: 10 } }],
  tenis: [{ id: 'blancos', n: 'Tenis blancos', c: '#ffffff' }, { id: 'azules', n: 'Tenis azules', c: '#3d6fd1', req: { pts: 600 } }, { id: 'neon', n: 'Tenis neón', c: '#c6f24a', req: { racha: 14 } }, { id: 'dorados', n: 'Tenis dorados', c: '#e9b949', req: { pts: 1200 } }],
  raqueta: [
    { id: 'junior', n: 'Raqueta junior', c: '#3d6fd1' }, { id: 'clasica', n: 'Raqueta clásica', c: '#f4f6fb', req: { pts: 200 } },
    { id: 'pro', n: 'Raqueta pro roja', c: '#d6453a', req: { pts: 600 } }, { id: 'rayo', n: 'Raqueta relámpago', c: '#c6f24a', req: { duelos: 1 } },
    { id: 'coach', n: 'Raqueta negra y amarilla (como Sebas)', c: '#1d1a18', c3: '#f2d21b', req: { pts: 1800 } }, { id: 'dorada', n: 'Raqueta dorada', c: '#e9b949', req: { pts: 1200 } }, { id: 'sebt', n: 'Raqueta SEBT azul y oro', c: '#102a52', req: { pts: 2500 } },
  ],
  bola: [{ id: 'amarilla', n: 'Bola amarilla', c: '#d9f24a' }, { id: 'verde', n: 'Bola verde', c: '#9be15d' }, { id: 'naranja', n: 'Bola naranja', c: '#f39c34' }, { id: 'roja', n: 'Bola roja', c: '#e5533d' }, { id: 'dorada', n: 'Bola dorada', c: '#f2c84b', req: { pts: 1200 } }],
  cancha: [
    { id: 'dura', n: 'Cancha dura azul', c: '#1c4580', c2: '#23529a' }, { id: 'arcilla', n: 'Arcilla', c: '#c2612e', c2: '#cf7140', req: { pts: 600 } },
    { id: 'pasto', n: 'Pasto', c: '#3b7a2a', c2: '#4a8c36', req: { clases: 25 } }, { id: 'morada', n: 'Cancha rápida morada', c: '#5b3f9e', c2: '#6c50b0', req: { racha: 30 } },
    { id: 'estadio', n: 'Estadio SEBT', c: '#102a52', c2: '#1c3d73', req: { pts: 2500 } },
  ],
  extra: [{ id: 'nada', n: 'Sin efecto' }, { id: 'lentes', n: 'Lentes de sol', req: { racha: 10 } }, { id: 'lentesg', n: 'Lentes sobre la gorra (como Sebas)', req: { racha: 10 } }, { id: 'aura', n: 'Aura de fuego', req: { racha: 30 } }, { id: 'medalla', n: 'Medalla de torneo', req: { clases: 50 } }],
};
export const CATS = [['top', 'Playera'], ['bottom', 'Short, falda o vestido'], ['cabeza', 'Cabeza'], ['munecas', 'Muñequeras'], ['tenis', 'Tenis'], ['raqueta', 'Raqueta'], ['bola', 'Bola'], ['cancha', 'Cancha'], ['extra', 'Efectos']];
export const BASE = { g: 'nino', piel: 1, pelo: 'corto', peloC: 1, cuerpo: 'medio', top: 'blanca', bottom: 'short', cabeza: 'nada', munecas: 'nada', tenis: 'blancos', raqueta: 'junior', bola: 'amarilla', cancha: 'dura', extra: 'nada' };
const BASE_NINA = { ...BASE, g: 'nina', pelo: 'coleta', bottom: 'falda' };

export function parseAvatar(v) {
  if (v && typeof v === 'object') return { ...BASE, ...v };
  try { if (String(v || '').startsWith('{')) return { ...BASE, ...JSON.parse(v) }; } catch (e) {}
  return null;
}
export const item = (cat, id) => ITEMS[cat].find(x => x.id === id) || ITEMS[cat][0];
export function libre(req, prog) {
  if (!req) return true;
  return (!req.pts || prog.pts >= req.pts) && (!req.racha || prog.racha >= req.racha) && (!req.clases || prog.clases >= req.clases) && (!req.duelos || prog.duelos >= req.duelos);
}
export function falta(req, prog) {
  if (!req) return '';
  if (req.pts && prog.pts < req.pts) return `${req.pts - prog.pts} puntos más (${nivelDe(req.pts)[1]})`;
  if (req.racha && prog.racha < req.racha) return `racha de ${req.racha} días`;
  if (req.clases && prog.clases < req.clases) return `${req.clases} clases (llevas ${prog.clases})`;
  if (req.duelos && prog.duelos < req.duelos) return `ganar ${req.duelos} duelo${req.duelos > 1 ? 's' : ''}`;
  return '';
}

// Colores para los retos (cancha, bola, raqueta) según el avatar guardado en este celular.
let _est = null;
export function estilo() {
  if (_est) return _est;
  let a = BASE; try { a = { ...BASE, ...JSON.parse(localStorage.getItem('sebt-estilo') || '{}') }; } catch (e) {}
  const c = item('cancha', a.cancha); _est = { cancha: c.c, cancha2: c.c2, bola: item('bola', a.bola).c, raqueta: item('raqueta', a.raqueta).c };
  return _est;
}
export function guardarEstilo(a) { _est = null; try { localStorage.setItem('sebt-estilo', JSON.stringify({ cancha: a.cancha, bola: a.bola, raqueta: a.raqueta })); } catch (e) {} }

export function AvatarSVG({ a, size = 160, fondo = true, title, habla = false }) {
  a = { ...BASE, ...(a || {}) };
  const skin = PIEL[a.piel] || PIEL[1], hair = PELO_COLOR[a.peloC] || PELO_COLOR[1];
  const w = (CUERPO.find(c => c[0] === a.cuerpo) || CUERPO[1])[2], x0 = 100 - w / 2, x1 = 100 + w / 2;
  const top = item('top', a.top), bot = item('bottom', a.bottom), ten = item('tenis', a.tenis), raq = item('raqueta', a.raqueta), can = item('cancha', a.cancha), bola = item('bola', a.bola);
  const legW = a.cuerpo === 'robusto' ? 13 : a.cuerpo === 'delgado' ? 9 : 11;
  const cab = a.cabeza, pelo = a.pelo;
  return <svg viewBox="0 0 200 260" width={size} height={size * 1.3} role="img" aria-label={title || 'Avatar del jugador'}>
    {fondo && <>
      <rect width="200" height="260" rx="22" fill="#0b1f40" />
      <rect y="178" width="200" height="82" fill={can.c} /><rect y="178" width="200" height="4" fill="#fff" opacity=".8" />
      <path d="M30 260 L70 182 M170 260 L130 182" stroke="#fff" strokeWidth="2" opacity=".55" />
      <circle cx="166" cy="40" r="7" fill={bola.c} /><path d="M160 38 q6 4 12 0" stroke="#fff" strokeWidth="1.2" fill="none" />
    </>}
    <g className={habla ? 'av-bob' : undefined}>
    {a.extra === 'aura' && <ellipse cx="100" cy="140" rx="70" ry="100" fill="#f39c34" opacity=".28" />}
    {/* cabello trasero */}
    {pelo === 'largo' && <path d="M72 70 Q70 122 84 124 L116 124 Q130 122 128 70 Z" fill={hair} />}
    {pelo === 'coleta' && <path d="M122 66 Q146 80 136 116 Q128 92 118 82 Z" fill={hair} />}
    {/* piernas y tenis */}
    <rect x={100 - legW - 4} y="182" width={legW} height="48" rx="5" fill={skin} /><rect x={104} y="182" width={legW} height="48" rx="5" fill={skin} />
    <rect x={100 - legW - 8} y="226" width={legW + 10} height="11" rx="5" fill={ten.c} stroke="#0b1f40" strokeWidth="1" />
    <rect x={102} y="226" width={legW + 10} height="11" rx="5" fill={ten.c} stroke="#0b1f40" strokeWidth="1" />
    <rect x={100 - legW - 4} y="214" width={legW} height="12" fill="#fff" /><rect x={104} y="214" width={legW} height="12" fill="#fff" />
    <rect x={100 - legW - 4} y="217" width={legW} height="2" fill="#5b2a86" /><rect x={104} y="217" width={legW} height="2" fill="#5b2a86" />
    {/* parte de abajo */}
    {bot.t === 'short' && <path d={`M${x0 + 2} 168 H${x1 - 2} L${x1} 196 H104 L100 186 L96 196 H${x0} Z`} fill={bot.c} stroke="#0b1f40" strokeWidth=".6" />}
    {bot.t === 'falda' && <path d={`M${x0 + 2} 168 H${x1 - 2} L${x1 + 10} 200 H${x0 - 10} Z`} fill={bot.c} stroke="#0b1f40" strokeWidth=".6" />}
    {/* brazos */}
    <path d={`M${x0 + 4} 120 L${x0 - 12} 166`} stroke={skin} strokeWidth="10" strokeLinecap="round" />
    <path d={`M${x1 - 4} 120 L${x1 + 16} 152`} stroke={skin} strokeWidth="10" strokeLinecap="round" />
    {/* torso */}
    {bot.t === 'vestido' ? <path d={`M${x0} 112 Q100 104 ${x1} 112 L${x1 + 2} 168 L${x1 + 14} 204 H${x0 - 14} L${x0 - 2} 168 Z`} fill={bot.c} stroke="#0b1f40" strokeWidth=".6" />
      : <path d={`M${x0} 112 Q100 104 ${x1} 112 L${x1} 172 H${x0} Z`} fill={top.c} stroke="#0b1f40" strokeWidth=".6" />}
    {bot.t !== 'vestido' && !top.tank && <>
      <path d={`M${x0 + 1} 111 L${x0 - 9} 136 L${x0 + 3} 141 L${x0 + 9} 124 Z`} fill={top.c} stroke="#0b1f40" strokeWidth=".6" strokeLinejoin="round" />
      <path d={`M${x1 - 1} 111 L${x1 + 13} 133 L${x1 + 2} 140 L${x1 - 9} 124 Z`} fill={top.c} stroke="#0b1f40" strokeWidth=".6" strokeLinejoin="round" />
    </>}
    {bot.t !== 'vestido' && top.tank && <><path d={`M${x0} 112 L${x0 + 8} 112 L${x0 + 8} 130 Z`} fill={skin} /><path d={`M${x1} 112 L${x1 - 8} 112 L${x1 - 8} 130 Z`} fill={skin} /></>}
    {bot.t !== 'vestido' && top.polo && <><path d="M88 108 L100 122 L112 108" fill="none" stroke="#e9b949" strokeWidth="4" /><circle cx={x1 - 12} cy="128" r="5" fill="#e9b949" /></>}
    {a.extra === 'medalla' && <><path d="M94 112 L100 134 L106 112" stroke="#d6453a" strokeWidth="3" fill="none" /><circle cx="100" cy="138" r="7" fill="#e9b949" stroke="#7a5a10" /></>}
    {/* muñequeras */}
    {a.munecas !== 'nada' && <><rect x={x0 - 17} y="156" width="11" height="7" rx="2" fill={a.munecas === 'doradas' ? '#e9b949' : '#fff'} transform={`rotate(-20 ${x0 - 12} 160)`} /><rect x={x1 + 9} y="145" width="11" height="7" rx="2" fill={a.munecas === 'doradas' ? '#e9b949' : '#fff'} transform={`rotate(30 ${x1 + 14} 148)`} /></>}
    {/* raqueta */}
    <g className={habla ? 'av-wave' : undefined} style={{ transformOrigin: `${x1 + 17}px 154px`, transformBox: 'view-box' }}>
    <line x1={x1 + 17} y1="154" x2={x1 + 24} y2="128" stroke="#3a3a3a" strokeWidth="5" strokeLinecap="round" />
    <ellipse cx={x1 + 30} cy="104" rx="15" ry="22" transform={`rotate(14 ${x1 + 30} 104)`} fill="rgba(255,255,255,.25)" stroke={raq.c} strokeWidth="4.5" />
    <path d={`M${x1 + 22} 96 L${x1 + 38} 100 M${x1 + 21} 106 L${x1 + 37} 110 M${x1 + 27} 84 L${x1 + 24} 124 M${x1 + 34} 86 L${x1 + 31} 124`} stroke="#fff" strokeWidth=".8" opacity=".7" />
    {raq.c3 && <ellipse cx={x1 + 30} cy="104" rx="15" ry="22" transform={`rotate(14 ${x1 + 30} 104)`} fill="none" stroke={raq.c3} strokeWidth="2" strokeDasharray="10 8" />}
    {raq.id === 'sebt' && <ellipse cx={x1 + 30} cy="104" rx="11" ry="18" transform={`rotate(14 ${x1 + 30} 104)`} fill="none" stroke="#e9b949" strokeWidth="1.5" />}
    </g>
    {/* cuello y cabeza */}
    <rect x="93" y="96" width="14" height="14" fill={skin} />
    <circle cx="100" cy="76" r="26" fill={skin} />
    <circle cx="74" cy="78" r="5" fill={skin} /><circle cx="126" cy="78" r="5" fill={skin} />
    {/* cabello */}
    {pelo === 'rapado' && <path d="M75 70 Q78 48 100 47 Q122 48 125 70 Q113 60 100 60 Q87 60 75 70 Z" fill={hair} opacity=".75" />}
    {pelo !== 'rapado' && pelo !== 'rizado' && <path d="M73 76 Q72 46 100 44 Q128 46 127 76 Q118 58 100 58 Q84 58 73 76 Z" fill={hair} />}
    {pelo === 'medio' && <><path d="M73 74 Q70 92 78 98 L80 74 Z" fill={hair} /><path d="M127 74 Q130 92 122 98 L120 74 Z" fill={hair} /></>}
    {pelo === 'largo' && <><path d="M73 74 Q70 104 76 112 L80 74 Z" fill={hair} /><path d="M127 74 Q130 104 124 112 L120 74 Z" fill={hair} /></>}
    {pelo === 'chongo' && <circle cx="100" cy="42" r="12" fill={hair} />}
    {pelo === 'rizado' && [[78, 60], [88, 50], [100, 46], [112, 50], [122, 60], [126, 72], [74, 72], [94, 56], [106, 56]].map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r="10" fill={hair} />)}
    {/* cara */}
    <circle cx="91" cy="78" r="3" fill="#1d1a18" /><circle cx="109" cy="78" r="3" fill="#1d1a18" />
    {a.g === 'nina' && <><path d="M86 74 l-3 -2 M114 74 l3 -2" stroke="#1d1a18" strokeWidth="1.4" /></>}
    {habla ? <><path className="av-m1" d="M92 88 Q100 95 108 88" stroke="#7a3b2a" strokeWidth="2.4" fill="none" strokeLinecap="round" /><ellipse className="av-m2" cx="100" cy="90" rx="6" ry="4.5" fill="#7a3b2a" /></>
      : <path d="M92 88 Q100 95 108 88" stroke="#7a3b2a" strokeWidth="2.4" fill="none" strokeLinecap="round" />}
    <circle cx="86" cy="86" r="4" fill="#f08a7a" opacity=".35" /><circle cx="114" cy="86" r="4" fill="#f08a7a" opacity=".35" />
    {/* cabeza: accesorios */}
    {cab === 'banda' && <rect x="74" y="60" width="52" height="7" rx="3" fill="#d6453a" />}
    {(cab === 'gorra' || cab === 'gorrad') && <><path d="M74 66 Q74 44 100 43 Q126 44 126 66 Z" fill={cab === 'gorrad' ? '#e9b949' : '#102a52'} /><path d="M100 62 Q130 60 142 68 Q122 70 100 68 Z" fill={cab === 'gorrad' ? '#c99a2e' : '#1c4580'} />{cab === 'gorra' && <circle cx="100" cy="54" r="4" fill="#e9b949" />}</>}
    {cab === 'gorrab' && <><path d="M74 66 Q74 44 100 43 Q126 44 126 66 Z" fill="#f4f6fb" stroke="#c9d1dc" strokeWidth=".8" /><path d="M100 62 Q130 60 142 68 Q122 70 100 68 Z" fill="#e6eaf2" stroke="#c9d1dc" strokeWidth=".6" /></>}
    {a.extra === 'lentes' && <><rect x="82" y="72" width="16" height="10" rx="4" fill="#2f7fd8" stroke="#16365f" strokeWidth="1.2" /><rect x="102" y="72" width="16" height="10" rx="4" fill="#2f7fd8" stroke="#16365f" strokeWidth="1.2" /><path d="M98 76 h4 M82 75 l-8 -2 M118 75 l8 -2" stroke="#16365f" strokeWidth="1.4" /><path d="M85 74 l4 3 M105 74 l4 3" stroke="#bfe0ff" strokeWidth="1.2" /></>}
    {a.extra === 'lentesg' && <g transform="translate(0 -24)"><rect x="82" y="72" width="16" height="9" rx="4" fill="#2f7fd8" stroke="#16365f" strokeWidth="1.2" /><rect x="102" y="72" width="16" height="9" rx="4" fill="#2f7fd8" stroke="#16365f" strokeWidth="1.2" /><path d="M98 76 h4" stroke="#16365f" strokeWidth="1.4" /><path d="M85 74 l4 3 M105 74 l4 3" stroke="#bfe0ff" strokeWidth="1.2" /></g>}
    {cab === 'visera' && <><rect x="74" y="60" width="52" height="6" rx="3" fill="#f4f6fb" /><path d="M100 62 Q130 60 142 68 Q122 70 100 67 Z" fill="#f4f6fb" stroke="#c9d1dc" strokeWidth=".6" /></>}
    {cab === 'corona' && <path d="M80 54 L84 36 L92 48 L100 32 L108 48 L116 36 L120 54 Z" fill="#e9b949" stroke="#7a5a10" strokeWidth="1" />}
    </g>
  </svg>;
}

export function Vestidor({ a: inicial, prog, onSave, onClose }) {
  const [a, setA] = useState(() => parseAvatar(inicial) || { ...BASE }), [tab, setTab] = useState('basico'), [cat, setCat] = useState('top');
  const set = (k, v) => setA({ ...a, [k]: v });
  const nivel = nivelDe(prog.pts), sig = NIVELES.find(n => n[0] > prog.pts);
  const sw = (lista, k) => <div className="vs-sw">{lista.map((c, i) => <button key={c} type="button" aria-label={`Opción ${i + 1}`} className={a[k] === i ? 'on' : ''} style={{ background: c }} onClick={() => set(k, i)} />)}</div>;
  const opt = (lista, k) => <div className="vs-opts">{lista.map(([id, n]) => <button key={id} type="button" className={a[k] === id ? 'on' : ''} onClick={() => set(k, id)}>{n}</button>)}</div>;
  return <div className="vs">
    <div className="vs-prev"><AvatarSVG a={a} size={170} />
      <p className="small"><strong>Nivel {nivel[1]}</strong> · {prog.pts} puntos ganados{sig ? ` · ${sig[0] - prog.pts} para ${sig[1]}` : ''}</p>
      <p className="small">Mejor racha: {prog.racha} días · Clases: {prog.clases} · Duelos ganados: {prog.duelos}</p>
    </div>
    <div className="vs-ed">
      <div className="rs-seg vs-tabs"><button className={tab === 'basico' ? 'on' : ''} onClick={() => setTab('basico')}>Yo</button><button className={tab === 'ropa' ? 'on' : ''} onClick={() => setTab('ropa')}>Ropa y equipo</button></div>
      {tab === 'basico' ? <>
        <h4>Soy</h4><div className="vs-opts">{[['nino', 'Niño'], ['nina', 'Niña']].map(([g, n]) => <button key={g} type="button" className={a.g === g ? 'on' : ''} onClick={() => setA(g === 'nina' && a.g !== 'nina' ? { ...a, ...BASE_NINA, piel: a.piel, peloC: a.peloC, cuerpo: a.cuerpo } : g === 'nino' && a.g !== 'nino' ? { ...a, g: 'nino', pelo: 'corto', bottom: item('bottom', a.bottom).t === 'short' ? a.bottom : 'short' } : { ...a, g })}>{n}</button>)}</div>
        <h4>Color de piel</h4>{sw(PIEL, 'piel')}
        <h4>Tipo de cabello</h4>{opt(PELO, 'pelo')}
        <h4>Color de cabello</h4>{sw(PELO_COLOR, 'peloC')}
        <h4>Complexión</h4>{opt(CUERPO.map(c => [c[0], c[1]]), 'cuerpo')}
      </> : <>
        <div className="vs-cats">{CATS.map(([k, n]) => <button key={k} type="button" className={cat === k ? 'on' : ''} onClick={() => setCat(k)}>{n}</button>)}</div>
        <div className="vs-items">{ITEMS[cat].map(x => { const ok = libre(x.req, prog); return <button key={x.id} type="button" disabled={!ok} className={(a[cat] === x.id ? 'on ' : '') + (ok ? '' : 'lock')} onClick={() => ok && set(cat, x.id)} title={ok ? x.n : 'Se desbloquea con ' + falta(x.req, prog)}>
          {x.c && <i style={{ background: x.c }} />}<span>{x.n}</span>{!ok && <small>🔒 {falta(x.req, prog)}</small>}</button>; })}</div>
        <p className="small">La ropa y el equipo se ganan con puntos, racha, clases y duelos: no se compran. La cancha, la bola y la raqueta que elijas también se usan en los retos.</p>
      </>}
      <div className="actions"><button className="primary" onClick={() => onSave(a)}>Guardar mi avatar</button>{onClose && <button className="outline" onClick={onClose}>Cerrar</button>}</div>
    </div>
  </div>;
}

// Convierte un <svg> ya dibujado en la página en imagen (para las imágenes que se comparten).
export function svgImagen(el) {
  return new Promise(res => {
    if (!el) return res(null);
    const svg = el.outerHTML.includes('xmlns=') ? el.outerHTML : el.outerHTML.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

// Coach Sebas: avatar del entrenador (inspirado en sus fotos: gorra blanca, lentes azules sobre la gorra, playera blanca, short morado, raqueta negra y amarilla).
export const SEBAS = { g: 'nino', piel: 2, pelo: 'corto', peloC: 0, cuerpo: 'medio', top: 'blanca', bottom: 'shortm', cabeza: 'gorrab', munecas: 'nada', tenis: 'blancos', raqueta: 'coach', bola: 'amarilla', cancha: 'arcilla', extra: 'lentesg' };

// Sebas explica: globo de diálogo breve con el avatar del coach. Se puede cerrar y volver a abrir.
// Sebas explica: globo de diálogo con el avatar del coach que "habla" (se mueve y puede leer en voz alta).
const textoDe = n => typeof n === 'string' || typeof n === 'number' ? String(n) : Array.isArray(n) ? n.map(textoDe).join('') : n?.props ? textoDe(n.props.children) : '';
export function SebasDice({ id, children, titulo }) {
  const k = 'sebt-tip-' + id;
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(k) !== 'off'; } catch (e) { return true; } });
  const [habla, setHabla] = useState(false), [voz, setVoz] = useState(false), audioRef = useRef(null);
  useEffect(() => { if (!open) return; setHabla(true); const t = setTimeout(() => setHabla(false), Math.min(7000, 1500 + textoDe(children).length * 25)); return () => clearTimeout(t); }, [open, id]);
  useEffect(() => () => { try { audioRef.current?.pause(); window.speechSynthesis?.cancel(); } catch (e) {} }, []);
  const cerrar = () => { parar(); setOpen(false); try { localStorage.setItem(k, 'off'); } catch (e) {} };
  const abrir = () => { setOpen(true); try { localStorage.removeItem(k); } catch (e) {} };
  function parar() { try { audioRef.current?.pause(); window.speechSynthesis?.cancel(); } catch (e) {} audioRef.current = null; setVoz(false); setHabla(false); }
  function escuchar() {
    if (voz) { parar(); return; }
    // 1) Si existe una grabación real de Sebastián para esta explicación (public/audio/sebas-<id>.mp3), se usa esa.
    const au = new Audio(`/audio/sebas-${id}.mp3`);
    au.onended = () => { setVoz(false); setHabla(false); };
    let fb = false; const usarVoz = () => { if (fb) return; fb = true; hablarConVoz(); };
    au.onerror = usarVoz;
    audioRef.current = au;
    setVoz(true); setHabla(true);
    au.play().catch(usarVoz);
  }
  async function hablarConVoz() {
    audioRef.current = null;
    const ss = window.speechSynthesis; if (!ss) { setVoz(false); setHabla(false); return; }
    ss.cancel();
    let vs = ss.getVoices();
    if (!vs.length) { await new Promise(r => { ss.onvoiceschanged = r; setTimeout(r, 800); }); vs = ss.getVoices(); }
    const es = vs.filter(x => /^es/i.test(x.lang));
    const hombre = /juan|jorge|diego|carlos|pablo|ra[uú]l|enrique|andr[eé]s|[aá]lvaro|gonzalo|miguel|antonio|sergio|male|hombre/i;
    const v = es.find(x => /mx/i.test(x.lang) && hombre.test(x.name)) || es.find(x => hombre.test(x.name)) || es.find(x => /mx/i.test(x.lang)) || es[0];
    const u = new SpeechSynthesisUtterance(textoDe(children)); u.lang = v?.lang || 'es-MX'; u.rate = 1;
    if (v) u.voice = v;
    u.pitch = v && hombre.test(v.name) ? 1 : 0.7; // si el celular no tiene voz de hombre, se hace más grave
    u.onend = u.onerror = () => { setVoz(false); setHabla(false); };
    setVoz(true); setHabla(true); ss.speak(u);
  }
  if (!open) return <button className="sd-mini" onClick={abrir} aria-label="Ver la explicación de Sebas"><span className="sd-face"><AvatarSVG a={SEBAS} size={34} fondo={false} title="Coach Sebas" /></span> ¿Cómo funciona?</button>;
  return <div className="sd" role="note">
    <div className="sd-av"><AvatarSVG a={SEBAS} size={92} title="Coach Sebas" habla={habla} /></div>
    <div className={'sd-bub' + (habla ? ' sd-on' : '')}><span className="sd-t">{titulo || 'Coach Sebas'}</span><div>{children}</div>
      <div className="sd-acts">{typeof window !== 'undefined' && 'speechSynthesis' in window && <button className="textbtn" onClick={escuchar}>{voz ? '⏹ Detener' : '🔊 Escuchar a Sebas'}</button>}<button className="textbtn" onClick={cerrar}>Entendido</button></div></div>
  </div>;
}
