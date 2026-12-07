// Módulo Academia: gestión deportiva para el coach y "Mi progreso" para el alumno.
// Requiere ejecutar supabase/academia_2026-12.sql. Si las tablas no existen, se muestra un aviso.
import React, { useEffect, useMemo, useState } from 'react';
import { PaquetesCoach, PaquetesAlumno, VideosCoach, VideosAlumno, Logros } from './extras.jsx';
import { Ejercicios } from './ejercicios.jsx';
import { CategoriasAdmin, useCategories } from './registro.jsx';
import { KINDS } from './noticias.jsx';

export const TECH = ['Saque', 'Derecha', 'Revés', 'Volea', 'Smash', 'Juego de pies', 'Táctica'];
export const PHYS = ['Velocidad', 'Resistencia', 'Agilidad', 'Coordinación', 'Fuerza', 'Flexibilidad'];
const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const LEVELS = ['Iniciación', 'Básico', 'Intermedio', 'Avanzado', 'Competencia'];
export const HANDS = ['Diestro', 'Zurdo', 'Ambidiestro'];
// Pruebas físicas con valor real. better: 'menor' = menos es mejor (tiempos); 'mayor' = más es mejor.
export const TESTS = [
  { test: 'Sprint 20 m', unit: 's', better: 'menor' },
  { test: 'Araña (spider drill)', unit: 's', better: 'menor' },
  { test: 'Abdominales 1 min', unit: 'rep', better: 'mayor' },
  { test: 'Flexiones 1 min', unit: 'rep', better: 'mayor' },
  { test: 'Salto horizontal', unit: 'cm', better: 'mayor' },
  { test: 'Velocidad de saque', unit: 'km/h', better: 'mayor' },
  { test: 'Course Navette (nivel)', unit: 'nivel', better: 'mayor' },
];
const lvl = (p, k) => (p.levels && p.levels[k] && p.levels[k].n) || 1;
// Propuestas de subida: las 2 últimas evaluaciones técnicas (posteriores al último cambio) con 4 o 5 en ese golpe.
export function proposals(players, techEvals) {
  const out = [];
  for (const p of players) {
    const ev = techEvals.filter(e => e.player_id === p.id).sort((a, b) => b.eval_date.localeCompare(a.eval_date));
    for (const k of TECH) {
      const since = p.levels?.[k]?.at || '0000';
      const recent = ev.filter(e => e.eval_date > since && e.scores?.[k]).slice(0, 2);
      if (recent.length === 2 && recent.every(e => Number(e.scores[k]) >= 4) && lvl(p, k) < LEVELS.length) out.push({ p, k, from: lvl(p, k) });
    }
  }
  return out;
}
const ROUNDS = ['Primera ronda', 'Segunda ronda', 'Octavos', 'Cuartos', 'Semifinal', 'Final', 'Campeón'];

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
const fmt = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('es-MX', { dateStyle: 'medium' }) : '—';
const age = b => { if (!b) return null; const d = new Date(b + 'T12:00:00'), n = new Date(); let a = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--; return a; };
const monday = (d = new Date()) => { const x = new Date(d); const k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); return x.toLocaleDateString('en-CA'); };
const addDays = (s, n) => { const x = new Date(s + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toLocaleDateString('en-CA'); };
const avg = o => { const v = Object.values(o || {}).map(Number).filter(Boolean); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };
const score100 = o => Math.round(avg(o) * 20);
const phoneDigits = p => { const d = (p || '').replace(/\D/g, ''); return d.length === 10 ? '52' + d : d; };
const daysToBirthday = b => { if (!b) return null; const d = new Date(b + 'T12:00:00'), n = new Date(); n.setHours(0, 0, 0, 0); let nx = new Date(n.getFullYear(), d.getMonth(), d.getDate()); if (nx < n) nx = new Date(n.getFullYear() + 1, d.getMonth(), d.getDate()); return Math.round((nx - n) / 864e5); };
const missing = e => e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(e.message || ''));

function Bar({ value }) {
  return <div className="bar" aria-label={`${value} de 5`}><span style={{ width: `${(value / 5) * 100}%` }} /></div>;
}

// Resumen para enviar por WhatsApp al jugador o a su tutor
function waReport(p, group, tech, phys, att) {
  const lines = [`🎾 *Reporte de ${p.full_name}*`, group ? `Grupo: ${group}` : null];
  if (tech) lines.push(`\n*Técnica* (${fmt(tech.eval_date)}) · ${score100(tech.scores)}/100`, ...Object.entries(tech.scores).map(([k, v]) => `• ${k}: ${v}/5`), tech.comments ? `Comentarios: ${tech.comments}` : null);
  if (phys) lines.push(`\n*Físico* (${fmt(phys.eval_date)}) · ${score100(phys.scores)}/100`, ...Object.entries(phys.scores).map(([k, v]) => `• ${k}: ${v}/5`), phys.comments ? `Comentarios: ${phys.comments}` : null);
  if (att.total) lines.push(`\nAsistencia: ${att.present}/${att.total} (${Math.round((att.present / att.total) * 100)}%)`);
  lines.push('\n— SEBT Tennis Coach');
  return `https://wa.me/${phoneDigits(p.phone)}?text=${encodeURIComponent(lines.filter(Boolean).join('\n'))}`;
}

export function Academia({ db, notify }) {
  const [sub, setSub] = useState('Jugadores');
  const [ready, setReady] = useState(null); // null = cargando, false = faltan tablas
  const [groups, setGroups] = useState([]), [players, setPlayers] = useState([]), [accounts, setAccounts] = useState([]);
  const [sel, setSel] = useState(null), [tech, setTech] = useState([]);

  async function loadBase() {
    const [g, p, a, t] = await Promise.all([
      db.from('academy_groups').select('*').order('id'),
      db.from('academy_players').select('*').eq('active', true).order('full_name'),
      db.from('profiles').select('id,full_name,tennis_level').order('full_name'),
      db.from('academy_evaluations').select('player_id,eval_date,scores').eq('kind', 'tecnica'),
    ]);
    if (missing(g.error) || missing(p.error)) { setReady(false); return; }
    if (g.error || p.error) notify('Error al cargar la academia: ' + (g.error || p.error).message);
    setGroups(g.data || []); setPlayers(p.data || []); setAccounts(a.data || []); setTech(t.data || []); setReady(true);
  }
  // Acepta (sube un nivel) o pospone una propuesta. En ambos casos se guarda la fecha para no repetir el aviso.
  async function decide(p, k, accept) {
    const levels = { ...(p.levels || {}), [k]: { n: lvl(p, k) + (accept ? 1 : 0), at: today() } };
    const r = await db.from('academy_players').update({ levels }).eq('id', p.id);
    notify(r.error ? 'No se pudo guardar: ' + r.error.message : accept ? `${p.full_name} sube a ${LEVELS[levels[k].n - 1]} en ${k}. ¡Felicidades!` : 'Propuesta pospuesta hasta las próximas evaluaciones.');
    loadBase();
  }
  useEffect(() => { loadBase(); }, []);

  if (ready === null) return <section className="panel"><p>Cargando academia…</p></section>;
  if (ready === false) return <section className="panel"><h2>Activa el módulo Academia</h2><p>Para usar fichas de jugadores, asistencia, evaluaciones, plan semanal y torneos, ejecuta una vez el archivo <strong>supabase/academia_2026-12.sql</strong> en Supabase → SQL Editor y recarga esta página.</p></section>;

  const groupName = id => groups.find(g => g.id === id)?.name;
  const birthdays = players.map(p => ({ p, d: daysToBirthday(p.birth_date) })).filter(x => x.d !== null && x.d <= 7).sort((a, b) => a.d - b.d);

  const ups = proposals(players, tech);
  return <>
    {ups.length > 0 && sub === 'Jugadores' && !sel && <section className="panel bday up"><strong>⬆️ Propuestas de subida de nivel</strong>{ups.map(({ p, k, from }) => <div key={p.id + k} className="uprow"><span><strong>{p.full_name}</strong> · {k}: {LEVELS[from - 1]} → <strong>{LEVELS[from]}</strong> <small>(4 o más en sus 2 últimas evaluaciones)</small></span><span className="actions"><button onClick={() => decide(p, k, true)}>Subir de nivel</button><button className="outline" onClick={() => decide(p, k, false)}>Ahora no</button></span></div>)}</section>}
    {birthdays.length > 0 && <section className="panel bday"><strong>🎂 Cumpleaños esta semana</strong>{birthdays.map(({ p, d }) => <p key={p.id}>{p.full_name} · {d === 0 ? '¡hoy!' : `en ${d} día${d > 1 ? 's' : ''}`} · cumple {age(p.birth_date) + (d === 0 ? 0 : 1)} años {p.phone && <a className="mini" href={`https://wa.me/${phoneDigits(p.phone)}?text=${encodeURIComponent(`🎾🎂 ¡Feliz cumpleaños, ${p.full_name.split(' ')[0]}! Te desea SEBT Tennis Coach.`)}`} target="_blank" rel="noopener noreferrer">Felicitar</a>}</p>)}</section>}
    <div className="subtabs">{['Jugadores', 'Asistencia', 'Ranking', 'Ejercicios', 'Plan de trabajo', 'Torneos', 'Grupos', 'Categorías'].map(t => <button key={t} className={sub === t ? 'selected' : ''} onClick={() => { setSub(t); setSel(null); }}>{t}</button>)}</div>
    {sub === 'Jugadores' && (sel
      ? <Ficha db={db} notify={notify} player={sel} groups={groups} accounts={accounts} groupName={groupName} back={() => { setSel(null); loadBase(); }} />
      : <Jugadores players={players} groups={groups} groupName={groupName} open={setSel} db={db} notify={notify} reload={loadBase} />)}
    {sub === 'Asistencia' && <Asistencia db={db} notify={notify} players={players} groups={groups} />}
    {sub === 'Ranking' && <Ranking db={db} players={players} groups={groups} open={p => { setSel(p); setSub('Jugadores'); }} />}
    {sub === 'Ejercicios' && <Ejercicios db={db} notify={notify} />}
    {sub === 'Plan de trabajo' && <PlanTrabajo db={db} notify={notify} groups={groups} groupName={groupName} />}
    {sub === 'Torneos' && <Torneos db={db} notify={notify} players={players} accounts={accounts} />}
    {sub === 'Categorías' && <CategoriasAdmin db={db} notify={notify} />}
    {sub === 'Grupos' && <Grupos db={db} notify={notify} groups={groups} players={players} reload={loadBase} />}
  </>;
}

