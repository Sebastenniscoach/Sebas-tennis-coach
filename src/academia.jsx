// Módulo Academia: gestión deportiva para el coach y "Mi progreso" para el alumno.
// Requiere ejecutar supabase/academia_2026-12.sql. Si las tablas no existen, se muestra un aviso.
import React, { useEffect, useMemo, useState } from 'react';

export const TECH = ['Saque', 'Derecha', 'Revés', 'Volea', 'Smash', 'Juego de pies', 'Táctica'];
export const PHYS = ['Velocidad', 'Resistencia', 'Agilidad', 'Coordinación', 'Fuerza', 'Flexibilidad'];
const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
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
  lines.push('\n— Sebas Tennis Coach');
  return `https://wa.me/${phoneDigits(p.phone)}?text=${encodeURIComponent(lines.filter(Boolean).join('\n'))}`;
}

export function Academia({ db, notify }) {
  const [sub, setSub] = useState('Jugadores');
  const [ready, setReady] = useState(null); // null = cargando, false = faltan tablas
  const [groups, setGroups] = useState([]), [players, setPlayers] = useState([]), [accounts, setAccounts] = useState([]);
  const [sel, setSel] = useState(null);

  async function loadBase() {
    const [g, p, a] = await Promise.all([
      db.from('academy_groups').select('*').order('id'),
      db.from('academy_players').select('*').eq('active', true).order('full_name'),
      db.from('profiles').select('id,full_name,tennis_level').order('full_name'),
    ]);
    if (missing(g.error) || missing(p.error)) { setReady(false); return; }
    if (g.error || p.error) notify('Error al cargar la academia: ' + (g.error || p.error).message);
    setGroups(g.data || []); setPlayers(p.data || []); setAccounts(a.data || []); setReady(true);
  }
  useEffect(() => { loadBase(); }, []);

  if (ready === null) return <section className="panel"><p>Cargando academia…</p></section>;
  if (ready === false) return <section className="panel"><h2>Activa el módulo Academia</h2><p>Para usar fichas de jugadores, asistencia, evaluaciones, plan semanal y torneos, ejecuta una vez el archivo <strong>supabase/academia_2026-12.sql</strong> en Supabase → SQL Editor y recarga esta página.</p></section>;

  const groupName = id => groups.find(g => g.id === id)?.name;
  const birthdays = players.map(p => ({ p, d: daysToBirthday(p.birth_date) })).filter(x => x.d !== null && x.d <= 7).sort((a, b) => a.d - b.d);

  return <>
    {birthdays.length > 0 && <section className="panel bday"><strong>🎂 Cumpleaños esta semana</strong>{birthdays.map(({ p, d }) => <p key={p.id}>{p.full_name} · {d === 0 ? '¡hoy!' : `en ${d} día${d > 1 ? 's' : ''}`} · cumple {age(p.birth_date) + (d === 0 ? 0 : 1)} años {p.phone && <a className="mini" href={`https://wa.me/${phoneDigits(p.phone)}?text=${encodeURIComponent(`🎾🎂 ¡Feliz cumpleaños, ${p.full_name.split(' ')[0]}! Te desea Sebas Tennis Coach.`)}`} target="_blank" rel="noopener noreferrer">Felicitar</a>}</p>)}</section>}
    <div className="subtabs">{['Jugadores', 'Asistencia', 'Ranking', 'Plan semanal', 'Torneos', 'Grupos'].map(t => <button key={t} className={sub === t ? 'selected' : ''} onClick={() => { setSub(t); setSel(null); }}>{t}</button>)}</div>
    {sub === 'Jugadores' && (sel
      ? <Ficha db={db} notify={notify} player={sel} groups={groups} accounts={accounts} groupName={groupName} back={() => { setSel(null); loadBase(); }} />
      : <Jugadores players={players} groups={groups} groupName={groupName} open={setSel} db={db} notify={notify} reload={loadBase} />)}
    {sub === 'Asistencia' && <Asistencia db={db} notify={notify} players={players} groups={groups} />}
    {sub === 'Ranking' && <Ranking db={db} players={players} groups={groups} open={p => { setSel(p); setSub('Jugadores'); }} />}
    {sub === 'Plan semanal' && <Plan db={db} notify={notify} groups={groups} groupName={groupName} />}
    {sub === 'Torneos' && <Torneos db={db} notify={notify} players={players} />}
    {sub === 'Grupos' && <Grupos db={db} notify={notify} groups={groups} players={players} reload={loadBase} />}
  </>;
}

