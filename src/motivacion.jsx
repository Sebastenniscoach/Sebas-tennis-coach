import React, { useEffect, useRef, useState } from 'react';
import { TECH, PHYS } from './academia.jsx';
import { BASE as TIPS_BASE } from './tips.jsx';
import { JUEGOS } from './retos.jsx';
import { AvatarSVG, Vestidor, parseAvatar, guardarEstilo, svgImagen, nivelDe, SebasDice, BASE as AV_BASE } from './avatar.jsx';

// Mejoras v5: tarjeta de jugador, puntos SEBT, misiones, racha diaria, recompensas, liga por grupos y resumen del mes.
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const hoyMx = () => { const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Mexico_City' })); return d; };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const lunes = (d = hoyMx()) => { const x = new Date(d); const k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); return x; };
const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
const corto = n => { const p = String(n || '').trim().split(/\s+/); return p[0] ? p[0] + (p[1] ? ' ' + p[1][0] + '.' : '') : 'Jugador'; };
const falta = e => e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === 'PGRST202' || /does not exist|schema cache/i.test(e.message || ''));
export const TIERS = [[80, 'Oro', '#e9b949', '#7a5a10'], [60, 'Plata', '#c9d1dc', '#3c4656'], [0, 'Bronce', '#d49a6a', '#5a3216']];
const tier = o => o == null ? ['Novato', '#9fb3d1', '#102a52'] : TIERS.find(t => o >= t[0]).slice(1);