function Jugadores({ players, groups, groupName, open, db, notify, reload }) {
  const [q, setQ] = useState(''), [g, setG] = useState(''), [adding, setAdding] = useState(false), [importing, setImporting] = useState(false);
  const [f, setF] = useState({ full_name: '', birth_date: '', phone: '', guardian_name: '', group_id: '', hand: '' });
  const list = players.filter(p => (!g || String(p.group_id) === g) && p.full_name.toLowerCase().includes(q.toLowerCase()));
  async function add(e) {
    e.preventDefault();
    const r = await db.from('academy_players').insert({ ...f, birth_date: f.birth_date || null, group_id: f.group_id ? Number(f.group_id) : null });
    notify(r.error ? 'No se pudo registrar: ' + r.error.message : 'Jugador registrado.');
    if (!r.error) { setF({ full_name: '', birth_date: '', phone: '', guardian_name: '', group_id: '', hand: '' }); setAdding(false); reload(); }
  }
  return <section className="panel">
    <div className="rowhead"><h2>Jugadores ({players.length})</h2><div className="actions"><button className="outline" onClick={() => { setImporting(!importing); setAdding(false); }}>{importing ? 'Cerrar' : 'Importar lista'}</button><button className="primary" onClick={() => { setAdding(!adding); setImporting(false); }}>{adding ? 'Cerrar' : '+ Registrar jugador'}</button></div></div>
    {importing && <Importar db={db} notify={notify} groups={groups} done={() => { setImporting(false); reload(); }} />}
    {adding && <form onSubmit={add} className="grid2">
      <label>Nombre completo<input required value={f.full_name} onChange={e => setF({ ...f, full_name: e.target.value })} /></label>
      <label>Fecha de nacimiento<input type="date" value={f.birth_date} onChange={e => setF({ ...f, birth_date: e.target.value })} /></label>
      <label>Teléfono (WhatsApp)<input type="tel" inputMode="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} placeholder="10 dígitos" /></label>
      <label>Madre, padre o tutor<input value={f.guardian_name} onChange={e => setF({ ...f, guardian_name: e.target.value })} /></label>
      <label>Grupo<select value={f.group_id} onChange={e => setF({ ...f, group_id: e.target.value })}><option value="">Sin grupo</option>{groups.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label>Mano<select value={f.hand} onChange={e => setF({ ...f, hand: e.target.value })}><option value="">—</option>{HANDS.map(h => <option key={h}>{h}</option>)}</select></label>
      <button className="primary">Guardar jugador</button>
    </form>}
    <div className="grid2"><label>Buscar<input value={q} onChange={e => setQ(e.target.value)} placeholder="Nombre del jugador" /></label>
      <label>Grupo<select value={g} onChange={e => setG(e.target.value)}><option value="">Todos</option>{groups.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label></div>
    {list.length ? list.map(p => <button key={p.id} className="entry rowbtn" onClick={() => open(p)}>
      <strong>{p.full_name}{p.injuries && <span className="warn" title={p.injuries}> ⚠️ Molestias</span>}</strong><span>{[age(p.birth_date) !== null && `${age(p.birth_date)} años`, groupName(p.group_id), p.category && `Cat. ${p.category === 'NOVATOS' ? 'Novatos' : p.category}`, p.hand, p.guardian_name && `Tutor: ${p.guardian_name}`].filter(Boolean).join(' · ')}</span><span aria-hidden="true">›</span>
    </button>) : <p>No hay jugadores {q || g ? 'con ese filtro' : 'registrados todavía'}.</p>}
  </section>;
}

// Importar varios jugadores pegando una lista: una persona por renglón.
// Formato: Nombre, fecha de nacimiento (dd/mm/aaaa), teléfono, tutor  (solo el nombre es obligatorio)
function parseDate(t) {
  const m = (t || '').trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (!m) return null;
  let [, d, mo, y] = m; if (y.length === 2) y = (Number(y) > 30 ? '19' : '20') + y;
  const iso = `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
  const dt = new Date(iso + 'T12:00:00');
  return !isNaN(dt) && dt.getDate() === Number(d) && dt.getMonth() + 1 === Number(mo) ? iso : null;
}
function Importar({ db, notify, groups, done }) {
  const [text, setText] = useState(''), [g, setG] = useState(''), [busy, setBusy] = useState(false);
  const rows = text.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const c = l.split(/\t|,|;/).map(x => x.trim());
    return { full_name: c[0], birth_date: parseDate(c[1]), phone: (c[2] || '').replace(/[^\d+ ]/g, '') || null, guardian_name: c[3] || null, group_id: g ? Number(g) : null, _rawDate: c[1] };
  }).filter(r => r.full_name);
  async function save() {
    setBusy(true);
    const r = await db.from('academy_players').insert(rows.map(({ _rawDate, ...x }) => x));
    setBusy(false);
    notify(r.error ? 'No se pudo importar: ' + r.error.message : `Se registraron ${rows.length} jugadores.`);
    if (!r.error) done();
  }
  return <div className="importbox">
    <p className="small">Pega tu lista (de Excel, WhatsApp o notas): <strong>una persona por renglón</strong>, con los datos separados por coma.<br />Formato: <code>Nombre, fecha de nacimiento, teléfono, tutor</code>. Solo el nombre es obligatorio.<br />Ejemplo: <code>Ana López, 14/03/2015, 4421234567, Laura Díaz</code></p>
    <label>Lista<textarea rows="6" value={text} onChange={e => setText(e.target.value)} placeholder={'Ana López, 14/03/2015, 4421234567, Laura Díaz\nLuis Pérez, 02/11/2012'} /></label>
    <label>Grupo para todos<select value={g} onChange={e => setG(e.target.value)}><option value="">Sin grupo</option>{groups.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
    {rows.length > 0 && <><p><strong>Vista previa: {rows.length} jugadores</strong></p><table className="tbl"><thead><tr><th>Nombre</th><th>Nacimiento</th><th>Teléfono</th><th>Tutor</th></tr></thead><tbody>
      {rows.map((r, i) => <tr key={i}><td>{r.full_name}</td><td>{r.birth_date ? fmt(r.birth_date) : r._rawDate ? <span className="warn">“{r._rawDate}” no es fecha válida</span> : '—'}</td><td>{r.phone || '—'}</td><td>{r.guardian_name || '—'}</td></tr>)}
    </tbody></table><div className="actions"><button className="primary" disabled={busy} onClick={save}>{busy ? 'Guardando…' : `Registrar ${rows.length} jugadores`}</button></div></>}
  </div>;
}

function Ficha({ db, notify, player, groups, accounts, groupName, back }) {
  const cats = useCategories(db);
  const [p, setP] = useState(player), [tab, setTab] = useState('Datos'), [evals, setEvals] = useState([]), [att, setAtt] = useState([]), [res, setRes] = useState([]);
  async function load() {
    const [e, a, r] = await Promise.all([
      db.from('academy_evaluations').select('*').eq('player_id', p.id).order('eval_date', { ascending: false }),
      db.from('academy_attendance').select('*').eq('player_id', p.id).order('session_date', { ascending: false }),
      db.from('academy_tournament_results').select('*,academy_tournaments(name,start_date)').eq('player_id', p.id),
    ]);
    setEvals(e.data || []); setAtt(a.data || []); setRes(r.data || []);
  }
  useEffect(() => { load(); }, [p.id]);
  const lastT = evals.find(x => x.kind === 'tecnica'), lastF = evals.find(x => x.kind === 'fisica');
  const attSum = { total: att.length, present: att.filter(x => x.present).length };
  async function save(e) {
    e.preventDefault();
    const { id, created_at, ...rest } = p;
    const r = await db.from('academy_players').update({ ...rest, birth_date: rest.birth_date || null, group_id: rest.group_id ? Number(rest.group_id) : null, profile_id: rest.profile_id || null }).eq('id', id);
    notify(r.error ? 'No se pudo guardar: ' + r.error.message : 'Ficha actualizada.');
  }
  async function archive() {
    if (!window.confirm(`¿Dar de baja a ${p.full_name}? Su historial se conserva.`)) return;
    const r = await db.from('academy_players').update({ active: false }).eq('id', p.id);
    notify(r.error ? r.error.message : 'Jugador dado de baja (historial conservado).'); if (!r.error) back();
  }
  return <section className="panel">
    <button className="textbtn" onClick={back}>← Volver a jugadores</button>
    <div className="profilehead"><div className="avatar">{p.full_name.split(' ').map(w => w[0]).slice(0, 2).join('')}</div><div>
      <h2>{p.full_name}</h2>
      <p>{[age(p.birth_date) !== null && `${age(p.birth_date)} años`, groupName(p.group_id), p.hand, p.guardian_name && `Tutor: ${p.guardian_name}`, p.phone && `Tel. ${p.phone}`].filter(Boolean).join(' · ')}</p>
      <p><strong>Técnica {lastT ? score100(lastT.scores) : '—'}/100 · Físico {lastF ? score100(lastF.scores) : '—'}/100 · Asistencia {attSum.total ? Math.round(attSum.present / attSum.total * 100) + '%' : '—'}</strong></p>
      {p.phone && <a href={waReport(p, groupName(p.group_id), lastT, lastF, attSum)} target="_blank" rel="noopener noreferrer">📲 Enviar reporte por WhatsApp</a>}
    </div></div>
    {p.injuries && <p className="warnbox">⚠️ <strong>Molestias / lesiones:</strong> {p.injuries}</p>}
    <div className="subtabs">{['Datos', 'Reporte técnico', 'Reporte físico', 'Niveles', 'Marcas', 'Asistencia', 'Torneos', 'Paquetes y pagos', 'Videos'].map(t => <button key={t} className={tab === t ? 'selected' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
    {tab === 'Datos' && <form onSubmit={save} className="grid2">
      <label>Nombre completo<input required value={p.full_name} onChange={e => setP({ ...p, full_name: e.target.value })} /></label>
      <label>Fecha de nacimiento<input type="date" value={p.birth_date || ''} onChange={e => setP({ ...p, birth_date: e.target.value })} /></label>
      <label>Género<select value={p.gender || ''} onChange={e => setP({ ...p, gender: e.target.value })}><option value="">—</option><option>Femenino</option><option>Masculino</option></select></label>
      <label>Mano<select value={p.hand || ''} onChange={e => setP({ ...p, hand: e.target.value })}><option value="">—</option>{HANDS.map(h => <option key={h}>{h}</option>)}</select></label>
      <label>Categoría<select value={p.category || ''} onChange={e => setP({ ...p, category: e.target.value })}><option value="">—</option>{cats.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
      <label>Molestias o lesiones<input value={p.injuries || ''} onChange={e => setP({ ...p, injuries: e.target.value })} placeholder="Ej. dolor de rodilla derecha, evitar saltos" /></label>
      <label>Teléfono (WhatsApp)<input type="tel" value={p.phone || ''} onChange={e => setP({ ...p, phone: e.target.value })} /></label>
      <label>Madre, padre o tutor<input value={p.guardian_name || ''} onChange={e => setP({ ...p, guardian_name: e.target.value })} /></label>
      <label>Grupo<select value={p.group_id || ''} onChange={e => setP({ ...p, group_id: e.target.value })}><option value="">Sin grupo</option>{groups.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label>Cuenta en la app (para que vea su progreso)<select value={p.profile_id || ''} onChange={e => setP({ ...p, profile_id: e.target.value })}><option value="">Sin vincular</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.full_name || 'Sin nombre'} {a.tennis_level ? `· ${a.tennis_level}` : ''}</option>)}</select></label>
      <label>Notas<input value={p.notes || ''} onChange={e => setP({ ...p, notes: e.target.value })} /></label>
      <div className="actions"><button className="primary">Guardar cambios</button><button type="button" className="outline" onClick={archive}>Dar de baja</button></div>
    </form>}
    {tab === 'Reporte técnico' && <Evaluar db={db} notify={notify} player={p} kind="tecnica" items={TECH} history={evals.filter(x => x.kind === 'tecnica')} reload={load} />}
    {tab === 'Reporte físico' && <Evaluar db={db} notify={notify} player={p} kind="fisica" items={PHYS} history={evals.filter(x => x.kind === 'fisica')} reload={load} />}
    {tab === 'Niveles' && <Niveles db={db} notify={notify} p={p} setP={setP} />}
    {tab === 'Marcas' && <Marcas db={db} notify={notify} player={p} />}
    {tab === 'Asistencia' && (att.length ? <table className="tbl"><thead><tr><th>Fecha</th><th>Tipo</th><th>Estado</th></tr></thead><tbody>{att.map(a => <tr key={a.id}><td>{fmt(a.session_date)}</td><td>{a.kind === 'fisico' ? 'Físico' : 'Tenis'}</td><td>{a.present ? 'Asistió' : 'Faltó'}</td></tr>)}</tbody></table> : <p>Sin registros de asistencia.</p>)}
    {tab === 'Paquetes y pagos' && <PaquetesCoach db={db} notify={notify} player={p} />}
    {tab === 'Videos' && <VideosCoach db={db} notify={notify} player={p} />}
    {tab === 'Torneos' && (res.length ? res.map(r => <div className="entry" key={r.id}><strong>{r.academy_tournaments?.name}</strong><p>{fmt(r.academy_tournaments?.start_date)} · {r.round_reached || '—'} · {r.wins}G–{r.losses}P{r.comments ? ' · ' + r.comments : ''}</p></div>) : <p>Sin torneos registrados.</p>)}
  </section>;
}

function Niveles({ db, notify, p, setP }) {
  const [lv, setLv] = useState(() => Object.fromEntries(TECH.map(k => [k, lvl(p, k)])));
  async function save() {
    const levels = { ...(p.levels || {}) };
    for (const k of TECH) if (lv[k] !== lvl(p, k)) levels[k] = { n: lv[k], at: today() };
    const r = await db.from('academy_players').update({ levels }).eq('id', p.id);
    notify(r.error ? 'No se pudo guardar: ' + r.error.message : 'Niveles guardados.'); if (!r.error) setP({ ...p, levels });
  }
  return <div>
    <p className="small">Nivel actual por golpe. Cuando un jugador saca 4 o 5 en sus dos últimas evaluaciones técnicas de un golpe, verás una propuesta para subirlo de nivel en la pantalla de Jugadores.</p>
    {TECH.map(k => <div key={k} className="lvrow"><span>{k}</span><div className="ladder">{LEVELS.map((n, i) => <button key={n} type="button" className={lv[k] === i + 1 ? 'on' : lv[k] > i + 1 ? 'done' : ''} onClick={() => setLv({ ...lv, [k]: i + 1 })} title={n}>{n}</button>)}</div>{p.levels?.[k]?.at && <small>desde {fmt(p.levels[k].at)}</small>}</div>)}
    <div className="actions"><button className="primary" onClick={save}>Guardar niveles</button></div>
  </div>;
}

function Marcas({ db, notify, player }) {
  const [list, setList] = useState([]), [f, setF] = useState({ test: TESTS[0].test, value: '', mark_date: today() });
  const load = () => db.from('academy_marks').select('*').eq('player_id', player.id).order('mark_date', { ascending: true }).then(({ data }) => setList(data || []));
  useEffect(() => { load(); }, [player.id]);
  const def = TESTS.find(t => t.test === f.test);
  async function add(e) {
    e.preventDefault();
    const r = await db.from('academy_marks').insert({ player_id: player.id, test: f.test, value: Number(String(f.value).replace(',', '.')), unit: def.unit, better: def.better, mark_date: f.mark_date });
    notify(r.error ? 'No se pudo guardar: ' + r.error.message : 'Marca registrada.'); if (!r.error) { setF({ ...f, value: '' }); load(); }
  }
  async function del(m) { if (!window.confirm(`¿Borrar la marca de ${m.test} (${m.value} ${m.unit}) del ${fmt(m.mark_date)}?`)) return; await db.from('academy_marks').delete().eq('id', m.id); load(); }
  const tests = [...new Set(list.map(m => m.test))];
  return <div className="cols">
    <form onSubmit={add}>
      <h3>Nueva marca</h3>
      <label>Prueba<select value={f.test} onChange={e => setF({ ...f, test: e.target.value })}>{TESTS.map(t => <option key={t.test}>{t.test}</option>)}</select></label>
      <div className="grid2"><label>Resultado ({def.unit})<input required inputMode="decimal" value={f.value} onChange={e => setF({ ...f, value: e.target.value })} placeholder={def.better === 'menor' ? 'Ej. 3.85' : 'Ej. 42'} /></label>
        <label>Fecha<input type="date" value={f.mark_date} onChange={e => setF({ ...f, mark_date: e.target.value })} /></label></div>
      <p className="small">{def.better === 'menor' ? 'En esta prueba, menos es mejor.' : 'En esta prueba, más es mejor.'}</p>
      <button className="primary">Guardar marca</button>
    </form>
    <div><h3>Mis marcas</h3>{tests.length ? tests.map(t => <MarkCard key={t} rows={list.filter(m => m.test === t)} del={del} />) : <p>Aún no hay marcas registradas.</p>}</div>
  </div>;
}
export function markSummary(rows) {
  const better = rows[0].better, isBetter = (a, b) => better === 'menor' ? a < b : a > b;
  const best = rows.reduce((a, b) => isBetter(Number(b.value), Number(a.value)) ? b : a);
  const last = rows[rows.length - 1], prev = rows[rows.length - 2];
  const diff = prev ? Number(last.value) - Number(prev.value) : null;
  return { best, last, prev, diff, improved: prev ? isBetter(Number(last.value), Number(prev.value)) : null };
}
function MarkCard({ rows, del }) {
  const { best, last, diff, improved } = markSummary(rows), u = rows[0].unit;
  return <div className="entry"><strong>{rows[0].test}</strong>
    <p>🏅 Récord: <strong>{best.value} {u}</strong> ({fmt(best.mark_date)}) · Última: {last.value} {u}{diff !== null && diff !== 0 && <span className={improved ? 'good' : 'warn'}> {improved ? '▲ mejoró' : '▼ bajó'} {Math.abs(Math.round(diff * 100) / 100)} {u}</span>}</p>
    {del && <p className="small">{rows.slice().reverse().map(m => <span key={m.id} className="chip">{fmt(m.mark_date)}: {m.value} <button type="button" className="textbtn" onClick={() => del(m)} aria-label="Borrar">×</button></span>)}</p>}
  </div>;
}

function Evaluar({ db, notify, player, kind, items, history, reload }) {
  const blank = () => Object.fromEntries(items.map(i => [i, 3]));
  const [scores, setScores] = useState(blank), [comments, setComments] = useState(''), [date, setDate] = useState(today());
  async function save(e) {
    e.preventDefault();
    const r = await db.from('academy_evaluations').insert({ player_id: player.id, kind, eval_date: date, scores, comments });
    notify(r.error ? 'No se pudo guardar: ' + r.error.message : 'Evaluación guardada.');
    if (!r.error) { setScores(blank()); setComments(''); reload(); }
  }
  const prev = history[0];
  return <div className="cols">
    <form onSubmit={save}>
      <h3>Nueva evaluación {kind === 'tecnica' ? 'técnica' : 'física'}</h3>
      <label>Fecha<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      {items.map(i => <label key={i}>{i}: {scores[i]}/5<input type="range" min="1" max="5" step="1" value={scores[i]} onChange={e => setScores({ ...scores, [i]: Number(e.target.value) })} /></label>)}
      <label>Comentarios y objetivos<textarea rows="3" value={comments} onChange={e => setComments(e.target.value)} /></label>
      <button className="primary">Guardar evaluación</button>
    </form>
    <div>
      <h3>Última evaluación {prev ? `· ${fmt(prev.eval_date)} · ${score100(prev.scores)}/100` : ''}</h3>
      {prev ? items.map(i => <div key={i} className="barrow"><span>{i}</span><Bar value={prev.scores[i] || 0} /><span>{prev.scores[i] || '—'}</span></div>) : <p>Aún no hay evaluaciones.</p>}
      {prev?.comments && <p><em>{prev.comments}</em></p>}
      {history.length > 1 && <><h3>Evolución</h3>{history.slice(0, 6).map(h => <p key={h.id} className="small">{fmt(h.eval_date)} · {score100(h.scores)}/100</p>)}</>}
    </div>
  </div>;
}

function Asistencia({ db, notify, players, groups }) {
  const [g, setG] = useState(groups[0] ? String(groups[0].id) : ''), [date, setDate] = useState(today()), [kind, setKind] = useState('tenis'), [marks, setMarks] = useState({}), [note, setNote] = useState(''), [history, setHistory] = useState([]);
  const list = players.filter(p => String(p.group_id) === g);
  useEffect(() => {
    if (!list.length) { setMarks({}); return; }
    db.from('academy_attendance').select('player_id,present').eq('session_date', date).eq('kind', kind).in('player_id', list.map(p => p.id))
      .then(({ data }) => setMarks(Object.fromEntries((data || []).map(x => [x.player_id, x.present]))));
  }, [g, date, kind, players.length]);
  const loadNotes = () => g && db.from('academy_session_notes').select('*').eq('group_id', Number(g)).order('session_date', { ascending: false }).limit(8)
    .then(({ data }) => { setHistory(data || []); const cur = (data || []).find(x => x.session_date === date && x.kind === kind); setNote(cur?.notes || ''); });
  useEffect(() => { loadNotes(); }, [g, date, kind]);
  async function save() {
    const rows = list.map(p => ({ player_id: p.id, session_date: date, kind, present: !!marks[p.id] }));
    const r = await db.from('academy_attendance').upsert(rows, { onConflict: 'player_id,session_date,kind' });
    let n = { error: null };
    if (note.trim() && g) n = await db.from('academy_session_notes').upsert({ group_id: Number(g), session_date: date, kind, notes: note.trim() }, { onConflict: 'group_id,session_date,kind' });
    const err = r.error || n.error;
    notify(err ? 'No se pudo guardar: ' + err.message : `Lista guardada: ${rows.filter(x => x.present).length}/${rows.length} presentes${note.trim() ? ' · notas guardadas' : ''}.`);
    loadNotes();
  }
  return <section className="panel">
    <h2>Pasar lista</h2>
    <div className="grid3"><label>Grupo<select value={g} onChange={e => setG(e.target.value)}>{groups.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label>Fecha<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      <label>Sesión<select value={kind} onChange={e => setKind(e.target.value)}><option value="tenis">Tenis</option><option value="fisico">Físico</option></select></label></div>
    {list.length ? <>{list.map(p => <label key={p.id} className="check"><input type="checkbox" checked={!!marks[p.id]} onChange={e => setMarks({ ...marks, [p.id]: e.target.checked })} />{p.full_name}{p.injuries && <span className="warn" title={p.injuries}>⚠️ {p.injuries}</span>}</label>)}
      <label style={{ marginTop: 14 }}>Notas de la sesión (qué se trabajó, cómo estuvo el grupo)<textarea rows="3" value={note} onChange={e => setNote(e.target.value)} placeholder="Ej. Trabajamos saque a zonas. Muy buena actitud; Ana con molestia en el hombro." /></label>
      <div className="actions"><button className="outline" onClick={() => setMarks(Object.fromEntries(list.map(p => [p.id, true])))}>Marcar todos</button><button className="primary" onClick={save}>Guardar lista y notas</button></div></>
      : <p>No hay jugadores en este grupo.</p>}
    {history.filter(h => h.notes).length > 0 && <><h3>Notas anteriores de este grupo</h3>{history.filter(h => h.notes).map(h => <div className="entry" key={h.id}><strong>{fmt(h.session_date)} · {h.kind === 'fisico' ? 'Físico' : 'Tenis'}</strong><p>{h.notes}</p></div>)}</>}
  </section>;
}

// Clasificación por grupo: promedio de la última evaluación técnica y física (/100) y % de asistencia.
function Ranking({ db, players, groups, open }) {
  const [g, setG] = useState(''), [evals, setEvals] = useState(null), [att, setAtt] = useState([]);
  useEffect(() => {
    const ids = players.map(p => p.id);
    if (!ids.length) { setEvals([]); return; }
    Promise.all([
      db.from('academy_evaluations').select('player_id,kind,eval_date,scores').in('player_id', ids).order('eval_date', { ascending: false }),
      db.from('academy_attendance').select('player_id,present').in('player_id', ids),
    ]).then(([e, a]) => { setEvals(e.data || []); setAtt(a.data || []); });
  }, [players.length]);
  if (evals === null) return <section className="panel"><p>Calculando ranking…</p></section>;
  const rows = players.filter(p => !g || String(p.group_id) === g).map(p => {
    const t = evals.find(x => x.player_id === p.id && x.kind === 'tecnica'), f = evals.find(x => x.player_id === p.id && x.kind === 'fisica');
    const parts = [t && score100(t.scores), f && score100(f.scores)].filter(x => x !== undefined && x !== null && x !== false);
    const a = att.filter(x => x.player_id === p.id), pct = a.length ? Math.round(a.filter(x => x.present).length / a.length * 100) : null;
    return { p, tec: t ? score100(t.scores) : null, fis: f ? score100(f.scores) : null, pct, total: parts.length ? Math.round(parts.reduce((x, y) => x + y, 0) / parts.length) : null };
  }).sort((a, b) => (b.total ?? -1) - (a.total ?? -1) || (b.pct ?? -1) - (a.pct ?? -1));
  const medal = i => ['🥇', '🥈', '🥉'][i] || `${i + 1}.`;
  return <section className="panel">
    <div className="rowhead"><h2>Ranking</h2><label>Grupo<select value={g} onChange={e => setG(e.target.value)}><option value="">Todos los grupos</option>{groups.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label></div>
    <p className="small">Puntaje = promedio de la última evaluación técnica y física (sobre 100). En empate, gana quien tiene mejor asistencia.</p>
    {rows.length ? <table className="tbl"><thead><tr><th>#</th><th>Jugador</th><th>Puntaje</th><th>Técnica</th><th>Físico</th><th>Asistencia</th></tr></thead><tbody>
      {rows.map((r, i) => <tr key={r.p.id} className="rowlink" onClick={() => open(r.p)}><td>{r.total !== null ? medal(i) : '—'}</td><td><strong>{r.p.full_name}</strong></td><td><strong>{r.total ?? 'Sin evaluar'}</strong></td><td>{r.tec ?? '—'}</td><td>{r.fis ?? '—'}</td><td>{r.pct !== null ? r.pct + '%' : '—'}</td></tr>)}
    </tbody></table> : <p>No hay jugadores en este grupo.</p>}
  </section>;
}

function PlanTrabajo({ db, notify, groups, groupName }) {
  const [v, setV] = useState('Semanal');
  return <>
    <div className="subtabs periodtabs">{['Diario', 'Semanal', 'Mensual', 'Trimestral'].map(t => <button key={t} className={v === t ? 'selected' : ''} onClick={() => setV(t)}>{t}</button>)}</div>
    {v === 'Diario' && <PlanDiario db={db} groupName={groupName} />}
    {v === 'Semanal' && <Plan db={db} notify={notify} groups={groups} groupName={groupName} />}
    {(v === 'Mensual' || v === 'Trimestral') && <PlanPeriodo key={v} period={v === 'Mensual' ? 'mensual' : 'trimestral'} db={db} notify={notify} groups={groups} groupName={groupName} />}
  </>;
}

// Sesión del día: lo planeado para esa fecha en el plan semanal, con los ejercicios completos.
function PlanDiario({ db, groupName }) {
  const [date, setDate] = useState(today()), [rows, setRows] = useState([]), [sessions, setSessions] = useState([]), [exs, setExs] = useState([]);
  useEffect(() => {
    db.from('academy_sessions').select('*').then(({ data }) => setSessions(data || []));
    db.from('academy_exercises').select('*').then(({ data }) => setExs(data || []));
  }, []);
  useEffect(() => {
    const d = new Date(date + 'T12:00:00'), dow = (d.getDay() + 6) % 7 + 1;
    db.from('academy_weekly_plan').select('*').eq('week_start', monday(d)).eq('day', dow).then(({ data }) => setRows(data || []));
  }, [date]);
  return <section className="panel">
    <div className="rowhead"><h2>Sesión del día</h2><label>Fecha<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label></div>
    <p className="small">Muestra lo que planeaste para este día en el plan semanal. Para agregar sesiones, usa la pestaña Semanal.</p>
    {rows.length ? rows.map(x => { const se = sessions.find(z => z.id === x.session_id), items = se ? se.exercise_ids.map(id => exs.find(e => e.id === id)).filter(Boolean) : [];
      return <div className="entry" key={x.id}><strong>{x.focus}</strong><p>{groupName(x.group_id) || 'Todos los grupos'}{x.details ? ' · ' + x.details : ''}</p>
        {items.length > 0 && <><p className="small"><strong>{se.title}</strong> · {items.reduce((a, e) => a + (e.duration_min || 0), 0)} min</p><ol className="exlist">{items.map((e, i) => <li key={i}><strong>{e.name}</strong>{e.duration_min ? ` (${e.duration_min} min)` : ''}{e.description ? <><br /><span className="small">{e.description}</span></> : null}</li>)}</ol></>}
      </div>; }) : <p>No hay sesiones planeadas para este día.</p>}
  </section>;
}

// Planes mensual y trimestral: objetivos generales por grupo.
function PlanPeriodo({ period, db, notify, groups, groupName }) {
  const startOf = (d = new Date()) => period === 'mensual' ? new Date(d.getFullYear(), d.getMonth(), 1) : new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3, 1);
  const [start, setStart] = useState(() => startOf()), [rows, setRows] = useState([]), [f, setF] = useState({ group_id: '', title: '', objectives: '', details: '' }), [ready, setReady] = useState(true);
  const key = start.toLocaleDateString('en-CA');
  const label = period === 'mensual' ? start.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }) : `Trimestre ${Math.floor(start.getMonth() / 3) + 1} · ${start.getFullYear()} (${start.toLocaleDateString('es-MX', { month: 'short' })} – ${new Date(start.getFullYear(), start.getMonth() + 2, 1).toLocaleDateString('es-MX', { month: 'short' })})`;
  const load = () => db.from('academy_period_plans').select('*').eq('period', period).eq('start_date', key).order('id').then(({ data, error }) => { if (error) setReady(false); setRows(data || []); });
  useEffect(() => { load(); }, [key]);
  const move = n => setStart(new Date(start.getFullYear(), start.getMonth() + n * (period === 'mensual' ? 1 : 3), 1));
  async function add(e) {
    e.preventDefault();
    const r = await db.from('academy_period_plans').insert({ ...f, period, start_date: key, group_id: f.group_id ? Number(f.group_id) : null });
    notify(r.error ? 'No se pudo guardar: ' + r.error.message : 'Plan guardado.'); if (!r.error) { setF({ ...f, title: '', objectives: '', details: '' }); load(); }
  }
  async function del(x) { if (!window.confirm(`¿Borrar el plan "${x.title}"?`)) return; await db.from('academy_period_plans').delete().eq('id', x.id); load(); }
  if (!ready) return <section className="panel"><p>Ejecuta <strong>supabase/mejoras_v3_2026-12.sql</strong> en Supabase para usar los planes mensual y trimestral.</p></section>;
  return <section className="panel">
    <div className="rowhead"><h2>Plan {period}</h2><div className="actions"><button className="outline" onClick={() => move(-1)} aria-label="Anterior">‹</button><span className="eyebrow" style={{ textTransform: 'capitalize' }}>{label}</span><button className="outline" onClick={() => move(1)} aria-label="Siguiente">›</button></div></div>
    <form onSubmit={add}>
      <div className="grid2"><label>Título<input required value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder={period === 'mensual' ? 'Ej. Mes del saque' : 'Ej. Preparación torneo de primavera'} /></label>
        <label>Grupo<select value={f.group_id} onChange={e => setF({ ...f, group_id: e.target.value })}><option value="">Todos</option>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label></div>
      <label>Objetivos (uno por renglón)<textarea rows="4" value={f.objectives} onChange={e => setF({ ...f, objectives: e.target.value })} placeholder={'Mejorar el % de primer saque\nTrabajar la volea de derecha'} /></label>
      <label>Notas<input value={f.details} onChange={e => setF({ ...f, details: e.target.value })} placeholder="Torneos, evaluaciones, material…" /></label>
      <button className="primary">Guardar plan</button>
    </form>
    {rows.length ? <div className="cards" style={{ marginTop: 16 }}>{rows.map(x => <article className="panel" key={x.id}><span className="eyebrow">{groupName(x.group_id) || 'Todos los grupos'}</span><h3>{x.title}</h3>
      {x.objectives && <ul>{x.objectives.split('\n').filter(Boolean).map((o, i) => <li key={i}>{o}</li>)}</ul>}{x.details && <p className="small">{x.details}</p>}
      <button className="textbtn" onClick={() => del(x)}>Borrar</button></article>)}</div> : <p>Aún no hay plan para este periodo.</p>}
  </section>;
}

function Plan({ db, notify, groups, groupName }) {
  const [week, setWeek] = useState(monday()), [rows, setRows] = useState([]), [f, setF] = useState({ day: 1, group_id: '', focus: '', details: '', session_id: '' });
  const [sessions, setSessions] = useState([]), [exs, setExs] = useState([]);
  const load = () => db.from('academy_weekly_plan').select('*').eq('week_start', week).order('day').then(({ data }) => setRows(data || []));
  useEffect(() => { load(); }, [week]);
  useEffect(() => {
    db.from('academy_sessions').select('*').order('title').then(({ data }) => setSessions(data || []));
    db.from('academy_exercises').select('id,name,duration_min').then(({ data }) => setExs(data || []));
  }, []);
  const sess = id => sessions.find(x => x.id === id);
  async function add(e) {
    e.preventDefault();
    const r = await db.from('academy_weekly_plan').insert({ ...f, week_start: week, day: Number(f.day), group_id: f.group_id ? Number(f.group_id) : null, session_id: f.session_id ? Number(f.session_id) : null });
    notify(r.error ? r.error.message : 'Sesión agregada al plan.'); if (!r.error) { setF({ ...f, focus: '', details: '', session_id: '' }); load(); }
  }
  async function del(id) { if (!window.confirm('¿Quitar esta sesión del plan?')) return; const r = await db.from('academy_weekly_plan').delete().eq('id', id); notify(r.error ? r.error.message : 'Sesión quitada.'); load(); }
  async function copyPrev() {
    const prev = addDays(week, -7);
    const { data, error } = await db.from('academy_weekly_plan').select('day,group_id,focus,details,session_id').eq('week_start', prev);
    if (error || !data?.length) { notify('La semana anterior no tiene plan para copiar.'); return; }
    const r = await db.from('academy_weekly_plan').insert(data.map(x => ({ ...x, week_start: week })));
    notify(r.error ? r.error.message : `Se copiaron ${data.length} sesiones de la semana anterior.`); load();
  }
  return <section className="panel">
    <div className="rowhead"><h2>Plan semanal</h2><div className="actions"><button className="outline" onClick={() => setWeek(addDays(week, -7))}>‹</button><span className="eyebrow">Semana del {fmt(week)}</span><button className="outline" onClick={() => setWeek(addDays(week, 7))}>›</button></div></div>
    <form onSubmit={add} className="grid2">
      <label>Día<select value={f.day} onChange={e => setF({ ...f, day: e.target.value })}>{DAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</select></label>
      <label>Grupo<select value={f.group_id} onChange={e => setF({ ...f, group_id: e.target.value })}><option value="">Todos</option>{groups.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label>Objetivo de la sesión<input required value={f.focus} onChange={e => setF({ ...f, focus: e.target.value })} placeholder="Ej. Saque: lanzamiento y ritmo" /></label>
      <label>Sesión guardada (opcional)<select value={f.session_id} onChange={e => { const s2 = sess(Number(e.target.value)); setF({ ...f, session_id: e.target.value, focus: f.focus || s2?.focus || s2?.title || '' }); }}><option value="">— Ninguna —</option>{sessions.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
      <label>Ejercicios / detalles<input value={f.details} onChange={e => setF({ ...f, details: e.target.value })} placeholder="Calentamiento, drills, partido…" /></label>
      <div className="actions"><button className="primary">Agregar al plan</button><button type="button" className="outline" onClick={copyPrev}>Copiar semana anterior</button></div>
    </form>
    <div className="cards">{DAYS.map((d, i) => { const r = rows.filter(x => x.day === i + 1); return r.length ? <article className="panel" key={d}><span className="eyebrow">{d} · {fmt(addDays(week, i))}</span>{r.map(x => <div key={x.id} className="entry"><strong>{x.focus}</strong><p>{groupName(x.group_id) || 'Todos los grupos'}{x.details ? ' · ' + x.details : ''}</p>{sess(x.session_id) && <ol className="small exlist">{sess(x.session_id).exercise_ids.map((eid, j) => { const e = exs.find(z => z.id === eid); return e ? <li key={j}>{e.name}{e.duration_min ? ` (${e.duration_min} min)` : ''}</li> : null; })}</ol>}<button className="textbtn" onClick={() => del(x.id)}>Quitar</button></div>)}</article> : null; })}</div>
    {!rows.length && <p>Esta semana aún no tiene sesiones planeadas.</p>}
  </section>;
}

function Torneos({ db, notify, players, accounts }) {
  const [list, setList] = useState([]), [res, setRes] = useState([]), [ent, setEnt] = useState([]), [f, setF] = useState({ name: '', start_date: today(), end_date: '', location: '', category: '', kind: 'interno' }), [r, setR] = useState({ tournament_id: '', player_id: '', round_reached: '', wins: 0, losses: 0, comments: '' });
  const load = async () => { const [t, x, en] = await Promise.all([db.from('academy_tournaments').select('*').order('start_date', { ascending: false }), db.from('academy_tournament_results').select('*'), db.from('academy_tournament_entries').select('*')]); setList(t.data || []); setRes(x.data || []); setEnt(en.error ? [] : en.data || []); };
  const aname = id => accounts.find(a => a.id === id)?.full_name || 'Alumno';
  async function toggleSignup(t) { const x = await db.from('academy_tournaments').update({ signup_open: t.signup_open === false }).eq('id', t.id); notify(x.error ? x.error.message : t.signup_open === false ? 'Inscripciones abiertas.' : 'Inscripciones cerradas.'); load(); }
  useEffect(() => { load(); }, []);
  const stats = useMemo(() => { const w = res.reduce((a, b) => a + (b.wins || 0), 0), l = res.reduce((a, b) => a + (b.losses || 0), 0); return { w, l, pct: w + l ? Math.round(w / (w + l) * 100) : 0, titles: res.filter(x => x.round_reached === 'Campeón').length }; }, [res]);
  const [ed, setEd] = useState(null);
  async function saveT(e) {
    e.preventDefault();
    const { id, ...row } = ed; const v = { name: row.name, kind: row.kind, start_date: row.start_date, end_date: row.end_date || null, location: row.location || null, category: row.category || null, notes: row.notes || null };
    let x = await db.from('academy_tournaments').update(v).eq('id', id);
    if (x.error && /notes/.test(x.error.message)) { const { notes, ...w } = v; x = await db.from('academy_tournaments').update(w).eq('id', id); }
    notify(x.error ? 'No se pudo guardar: ' + x.error.message : 'Evento actualizado.'); if (!x.error) { setEd(null); load(); }
  }
  async function delT(t) {
    const nr = res.filter(x => x.tournament_id === t.id).length, ne = ent.filter(x => x.tournament_id === t.id).length;
    if (!window.confirm(`¿Quitar "${t.name}" del calendario?${nr || ne ? `\n\nTambién se borrarán ${nr} resultado(s) y ${ne} inscripción(es) de este evento.` : ''}\n\nEsta acción no se puede deshacer.`)) return;
    const x = await db.from('academy_tournaments').delete().eq('id', t.id);
    notify(x.error ? 'No se pudo quitar: ' + x.error.message : `"${t.name}" se quitó del calendario.`); if (!x.error) load();
  }
  async function addT(e) { e.preventDefault(); let x = await db.from('academy_tournaments').insert({ ...f, end_date: f.end_date || null }); if (x.error && /kind/.test(x.error.message)) { const { kind, ...rest } = f; x = await db.from('academy_tournaments').insert({ ...rest, end_date: f.end_date || null }); } notify(x.error ? x.error.message : 'Agregado al calendario.'); if (!x.error) { setF({ ...f, name: '', location: '', category: '' }); load(); } }
  async function addR(e) { e.preventDefault(); const x = await db.from('academy_tournament_results').insert({ ...r, tournament_id: Number(r.tournament_id), player_id: Number(r.player_id), wins: Number(r.wins), losses: Number(r.losses) }); notify(x.error ? x.error.message : 'Resultado registrado.'); if (!x.error) { setR({ ...r, player_id: '', round_reached: '', wins: 0, losses: 0, comments: '' }); load(); } }
  const pname = id => players.find(p => p.id === id)?.full_name || 'Jugador';
  const upcoming = list.filter(t => (t.end_date || t.start_date) >= today()), past = list.filter(t => (t.end_date || t.start_date) < today());
  return <>
    <div className="cards stats">{[[list.length, 'Torneos'], [stats.w + stats.l, 'Partidos'], [stats.pct + '%', `Victorias (${stats.w}G · ${stats.l}P)`], [stats.titles, 'Títulos']].map(([n, l]) => <article className="panel" key={l}><div className="price">{n}</div><p>{l}</p></article>)}</div>
    <div className="cols">
      <section className="panel"><h2>Nuevo torneo o evento</h2><form onSubmit={addT}>
        <label>Nombre<input required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
        <label>Tipo (color en el calendario)<select value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
        <div className="grid2"><label>Inicio<input type="date" required value={f.start_date} onChange={e => setF({ ...f, start_date: e.target.value })} /></label><label>Fin<input type="date" value={f.end_date} onChange={e => setF({ ...f, end_date: e.target.value })} /></label></div>
        <div className="grid2"><label>Sede<input value={f.location} onChange={e => setF({ ...f, location: e.target.value })} /></label><label>Categoría<input value={f.category} onChange={e => setF({ ...f, category: e.target.value })} placeholder="Ej. Sub 14" /></label></div>
        <button className="primary">Agregar al calendario</button></form></section>
      <section className="panel"><h2>Registrar resultado</h2><form onSubmit={addR}>
        <label>Torneo<select required value={r.tournament_id} onChange={e => setR({ ...r, tournament_id: e.target.value })}><option value="">Selecciona</option>{list.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <label>Jugador<select required value={r.player_id} onChange={e => setR({ ...r, player_id: e.target.value })}><option value="">Selecciona</option>{players.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select></label>
        <div className="grid3"><label>Instancia<select value={r.round_reached} onChange={e => setR({ ...r, round_reached: e.target.value })}><option value="">—</option>{ROUNDS.map(x => <option key={x}>{x}</option>)}</select></label><label>Ganados<input type="number" min="0" value={r.wins} onChange={e => setR({ ...r, wins: e.target.value })} /></label><label>Perdidos<input type="number" min="0" value={r.losses} onChange={e => setR({ ...r, losses: e.target.value })} /></label></div>
        <label>Comentarios<input value={r.comments} onChange={e => setR({ ...r, comments: e.target.value })} placeholder="Rivales, marcadores, aspectos a mejorar" /></label>
        <button className="primary">Guardar resultado</button></form></section>
    </div>
    <section className="panel"><h2>📅 Calendario</h2>
      {[['Próximos', upcoming], ['Anteriores', past]].map(([h, arr]) => arr.length ? <div key={h}><h3>{h}</h3>{arr.map(t => { const rr = res.filter(x => x.tournament_id === t.id); const k = KINDS[t.kind] ? t.kind : 'interno', ee = ent.filter(x => x.tournament_id === t.id && x.status !== 'cancelado');
        if (ed?.id === t.id) return <form className="entry" key={t.id} onSubmit={saveT}>
          <label>Nombre<input required value={ed.name || ''} onChange={e => setEd({ ...ed, name: e.target.value })} /></label>
          <label>Tipo (color en el calendario)<select value={KINDS[ed.kind] ? ed.kind : 'interno'} onChange={e => setEd({ ...ed, kind: e.target.value })}>{Object.entries(KINDS).map(([kk, v]) => <option key={kk} value={kk}>{v.label}</option>)}</select></label>
          <div className="grid2"><label>Inicio<input type="date" required value={ed.start_date || ''} onChange={e => setEd({ ...ed, start_date: e.target.value })} /></label><label>Fin<input type="date" value={ed.end_date || ''} onChange={e => setEd({ ...ed, end_date: e.target.value })} /></label></div>
          <div className="grid2"><label>Sede<input value={ed.location || ''} onChange={e => setEd({ ...ed, location: e.target.value })} /></label><label>Categoría<input value={ed.category || ''} onChange={e => setEd({ ...ed, category: e.target.value })} /></label></div>
          <label>Notas (se ven en Noticias)<input value={ed.notes || ''} onChange={e => setEd({ ...ed, notes: e.target.value })} placeholder="Ej. Inscripciones hasta el 11 de diciembre" /></label>
          <div className="actions"><button className="primary">Guardar cambios</button><button type="button" className="outline" onClick={() => setEd(null)}>Cancelar</button></div>
        </form>;
        return <div className="entry" key={t.id}><span className="kindtag" style={{ background: KINDS[k].color }}>{KINDS[k].label}</span> <strong>{t.name}</strong><p>{fmt(t.start_date)}{t.end_date && t.end_date !== t.start_date ? ' – ' + fmt(t.end_date) : ''}{t.location ? ' · ' + t.location : ''}{t.category ? ' · ' + t.category : ''}</p>{t.notes && <p className="small">{t.notes}</p>}{rr.map(x => <p key={x.id} className="small">• {pname(x.player_id)}: {x.round_reached || '—'} · {x.wins}G–{x.losses}P</p>)}
        <div className="actions"><button type="button" className="outline" onClick={() => setEd({ ...t })}>✏️ Editar</button><button type="button" className="textbtn" onClick={() => delT(t)}>🗑️ Quitar del calendario</button></div>
        {k === 'interno' && <p className="small"><strong>Inscritos ({ee.filter(x => x.status === 'inscrito').length}):</strong> {ee.filter(x => x.status === 'inscrito').map(x => aname(x.profile_id)).join(', ') || 'nadie aún'} · <button className="textbtn" onClick={() => toggleSignup(t)}>{t.signup_open === false ? 'Abrir inscripciones' : 'Cerrar inscripciones'}</button></p>}
        {(k === 'anual' || k === 'nacional') && <p className="small"><strong>Asistirán ({ee.filter(x => x.status === 'asistira').length}):</strong> {ee.filter(x => x.status === 'asistira').map(x => aname(x.profile_id)).join(', ') || '—'}{ee.some(x => x.status === 'no_asistira') ? ` · No asistirán: ${ee.filter(x => x.status === 'no_asistira').map(x => aname(x.profile_id)).join(', ')}` : ''}</p>}
        </div>; })}</div> : null)}
      {!list.length && <p>Aún no hay torneos registrados.</p>}
    </section>
  </>;
}

function Grupos({ db, notify, groups, players, reload }) {
  const [f, setF] = useState({ name: '', level: '', schedule: '' });
  async function add(e) { e.preventDefault(); const r = await db.from('academy_groups').insert(f); notify(r.error ? r.error.message : 'Grupo creado.'); if (!r.error) { setF({ name: '', level: '', schedule: '' }); reload(); } }
  async function edit(g, field) { const v = window.prompt(field === 'schedule' ? 'Horario del grupo' : 'Nivel / bola', g[field] || ''); if (v === null) return; const r = await db.from('academy_groups').update({ [field]: v }).eq('id', g.id); notify(r.error ? r.error.message : 'Grupo actualizado.'); reload(); }
  return <div className="cols">
    <section className="panel"><h2>Grupos</h2>{groups.map(g => <div className="entry" key={g.id}><strong>{g.name}</strong><p>{g.level || 'Nivel por definir'} · {g.schedule || 'Horario por definir'} · {players.filter(p => p.group_id === g.id).length} jugadores</p><div className="actions"><button className="textbtn" onClick={() => edit(g, 'level')}>Editar nivel</button><button className="textbtn" onClick={() => edit(g, 'schedule')}>Editar horario</button></div></div>)}</section>
    <section className="panel"><h2>Nuevo grupo</h2><form onSubmit={add}>
      <label>Nombre<input required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Ej. Pre competencia" /></label>
      <label>Nivel / bola<input value={f.level} onChange={e => setF({ ...f, level: e.target.value })} placeholder="Ej. Bola verde" /></label>
      <label>Horario<input value={f.schedule} onChange={e => setF({ ...f, schedule: e.target.value })} placeholder="Ej. Mar y Jue 17:00–18:30" /></label>
      <button className="primary">Crear grupo</button></form></section>
  </div>;
}

// Vista del alumno: su ficha, evaluaciones, asistencia y torneos (solo si el coach vinculó su cuenta).
export function MiProgreso({ db, session, profile }) {
  const [data, setData] = useState(null), [groups, setGroups] = useState([]);
  const cats = useCategories(db);
  useEffect(() => {
    if (!session) return;
    db.from('academy_groups').select('*').then(({ data: g }) => setGroups(g || []));
    (async () => {
      const p = await db.from('academy_players').select('*').eq('profile_id', session.id);
      if (p.error || !p.data?.length) { setData({ players: [] }); return; }
      const ids = p.data.map(x => x.id);
      const [e, a, r, t, m] = await Promise.all([
        db.from('academy_evaluations').select('*').in('player_id', ids).order('eval_date', { ascending: false }),
        db.from('academy_attendance').select('*').in('player_id', ids),
        db.from('academy_tournament_results').select('*,academy_tournaments(name,start_date)').in('player_id', ids),
        db.from('academy_tournaments').select('*').gte('start_date', today()).order('start_date').limit(5),
        db.from('academy_marks').select('*').in('player_id', ids).order('mark_date'),
      ]);
      setData({ players: p.data, evals: e.data || [], att: a.data || [], res: r.data || [], next: t.data || [], marks: m.data || [] });
    })();
  }, [session?.id]);
  if (!session || !data) return null;
  const catName = c => c ? (cats.find(x => x.code === c)?.name || c) : null;
  // Sin ficha vinculada: tarjeta básica del perfil con lo que el alumno registró.
  if (!data.players.length) return profile ? <section className="panel" style={{ marginTop: 24 }}>
    <span className="eyebrow">MI PERFIL</span><h2>{profile.full_name || 'Mi perfil'}</h2>
    <div className="profgrid">{[['Categoría', catName(profile.category) || 'Por asignar'], ['Grupo', 'Por asignar'], ['Horario', 'Por asignar'], ['Nivel', profile.tennis_level || '—']].map(([k, v]) => <div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
    <p className="small">Sebastián te asignará tu grupo y horario. Cuando lo haga, aquí verás también tus evaluaciones, asistencia y avance.</p>
  </section> : null;
  return <>{data.players.map(p => {
    const g = groups.find(x => x.id === p.group_id);
    const ev = data.evals.filter(x => x.player_id === p.id), t = ev.find(x => x.kind === 'tecnica'), f = ev.find(x => x.kind === 'fisica');
    const at = data.att.filter(x => x.player_id === p.id), pres = at.filter(x => x.present).length;
    return <section className="panel" key={p.id} style={{ marginTop: 24 }}>
      <span className="eyebrow">MI PERFIL Y PROGRESO</span><h2>{p.full_name}</h2>
      <div className="profgrid">{[['Categoría', catName(p.category || profile?.category) || 'Por asignar'], ['Grupo', g?.name || 'Por asignar'], ['Horario', g?.schedule || 'Por definir'], ['Nivel / bola', g?.level || profile?.tennis_level || '—']].map(([k, v]) => <div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
      <div className="cards stats">{[['Técnica', t ? score100(t.scores) + '/100' : '—'], ['Físico', f ? score100(f.scores) + '/100' : '—'], ['Asistencia', at.length ? Math.round(pres / at.length * 100) + '%' : '—']].map(([l, n]) => <article className="panel" key={l}><div className="price">{n}</div><p>{l}</p></article>)}</div>
      <div className="cols">{[[t, TECH, 'Técnica'], [f, PHYS, 'Físico']].map(([e, items, h]) => <div key={h}><h3>{h}{e ? ` · ${fmt(e.eval_date)}` : ''}</h3>{e ? <>{items.map(i => <div key={i} className="barrow"><span>{i}</span><Bar value={e.scores[i] || 0} /><span>{e.scores[i] || '—'}</span></div>)}{e.comments && <p><em>{e.comments}</em></p>}</> : <p>Sin evaluación todavía.</p>}</div>)}</div>
      {p.levels && Object.keys(p.levels).length > 0 && <><h3>Mis niveles</h3><p className="small">{TECH.filter(k => p.levels[k]).map(k => <span key={k} className="chip">{k}: <strong>{LEVELS[lvl(p, k) - 1]}</strong></span>)}</p></>}
      {(() => { const mk = data.marks.filter(x => x.player_id === p.id), ts = [...new Set(mk.map(x => x.test))]; return ts.length ? <><h3>Mis marcas</h3>{ts.map(t => <MarkCard key={t} rows={mk.filter(x => x.test === t)} />)}</> : null; })()}
      {data.res.filter(x => x.player_id === p.id).length > 0 && <><h3>Mis torneos</h3>{data.res.filter(x => x.player_id === p.id).map(x => <p key={x.id} className="small">{x.academy_tournaments?.name} · {x.round_reached || '—'} · {x.wins}G–{x.losses}P</p>)}</>}
      <PaquetesAlumno db={db} player={p} />
      <Logros att={at} evals={ev} res={data.res.filter(x => x.player_id === p.id)} score={score100} />
      <VideosAlumno db={db} player={p} />
      {data.next.length > 0 && <><h3>Próximos torneos</h3>{data.next.map(x => <p key={x.id} className="small">{fmt(x.start_date)} · {x.name}{x.location ? ' · ' + x.location : ''}</p>)}</>}
    </section>;
  })}</>;
}