function Jugadores({ players, groups, groupName, open, db, notify, reload }) {
  const [q, setQ] = useState(''), [g, setG] = useState(''), [adding, setAdding] = useState(false);
  const [f, setF] = useState({ full_name: '', birth_date: '', phone: '', guardian_name: '', group_id: '' });
  const list = players.filter(p => (!g || String(p.group_id) === g) && p.full_name.toLowerCase().includes(q.toLowerCase()));
  async function add(e) {
    e.preventDefault();
    const r = await db.from('academy_players').insert({ ...f, birth_date: f.birth_date || null, group_id: f.group_id ? Number(f.group_id) : null });
    notify(r.error ? 'No se pudo registrar: ' + r.error.message : 'Jugador registrado.');
    if (!r.error) { setF({ full_name: '', birth_date: '', phone: '', guardian_name: '', group_id: '' }); setAdding(false); reload(); }
  }
  return <section className="panel">
    <div className="rowhead"><h2>Jugadores ({players.length})</h2><button className="primary" onClick={() => setAdding(!adding)}>{adding ? 'Cerrar' : '+ Registrar jugador'}</button></div>
    {adding && <form onSubmit={add} className="grid2">
      <label>Nombre completo<input required value={f.full_name} onChange={e => setF({ ...f, full_name: e.target.value })} /></label>
      <label>Fecha de nacimiento<input type="date" value={f.birth_date} onChange={e => setF({ ...f, birth_date: e.target.value })} /></label>
      <label>Teléfono (WhatsApp)<input type="tel" inputMode="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} placeholder="10 dígitos" /></label>
      <label>Madre, padre o tutor<input value={f.guardian_name} onChange={e => setF({ ...f, guardian_name: e.target.value })} /></label>
      <label>Grupo<select value={f.group_id} onChange={e => setF({ ...f, group_id: e.target.value })}><option value="">Sin grupo</option>{groups.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <button className="primary">Guardar jugador</button>
    </form>}
    <div className="grid2"><label>Buscar<input value={q} onChange={e => setQ(e.target.value)} placeholder="Nombre del jugador" /></label>
      <label>Grupo<select value={g} onChange={e => setG(e.target.value)}><option value="">Todos</option>{groups.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label></div>
    {list.length ? list.map(p => <button key={p.id} className="entry rowbtn" onClick={() => open(p)}>
      <strong>{p.full_name}</strong><span>{[age(p.birth_date) !== null && `${age(p.birth_date)} años`, groupName(p.group_id), p.guardian_name && `Tutor: ${p.guardian_name}`].filter(Boolean).join(' · ')}</span><span aria-hidden="true">›</span>
    </button>) : <p>No hay jugadores {q || g ? 'con ese filtro' : 'registrados todavía'}.</p>}
  </section>;
}

function Ficha({ db, notify, player, groups, accounts, groupName, back }) {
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
      <p>{[age(p.birth_date) !== null && `${age(p.birth_date)} años`, groupName(p.group_id), p.guardian_name && `Tutor: ${p.guardian_name}`, p.phone && `Tel. ${p.phone}`].filter(Boolean).join(' · ')}</p>
      <p><strong>Técnica {lastT ? score100(lastT.scores) : '—'}/100 · Físico {lastF ? score100(lastF.scores) : '—'}/100 · Asistencia {attSum.total ? Math.round(attSum.present / attSum.total * 100) + '%' : '—'}</strong></p>
      {p.phone && <a href={waReport(p, groupName(p.group_id), lastT, lastF, attSum)} target="_blank" rel="noopener noreferrer">📲 Enviar reporte por WhatsApp</a>}
    </div></div>
    <div className="subtabs">{['Datos', 'Reporte técnico', 'Reporte físico', 'Asistencia', 'Torneos'].map(t => <button key={t} className={tab === t ? 'selected' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
    {tab === 'Datos' && <form onSubmit={save} className="grid2">
      <label>Nombre completo<input required value={p.full_name} onChange={e => setP({ ...p, full_name: e.target.value })} /></label>
      <label>Fecha de nacimiento<input type="date" value={p.birth_date || ''} onChange={e => setP({ ...p, birth_date: e.target.value })} /></label>
      <label>Género<select value={p.gender || ''} onChange={e => setP({ ...p, gender: e.target.value })}><option value="">—</option><option>Femenino</option><option>Masculino</option></select></label>
      <label>Teléfono (WhatsApp)<input type="tel" value={p.phone || ''} onChange={e => setP({ ...p, phone: e.target.value })} /></label>
      <label>Madre, padre o tutor<input value={p.guardian_name || ''} onChange={e => setP({ ...p, guardian_name: e.target.value })} /></label>
      <label>Grupo<select value={p.group_id || ''} onChange={e => setP({ ...p, group_id: e.target.value })}><option value="">Sin grupo</option>{groups.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label>Cuenta en la app (para que vea su progreso)<select value={p.profile_id || ''} onChange={e => setP({ ...p, profile_id: e.target.value })}><option value="">Sin vincular</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.full_name || 'Sin nombre'} {a.tennis_level ? `· ${a.tennis_level}` : ''}</option>)}</select></label>
      <label>Notas<input value={p.notes || ''} onChange={e => setP({ ...p, notes: e.target.value })} /></label>
      <div className="actions"><button className="primary">Guardar cambios</button><button type="button" className="outline" onClick={archive}>Dar de baja</button></div>
    </form>}
    {tab === 'Reporte técnico' && <Evaluar db={db} notify={notify} player={p} kind="tecnica" items={TECH} history={evals.filter(x => x.kind === 'tecnica')} reload={load} />}
    {tab === 'Reporte físico' && <Evaluar db={db} notify={notify} player={p} kind="fisica" items={PHYS} history={evals.filter(x => x.kind === 'fisica')} reload={load} />}
    {tab === 'Asistencia' && (att.length ? <table className="tbl"><thead><tr><th>Fecha</th><th>Tipo</th><th>Estado</th></tr></thead><tbody>{att.map(a => <tr key={a.id}><td>{fmt(a.session_date)}</td><td>{a.kind === 'fisico' ? 'Físico' : 'Tenis'}</td><td>{a.present ? 'Asistió' : 'Faltó'}</td></tr>)}</tbody></table> : <p>Sin registros de asistencia.</p>)}
    {tab === 'Torneos' && (res.length ? res.map(r => <div className="entry" key={r.id}><strong>{r.academy_tournaments?.name}</strong><p>{fmt(r.academy_tournaments?.start_date)} · {r.round_reached || '—'} · {r.wins}G–{r.losses}P{r.comments ? ' · ' + r.comments : ''}</p></div>) : <p>Sin torneos registrados.</p>)}
  </section>;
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
  const [g, setG] = useState(groups[0] ? String(groups[0].id) : ''), [date, setDate] = useState(today()), [kind, setKind] = useState('tenis'), [marks, setMarks] = useState({});
  const list = players.filter(p => String(p.group_id) === g);
  useEffect(() => {
    if (!list.length) { setMarks({}); return; }
    db.from('academy_attendance').select('player_id,present').eq('session_date', date).eq('kind', kind).in('player_id', list.map(p => p.id))
      .then(({ data }) => setMarks(Object.fromEntries((data || []).map(x => [x.player_id, x.present]))));
  }, [g, date, kind, players.length]);
  async function save() {
    const rows = list.map(p => ({ player_id: p.id, session_date: date, kind, present: !!marks[p.id] }));
    const r = await db.from('academy_attendance').upsert(rows, { onConflict: 'player_id,session_date,kind' });
    notify(r.error ? 'No se pudo guardar la lista: ' + r.error.message : `Lista guardada: ${rows.filter(x => x.present).length}/${rows.length} presentes.`);
  }
  return <section className="panel">
    <h2>Pasar lista</h2>
    <div className="grid3"><label>Grupo<select value={g} onChange={e => setG(e.target.value)}>{groups.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label>Fecha<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      <label>Sesión<select value={kind} onChange={e => setKind(e.target.value)}><option value="tenis">Tenis</option><option value="fisico">Físico</option></select></label></div>
    {list.length ? <>{list.map(p => <label key={p.id} className="check"><input type="checkbox" checked={!!marks[p.id]} onChange={e => setMarks({ ...marks, [p.id]: e.target.checked })} />{p.full_name}</label>)}
      <div className="actions"><button className="outline" onClick={() => setMarks(Object.fromEntries(list.map(p => [p.id, true])))}>Marcar todos</button><button className="primary" onClick={save}>Guardar lista</button></div></>
      : <p>No hay jugadores en este grupo.</p>}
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

function Plan({ db, notify, groups, groupName }) {
  const [week, setWeek] = useState(monday()), [rows, setRows] = useState([]), [f, setF] = useState({ day: 1, group_id: '', focus: '', details: '' });
  const load = () => db.from('academy_weekly_plan').select('*').eq('week_start', week).order('day').then(({ data }) => setRows(data || []));
  useEffect(() => { load(); }, [week]);
  async function add(e) {
    e.preventDefault();
    const r = await db.from('academy_weekly_plan').insert({ ...f, week_start: week, day: Number(f.day), group_id: f.group_id ? Number(f.group_id) : null });
    notify(r.error ? r.error.message : 'Sesión agregada al plan.'); if (!r.error) { setF({ ...f, focus: '', details: '' }); load(); }
  }
  async function del(id) { if (!window.confirm('¿Quitar esta sesión del plan?')) return; const r = await db.from('academy_weekly_plan').delete().eq('id', id); notify(r.error ? r.error.message : 'Sesión quitada.'); load(); }
  async function copyPrev() {
    const prev = addDays(week, -7);
    const { data, error } = await db.from('academy_weekly_plan').select('day,group_id,focus,details').eq('week_start', prev);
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
      <label>Ejercicios / detalles<input value={f.details} onChange={e => setF({ ...f, details: e.target.value })} placeholder="Calentamiento, drills, partido…" /></label>
      <div className="actions"><button className="primary">Agregar al plan</button><button type="button" className="outline" onClick={copyPrev}>Copiar semana anterior</button></div>
    </form>
    <div className="cards">{DAYS.map((d, i) => { const r = rows.filter(x => x.day === i + 1); return r.length ? <article className="panel" key={d}><span className="eyebrow">{d} · {fmt(addDays(week, i))}</span>{r.map(x => <div key={x.id} className="entry"><strong>{x.focus}</strong><p>{groupName(x.group_id) || 'Todos los grupos'}{x.details ? ' · ' + x.details : ''}</p><button className="textbtn" onClick={() => del(x.id)}>Quitar</button></div>)}</article> : null; })}</div>
    {!rows.length && <p>Esta semana aún no tiene sesiones planeadas.</p>}
  </section>;
}

function Torneos({ db, notify, players }) {
  const [list, setList] = useState([]), [res, setRes] = useState([]), [f, setF] = useState({ name: '', start_date: today(), end_date: '', location: '', category: '' }), [r, setR] = useState({ tournament_id: '', player_id: '', round_reached: '', wins: 0, losses: 0, comments: '' });
  const load = async () => { const [t, x] = await Promise.all([db.from('academy_tournaments').select('*').order('start_date', { ascending: false }), db.from('academy_tournament_results').select('*')]); setList(t.data || []); setRes(x.data || []); };
  useEffect(() => { load(); }, []);
  const stats = useMemo(() => { const w = res.reduce((a, b) => a + (b.wins || 0), 0), l = res.reduce((a, b) => a + (b.losses || 0), 0); return { w, l, pct: w + l ? Math.round(w / (w + l) * 100) : 0, titles: res.filter(x => x.round_reached === 'Campeón').length }; }, [res]);
  async function addT(e) { e.preventDefault(); const x = await db.from('academy_tournaments').insert({ ...f, end_date: f.end_date || null }); notify(x.error ? x.error.message : 'Torneo agregado al calendario.'); if (!x.error) { setF({ ...f, name: '', location: '', category: '' }); load(); } }
  async function addR(e) { e.preventDefault(); const x = await db.from('academy_tournament_results').insert({ ...r, tournament_id: Number(r.tournament_id), player_id: Number(r.player_id), wins: Number(r.wins), losses: Number(r.losses) }); notify(x.error ? x.error.message : 'Resultado registrado.'); if (!x.error) { setR({ ...r, player_id: '', round_reached: '', wins: 0, losses: 0, comments: '' }); load(); } }
  const pname = id => players.find(p => p.id === id)?.full_name || 'Jugador';
  const upcoming = list.filter(t => (t.end_date || t.start_date) >= today()), past = list.filter(t => (t.end_date || t.start_date) < today());
  return <>
    <div className="cards stats">{[[list.length, 'Torneos'], [stats.w + stats.l, 'Partidos'], [stats.pct + '%', `Victorias (${stats.w}G · ${stats.l}P)`], [stats.titles, 'Títulos']].map(([n, l]) => <article className="panel" key={l}><div className="price">{n}</div><p>{l}</p></article>)}</div>
    <div className="cols">
      <section className="panel"><h2>Nuevo torneo</h2><form onSubmit={addT}>
        <label>Nombre<input required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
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
      {[['Próximos', upcoming], ['Anteriores', past]].map(([h, arr]) => arr.length ? <div key={h}><h3>{h}</h3>{arr.map(t => { const rr = res.filter(x => x.tournament_id === t.id); return <div className="entry" key={t.id}><strong>{t.name}</strong><p>{fmt(t.start_date)}{t.end_date && t.end_date !== t.start_date ? ' – ' + fmt(t.end_date) : ''}{t.location ? ' · ' + t.location : ''}{t.category ? ' · ' + t.category : ''}</p>{rr.map(x => <p key={x.id} className="small">• {pname(x.player_id)}: {x.round_reached || '—'} · {x.wins}G–{x.losses}P</p>)}</div>; })}</div> : null)}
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
export function MiProgreso({ db, session }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!session) return;
    (async () => {
      const p = await db.from('academy_players').select('*').eq('profile_id', session.id);
      if (p.error || !p.data?.length) { setData({ players: [] }); return; }
      const ids = p.data.map(x => x.id);
      const [e, a, r, t] = await Promise.all([
        db.from('academy_evaluations').select('*').in('player_id', ids).order('eval_date', { ascending: false }),
        db.from('academy_attendance').select('*').in('player_id', ids),
        db.from('academy_tournament_results').select('*,academy_tournaments(name,start_date)').in('player_id', ids),
        db.from('academy_tournaments').select('*').gte('start_date', today()).order('start_date').limit(5),
      ]);
      setData({ players: p.data, evals: e.data || [], att: a.data || [], res: r.data || [], next: t.data || [] });
    })();
  }, [session?.id]);
  if (!session || !data || !data.players.length) return null;
  return <>{data.players.map(p => {
    const ev = data.evals.filter(x => x.player_id === p.id), t = ev.find(x => x.kind === 'tecnica'), f = ev.find(x => x.kind === 'fisica');
    const at = data.att.filter(x => x.player_id === p.id), pres = at.filter(x => x.present).length;
    return <section className="panel" key={p.id} style={{ marginTop: 24 }}>
      <span className="eyebrow">MI PROGRESO</span><h2>{p.full_name}</h2>
      <div className="cards stats">{[['Técnica', t ? score100(t.scores) + '/100' : '—'], ['Físico', f ? score100(f.scores) + '/100' : '—'], ['Asistencia', at.length ? Math.round(pres / at.length * 100) + '%' : '—']].map(([l, n]) => <article className="panel" key={l}><div className="price">{n}</div><p>{l}</p></article>)}</div>
      <div className="cols">{[[t, TECH, 'Técnica'], [f, PHYS, 'Físico']].map(([e, items, h]) => <div key={h}><h3>{h}{e ? ` · ${fmt(e.eval_date)}` : ''}</h3>{e ? <>{items.map(i => <div key={i} className="barrow"><span>{i}</span><Bar value={e.scores[i] || 0} /><span>{e.scores[i] || '—'}</span></div>)}{e.comments && <p><em>{e.comments}</em></p>}</> : <p>Sin evaluación todavía.</p>}</div>)}</div>
      {data.res.filter(x => x.player_id === p.id).length > 0 && <><h3>Mis torneos</h3>{data.res.filter(x => x.player_id === p.id).map(x => <p key={x.id} className="small">{x.academy_tournaments?.name} · {x.round_reached || '—'} · {x.wins}G–{x.losses}P</p>)}</>}
      {data.next.length > 0 && <><h3>Próximos torneos</h3>{data.next.map(x => <p key={x.id} className="small">{fmt(x.start_date)} · {x.name}{x.location ? ' · ' + x.location : ''}</p>)}</>}
    </section>;
  })}</>;
}