// ---------- Imagen para compartir (tarjeta y resumen) ----------
function lienzo(draw) { const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d'); draw(x); return c; }
async function compartirImagen(draw, nombre, texto, notify) {
  try { await Promise.all(['800 60px "Playfair Display"', '800 40px "DM Sans"', '700 40px "DM Sans"'].map(f => document.fonts?.load(f))); } catch (e) {}
  const canvas = lienzo(draw);
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  if (!blob) return;
  const file = new File([blob], nombre, { type: 'image/png' });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: texto }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  notify?.('Imagen descargada. Súbela a tu historia de Instagram.');
}
function fondoMarca(x, titulo) {
  x.fillStyle = '#102a52'; x.fillRect(0, 0, 1080, 1350);
  const g = x.createRadialGradient(540, 200, 50, 540, 200, 900); g.addColorStop(0, '#1c4580'); g.addColorStop(1, '#0b1f40'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
  x.textAlign = 'center'; x.fillStyle = '#e9b949'; x.font = '800 40px "DM Sans", sans-serif'; x.fillText('SEBT · TENNIS COACH', 540, 90);
  x.fillStyle = '#fff'; x.font = '800 64px "Playfair Display", serif'; x.fillText(titulo, 540, 180);
  x.fillStyle = '#e9b949'; x.font = '700 30px "DM Sans", sans-serif'; x.fillText('#SEBTTennisCoach', 540, 1300);
}

// ---------- Tarjeta de jugador ----------
function stats(tec, fis, attPct) {
  const v = k => tec?.scores?.[k] ? Math.min(99, Math.round(tec.scores[k] * 20)) : null;
  const f = fis ? avg(PHYS.map(k => fis.scores?.[k]).filter(Boolean)) : null;
  const S = [['SAQ', v('Saque')], ['DER', v('Derecha')], ['REV', v('Revés')], ['VOL', v('Volea')], ['FÍS', f ? Math.min(99, Math.round(f * 20)) : null], ['ASI', attPct]];
  const vals = S.map(s => s[1]).filter(x => x != null);
  return { S, overall: vals.length >= 2 ? Math.round(avg(vals)) : null };
}
function Tarjeta({ nombre, cat, av, st, nivel, onVestidor, notify }) {
  const [t, bg, ink] = tier(st.overall), ref = useRef(null);
  const share = async () => { const img = await svgImagen(ref.current?.querySelector('svg')); compartirImagen(x => {
    fondoMarca(x, 'Mi tarjeta de jugador');
    x.fillStyle = bg; x.beginPath(); x.roundRect(240, 240, 600, 900, 48); x.fill();
    x.fillStyle = ink; x.textAlign = 'left'; x.font = '800 120px "Playfair Display", serif'; x.fillText(st.overall ?? '—', 300, 390);
    x.font = '800 34px "DM Sans", sans-serif'; x.fillText(t.toUpperCase(), 300, 440); x.fillText(cat || 'SEBT', 300, 485); x.fillText('Nivel ' + nivel, 300, 530);
    if (img) x.drawImage(img, 560, 270, 230, 299);
    x.textAlign = 'center'; x.font = '800 56px "Playfair Display", serif'; x.fillText(nombre, 540, 640);
    st.S.forEach(([k, n], i) => { const cx = i % 2 ? 690 : 390, cy = 760 + Math.floor(i / 2) * 120; x.font = '800 64px "DM Sans", sans-serif'; x.fillText(n ?? '–', cx - 60, cy); x.font = '700 40px "DM Sans", sans-serif'; x.fillText(k, cx + 60, cy); });
  }, 'tarjeta-sebt.png', `Mi tarjeta de jugador SEBT: ${st.overall ?? '—'} ${t} #SEBTTennisCoach`, notify); };
  return <div className="tj-wrap">
    <div className="tj" style={{ background: bg, color: ink }}>
      <div className="tj-top"><div><b>{st.overall ?? '—'}</b><small>{t}</small><small>{cat || 'SEBT'}</small><small>Nivel {nivel}</small></div><button className="tj-av" ref={ref} onClick={onVestidor} aria-label="Abrir mi vestidor"><AvatarSVG a={av} size={92} fondo={false} /></button></div>
      <div className="tj-name">{nombre}</div>
      <div className="tj-stats">{st.S.map(([k, n]) => <div key={k}><b>{n ?? '–'}</b><span>{k}</span></div>)}</div>
    </div>
    <p className="small">Tus números salen de las evaluaciones de Sebastián y de tu asistencia. Bronce, plata u oro según tu promedio. Toca tu avatar para vestirlo.</p>
    <div className="actions"><button className="primary" onClick={share}>Compartir mi tarjeta</button><button className="outline" onClick={onVestidor}>👕 Mi vestidor</button></div>
  </div>;
}

// ---------- Mi zona SEBT (alumno) ----------
export function MiZona({ db, session, profile, notify }) {
  const [d, setD] = useState(null), [av, setAv] = useState(() => parseAvatar(profile?.avatar) || AV_BASE), [vest, setVest] = useState(false), [tips, setTips] = useState(TIPS_BASE), zonaRef = useRef(null);
  async function load() {
    const hoy = hoyMx(), ini = iso(new Date(hoy.getFullYear(), hoy.getMonth(), 1)), lun = iso(lunes(hoy));
    const pl = await db.from('academy_players').select('id,full_name,category,group_id').eq('profile_id', session.id);
    const ids = (pl.data || []).map(x => x.id);
    const [pts, ms, done, rw, cl, ev, at, gs, tp] = await Promise.all([
      db.rpc('my_points'), db.from('missions').select('*').eq('active', true).lte('week_start', iso(hoy)).gte('week_start', iso(new Date(hoy.getTime() - 6 * 864e5))).order('created_at'),
      db.from('mission_done').select('mission_id,done_at').eq('user_id', session.id), db.from('rewards').select('*').eq('active', true).order('cost'),
      db.from('reward_claims').select('*,rewards(name)').eq('user_id', session.id).order('created_at', { ascending: false }).limit(10),
      ids.length ? db.from('academy_evaluations').select('*').in('player_id', ids).order('eval_date', { ascending: false }) : { data: [] },
      ids.length ? db.from('academy_attendance').select('*').in('player_id', ids) : { data: [] },
      db.from('game_scores').select('game,score,created_at').eq('user_id', session.id).gte('created_at', new Date(hoy.getFullYear(), hoy.getMonth(), 1).toISOString()),
      db.from('academy_tips').select('*').eq('published', true),
    ]);
    if (falta(pts.error)) { setD({ off: true }); return; }
    if (tp.data?.length) setTips(tp.data);
    const p = pts.data?.[0] || { earned: 0, spent: 0, balance: 0, month: 0, streak: 0 };
    const att = at.data || [], attPct = att.length ? Math.min(99, Math.round(att.filter(a => a.present).length / att.length * 100)) : null;
    const evs = ev.data || [];
    const hechosHoy = await db.from('daily_streak').select('day').eq('user_id', session.id).eq('day', iso(hoy));
    const pr = await db.rpc('my_progress'), g = pr.data?.[0];
    const prog = { pts: p.earned || 0, racha: g ? g.best_streak : (p.streak || 0), clases: g ? g.clases : att.filter(a => a.present).length, duelos: g ? g.duelos : 0 };
    setD({ p, misiones: ms.data || [], done: new Set((done.data || []).map(x => x.mission_id)), doneAll: done.data || [], rewards: rw.data || [], claims: cl.data || [],
      st: stats(evs.find(e => e.kind === 'tecnica'), evs.find(e => e.kind === 'fisica'), attPct), player: pl.data?.[0], prog,
      mesClases: att.filter(a => a.present && a.session_date >= ini).length, mejores: gs.data || [], hoyHecho: (hechosHoy.data || []).length > 0, lun });
  }
  useEffect(() => { if (session) load(); }, [session?.id]);
  useEffect(() => { const x = parseAvatar(profile?.avatar); if (x) { setAv(x); guardarEstilo(x); } }, [profile?.avatar]);
  if (!session || !d) return null;
  if (d.off) return null;
  const nombre = corto(d.player?.full_name || profile?.full_name || session.email?.split('@')[0]);
  const cat = d.player?.category || profile?.category;
  const doy = Math.floor((hoyMx() - new Date(hoyMx().getFullYear(), 0, 0)) / 864e5), tip = tips[doy % tips.length];
  async function guardarAvatar(a) { setAv(a); guardarEstilo(a); setVest(false); const r = await db.from('profiles').update({ avatar: JSON.stringify(a) }).eq('id', session.id); notify(r.error ? 'Tu avatar se guardó en este celular, pero no en tu cuenta. Intenta más tarde.' : '¡Avatar guardado! Tu cancha, bola y raqueta ya se usan en los retos.'); }
  async function hoyHecho() { const r = await db.rpc('mark_today'); if (r.error) { notify(r.error.message); return; } notify('¡Racha actualizada! +5 puntos'); load(); }
  async function cumplir(m) { const r = await db.from('mission_done').insert({ mission_id: m.id }); if (r.error) { notify('No se pudo marcar: ' + r.error.message); return; } notify(`¡Misión cumplida! +${m.points} puntos`); load(); }
  async function canjear(w) {
    if (!window.confirm(`¿Canjear ${w.cost} puntos por "${w.name}"? Sebastián te lo entregará en tu próxima clase.`)) return;
    const r = await db.rpc('claim_reward', { p_reward: w.id }); notify(r.error ? r.error.message : '¡Canje solicitado! Sebastián te lo entregará en clase.'); load();
  }
  const mejores = Object.entries(d.mejores.reduce((o, g) => ({ ...o, [g.game]: Math.max(o[g.game] || 0, g.score) }), {}));
  const misionesMes = d.doneAll.filter(x => new Date(x.done_at).getMonth() === hoyMx().getMonth()).length;
  const resumen = async () => { const img = await svgImagen(zonaRef.current?.querySelector('.mz-hola svg')); compartirImagen(x => {
    fondoMarca(x, `Mi ${MESES[hoyMx().getMonth()]} en la cancha`);
    if (img) x.drawImage(img, 445, 210, 190, 247); x.fillStyle = '#fff'; x.font = '800 60px "Playfair Display", serif'; x.fillText(nombre, 540, 500);
    const filas = [['Clases', d.mesClases], ['Puntos SEBT', d.p.month], ['Racha', d.p.streak + ' días'], ['Misiones', misionesMes], ...mejores.slice(0, 2).map(([g, s]) => [JUEGOS[g]?.n || 'Récord en retos', s])];
    filas.forEach(([k, v], i) => { const y = 620 + i * 105; x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(160, y - 70, 760, 90); x.textAlign = 'left'; x.fillStyle = '#cfd8ea'; x.font = '700 40px "DM Sans", sans-serif'; x.fillText(k, 200, y - 10); x.textAlign = 'right'; x.fillStyle = '#e9b949'; x.font = '800 52px "DM Sans", sans-serif'; x.fillText(String(v), 880, y - 8); });
    x.textAlign = 'center';
  }, 'resumen-sebt.png', `Mi mes en SEBT Tennis Coach #SEBTTennisCoach`, notify); };

  return <section className="panel mz" style={{ marginTop: 24 }} ref={zonaRef}>
    <span className="eyebrow">MI ZONA SEBT</span><div className="mz-hola"><AvatarSVG a={av} size={64} fondo={false} /><h2>Hola, {nombre}</h2><span className="mz-niv">Nivel {nivelDe(d.prog.pts)[1]}</span></div>
    <SebasDice id="mizona" titulo="Coach Sebas te explica">Aquí juntas <strong>puntos SEBT</strong>: por venir a clase, hacer el ejercicio del día, cumplir misiones, jugar retos y ganar duelos. Con más puntos y constancia <strong>subes de nivel</strong> y desbloqueas ropa y equipo para tu avatar en <strong>Mi vestidor</strong>. Los puntos también se canjean por premios reales.</SebasDice>
    {vest && <Vestidor a={av} prog={d.prog} onSave={guardarAvatar} onClose={() => setVest(false)} />}
    <div className="mz-pts"><div><b>{d.p.balance}</b><span>puntos SEBT</span></div><div><b>{d.p.month}</b><span>este mes</span></div><div><b>🔥 {d.p.streak}</b><span>días de racha</span></div></div>
    <div className="cols">
      <div><h3>Mi tarjeta</h3><Tarjeta nombre={nombre} cat={cat} av={av} st={d.st} nivel={nivelDe(d.prog.pts)[1]} onVestidor={() => { setVest(true); setTimeout(() => zonaRef.current?.querySelector('.vs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); }} notify={notify} /></div>
      <div>
        <h3>Ejercicio del día</h3>
        <div className="mz-day"><strong>{tip?.title}</strong><p>{tip?.body}</p>{d.hoyHecho ? <p className="mz-ok">✓ Hecho hoy. ¡Vuelve mañana para seguir tu racha!</p> : <button className="primary" onClick={hoyHecho}>¡Lo hice! (+5)</button>}</div>
        <h3>Misiones de la semana</h3>
        {d.misiones.length ? d.misiones.map(m => <div className="mz-mis" key={m.id}><div><strong>{m.title}</strong>{m.description && <p>{m.description}</p>}</div>{d.done.has(m.id) ? <span className="mz-ok">✓ +{m.points}</span> : <button className="outline" onClick={() => cumplir(m)}>Cumplida (+{m.points})</button>}</div>) : <p className="small">Sebastián publicará pronto las misiones de esta semana.</p>}
        <h3>Recompensas</h3>
        {d.rewards.map(w => <div className="mz-mis" key={w.id}><div><strong>{w.name}</strong><p>{w.cost} puntos</p></div>{d.p.balance >= w.cost ? <button className="primary" onClick={() => canjear(w)}>Canjear</button> : <span className="small">Te faltan {w.cost - d.p.balance}</span>}</div>)}
        {d.claims.length > 0 && <p className="small">Mis canjes: {d.claims.map(c => `${c.rewards?.name || 'Recompensa'} (${c.status})`).join(' · ')}</p>}
      </div>
    </div>
    <div className="mz-foot"><button className="primary" onClick={resumen}>Compartir mi resumen del mes</button><p className="small">Puntos: asistencia 10 · día de racha 5 · misiones según su valor · torneo jugado 30 · partido ganado 10 · récord en retos 3 (hasta 3 al día) · duelo ganado 15.</p></div>
  </section>;
}

// ---------- Liga por grupos (pública) ----------
export function Liga({ db }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { db?.rpc('group_league').then(r => setRows(r.error ? [] : (r.data || []).filter(x => x.members > 0))); }, []);
  if (!rows?.length) return null;
  const max = Math.max(1, ...rows.map(r => r.points));
  return <section className="rs-panel liga"><h3>🏆 Liga de grupos · {MESES[hoyMx().getMonth()]}</h3>
    {rows.map((r, i) => <div className="lg-row" key={r.group_id}><span>{i + 1}. {r.name}</span><div className="lg-bar"><i style={{ width: Math.max(4, r.points / max * 100) + '%' }} /></div><b>{r.points}</b></div>)}
    <p className="rs-note">Suman los puntos SEBT del mes de cada alumno del grupo: asistencia, misiones, racha y retos.</p>
  </section>;
}

// ---------- Panel del coach ----------
export function MotivacionAdmin({ db, notify, profiles }) {
  const [ms, setMs] = useState([]), [done, setDone] = useState([]), [rw, setRw] = useState([]), [cl, setCl] = useState([]), [board, setBoard] = useState([]), [off, setOff] = useState(false);
  const [f, setF] = useState({ title: '', description: '', points: 20, week_start: iso(lunes()) }), [r, setR] = useState({ name: '', cost: 500 });
  async function load() {
    const [a, b, c, e, g] = await Promise.all([db.from('missions').select('*').order('week_start', { ascending: false }).limit(30), db.from('mission_done').select('mission_id,user_id'), db.from('rewards').select('*').order('cost'), db.from('reward_claims').select('*,rewards(name)').order('created_at', { ascending: false }).limit(50), db.rpc('points_board')]);
    if (falta(a.error)) { setOff(true); return; }
    setMs(a.data || []); setDone(b.data || []); setRw(c.data || []); setCl(e.data || []); setBoard(g.data || []);
  }
  useEffect(() => { load(); }, []);
  const nom = id => profiles.find(p => p.id === id)?.full_name || board.find(p => p.user_id === id)?.full_name || 'Alumno';
  if (off) return <section className="panel"><h2>Motivación</h2><p>Esta sección se activa al ejecutar en Supabase el archivo <strong>mejoras_v5_2026-12.sql</strong>.</p></section>;
  async function addM(e) { e.preventDefault(); const x = await db.from('missions').insert({ ...f, points: Number(f.points) }); notify(x.error ? x.error.message : 'Misión publicada.'); if (!x.error) { setF({ ...f, title: '', description: '' }); load(); } }
  async function addR(e) { e.preventDefault(); const x = await db.from('rewards').insert({ name: r.name, cost: Number(r.cost) }); notify(x.error ? x.error.message : 'Recompensa agregada.'); if (!x.error) { setR({ name: '', cost: 500 }); load(); } }
  const upd = async (t, id, v, ok) => { const x = await db.from(t).update(v).eq('id', id); notify(x.error ? x.error.message : ok); load(); };
  const pend = cl.filter(c => c.status === 'pendiente');
  return <>
    <div className="cols">
      <section className="panel"><h2>🎯 Misiones de la semana</h2>
        <form onSubmit={addM}>
          <label>Misión<input required value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder="Ej. 50 botes seguidos con la raqueta" /></label>
          <label>Detalle (opcional)<input value={f.description} onChange={e => setF({ ...f, description: e.target.value })} placeholder="Cómo se hace o qué cuenta" /></label>
          <div className="grid2"><label>Puntos<input type="number" min="1" max="500" value={f.points} onChange={e => setF({ ...f, points: e.target.value })} /></label><label>Semana que inicia (lunes)<input type="date" value={f.week_start} onChange={e => setF({ ...f, week_start: e.target.value })} /></label></div>
          <button className="primary">Publicar misión</button>
        </form>
        {ms.map(m => <div className="entry" key={m.id}><strong>{m.title} · {m.points} pts</strong><p>Semana del {m.week_start} · {done.filter(x => x.mission_id === m.id).length} la cumplieron{m.active ? '' : ' · oculta'}</p><button className="textbtn" onClick={() => upd('missions', m.id, { active: !m.active }, m.active ? 'Misión oculta.' : 'Misión visible.')}>{m.active ? 'Ocultar' : 'Mostrar'}</button></div>)}
      </section>
      <section className="panel"><h2>🎁 Canjes pendientes ({pend.length})</h2>
        {pend.length ? pend.map(c => <div className="entry" key={c.id}><strong>{nom(c.user_id)}</strong><p>{c.rewards?.name} · {c.cost} puntos</p><div className="actions"><button onClick={() => upd('reward_claims', c.id, { status: 'entregado' }, 'Marcado como entregado.')}>Entregado</button><button className="outline" onClick={() => upd('reward_claims', c.id, { status: 'cancelado' }, 'Canje cancelado: los puntos regresan al alumno.')}>Cancelar</button></div></div>) : <p>No hay canjes pendientes.</p>}
        <h2 style={{ marginTop: 22 }}>Recompensas</h2>
        <form onSubmit={addR} className="grid2"><label>Recompensa<input required value={r.name} onChange={e => setR({ ...r, name: e.target.value })} placeholder="Ej. Gorra SEBT" /></label><label>Costo en puntos<input type="number" min="1" value={r.cost} onChange={e => setR({ ...r, cost: e.target.value })} /></label><button className="primary">Agregar</button></form>
        {rw.map(w => <div className="entry" key={w.id}><strong>{w.name} · {w.cost} pts</strong>{!w.active && <p>Oculta</p>}<button className="textbtn" onClick={() => upd('rewards', w.id, { active: !w.active }, w.active ? 'Recompensa oculta.' : 'Recompensa visible.')}>{w.active ? 'Ocultar' : 'Mostrar'}</button></div>)}
      </section>
    </div>
    <section className="panel" style={{ marginTop: 18 }}><h2>⭐ Puntos SEBT · top del mes</h2>
      {board.filter(b => b.month > 0).length ? <table className="tbl"><thead><tr><th>Alumno</th><th>Este mes</th><th>Saldo</th></tr></thead><tbody>{board.filter(b => b.month > 0).slice(0, 20).map(b => <tr key={b.user_id}><td>{b.full_name || 'Alumno'}</td><td>{b.month}</td><td>{b.balance}</td></tr>)}</tbody></table> : <p>Todavía nadie tiene puntos este mes.</p>}
    </section>
  </>;
}
