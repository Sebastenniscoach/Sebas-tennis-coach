import React, { useEffect, useState } from 'react';

// Mejoras v4: paquetes y pagos, videos, logros, lista de espera, recordatorios, encuesta y privacidad.
export const WA_OFICIAL = '524272438914';
const fmt = d => d ? new Date(String(d).length <= 10 ? d + 'T12:00:00' : d).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const money = n => n == null || n === '' ? '—' : Number(n).toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const waLink = (phone, text) => { const d = String(phone || '').replace(/\D/g, ''); const n = d.length === 10 ? '52' + d : d; return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null; };
const METODOS = { transferencia: 'Transferencia', efectivo: 'Efectivo', en_linea: 'En línea', otro: 'Otro' };
const faltaTabla = e => e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === 'PGRST202' || /does not exist|schema cache/i.test(e.message || ''));
const AVISO_SQL = <p className="small">Esta sección se activa al ejecutar en Supabase el archivo <strong>mejoras_v4_2026-12.sql</strong>.</p>;

// ---------- Paquetes y pagos (coach) ----------
export function PaquetesCoach({ db, notify, player }) {
  const [rows, setRows] = useState(null), [pays, setPays] = useState([]), [falta, setFalta] = useState(false);
  const [f, setF] = useState({ name: 'Paquete 8 clases', classes_total: 8, start_date: hoy(), end_date: '', price_mxn: '' });
  const [pg, setPg] = useState({ amount_mxn: '', paid_on: hoy(), method: 'transferencia', package_id: '', concept: '' });
  async function load() {
    const [b, p] = await Promise.all([db.rpc('package_balance', { p_player: player.id }), db.from('academy_payments').select('*').eq('player_id', player.id).order('paid_on', { ascending: false })]);
    if (faltaTabla(b.error) || faltaTabla(p.error)) { setFalta(true); setRows([]); return; }
    setRows(b.data || []); setPays(p.data || []);
  }
  useEffect(() => { load(); }, [player.id]);
  async function addPkg(e) {
    e.preventDefault();
    const r = await db.from('academy_packages').insert({ player_id: player.id, name: f.name, classes_total: Number(f.classes_total), start_date: f.start_date, end_date: f.end_date || null, price_mxn: f.price_mxn === '' ? null : Number(f.price_mxn) });
    notify(r.error ? 'No se pudo guardar: ' + r.error.message : 'Paquete agregado.'); if (!r.error) load();
  }
  async function toggle(k) { const r = await db.from('academy_packages').update({ active: !k.active }).eq('id', k.package_id); notify(r.error ? r.error.message : k.active ? 'Paquete cerrado.' : 'Paquete reactivado.'); load(); }
  async function addPay(e) {
    e.preventDefault();
    if (!(Number(pg.amount_mxn) > 0)) { notify('Escribe el monto del pago.'); return; }
    const r = await db.from('academy_payments').insert({ player_id: player.id, amount_mxn: Number(pg.amount_mxn), paid_on: pg.paid_on, method: pg.method, package_id: pg.package_id ? Number(pg.package_id) : null, concept: pg.concept || null });
    notify(r.error ? 'No se pudo guardar: ' + r.error.message : 'Pago registrado.'); if (!r.error) { setPg({ ...pg, amount_mxn: '', concept: '' }); load(); }
  }
  async function delPay(x) { if (!window.confirm(`¿Borrar el pago de ${money(x.amount_mxn)} del ${fmt(x.paid_on)}?`)) return; const r = await db.from('academy_payments').delete().eq('id', x.id); notify(r.error ? r.error.message : 'Pago borrado.'); load(); }
  if (rows === null) return <p>Cargando…</p>;
  if (falta) return AVISO_SQL;
  return <div>
    <h3>Paquetes</h3>
    {rows.length ? <div className="pk-grid">{rows.map(k => <PaqueteCard key={k.package_id} k={k} extra={<button className="textbtn" onClick={() => toggle(k)}>{k.active ? 'Cerrar paquete' : 'Reactivar'}</button>} />)}</div> : <p>Sin paquetes. Agrega el primero abajo.</p>}
    <form onSubmit={addPkg} className="grid2">
      <label>Nombre del paquete<input required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
      <label>Número de clases<input required type="number" min="1" max="500" value={f.classes_total} onChange={e => setF({ ...f, classes_total: e.target.value })} /></label>
      <label>Inicia<input required type="date" value={f.start_date} onChange={e => setF({ ...f, start_date: e.target.value })} /></label>
      <label>Vence (opcional)<input type="date" value={f.end_date} onChange={e => setF({ ...f, end_date: e.target.value })} /></label>
      <label>Precio (opcional)<input type="number" min="0" step="1" value={f.price_mxn} onChange={e => setF({ ...f, price_mxn: e.target.value })} placeholder="Ej. 1800" /></label>
      <div className="actions"><button className="primary">Agregar paquete</button></div>
    </form>
    <p className="small">Se descuenta una clase cada vez que el alumno aparece como presente en Asistencia (tenis) o tiene una reserva confirmada que ya pasó, entre las fechas del paquete.</p>
    <h3>Pagos</h3>
    {pays.length ? <div style={{ overflowX: 'auto' }}><table className="tbl"><thead><tr><th>Fecha</th><th>Monto</th><th>Forma</th><th>Concepto</th><th></th></tr></thead><tbody>{pays.map(x => <tr key={x.id}><td>{fmt(x.paid_on)}</td><td>{money(x.amount_mxn)}</td><td>{METODOS[x.method] || x.method}</td><td>{x.concept || rows.find(k => k.package_id === x.package_id)?.name || '—'}</td><td><button className="textbtn" onClick={() => delPay(x)}>Borrar</button></td></tr>)}</tbody></table></div> : <p>Sin pagos registrados.</p>}
    <form onSubmit={addPay} className="grid2">
      <label>Monto (MXN)<input required type="number" min="1" step="1" value={pg.amount_mxn} onChange={e => setPg({ ...pg, amount_mxn: e.target.value })} /></label>
      <label>Fecha<input required type="date" value={pg.paid_on} onChange={e => setPg({ ...pg, paid_on: e.target.value })} /></label>
      <label>Forma de pago<select value={pg.method} onChange={e => setPg({ ...pg, method: e.target.value })}>{Object.entries(METODOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Paquete<select value={pg.package_id} onChange={e => setPg({ ...pg, package_id: e.target.value })}><option value="">Ninguno</option>{rows.map(k => <option key={k.package_id} value={k.package_id}>{k.name} · {fmt(k.start_date)}</option>)}</select></label>
      <label>Concepto (opcional)<input value={pg.concept} onChange={e => setPg({ ...pg, concept: e.target.value })} placeholder="Ej. Clínica de diciembre" /></label>
      <div className="actions"><button className="primary">Registrar pago</button></div>
    </form>
  </div>;
}

function PaqueteCard({ k, extra }) {
  const pct = Math.min(100, Math.round(k.used / k.classes_total * 100)), vencido = k.end_date && k.end_date < hoy();
  const debe = k.price_mxn != null ? Number(k.price_mxn) - Number(k.paid || 0) : null;
  return <article className={'pk' + (k.active ? '' : ' off')}>
    <strong>{k.name}</strong>
    <div className="pk-num"><b>{k.remaining}</b> de {k.classes_total} clases disponibles</div>
    <div className="pk-bar"><i style={{ width: pct + '%' }} /></div>
    <p className="small">Desde {fmt(k.start_date)}{k.end_date ? ` · vence ${fmt(k.end_date)}` : ''}{!k.active ? ' · cerrado' : vencido ? ' · vencido' : ''}</p>
    {k.active && k.remaining <= 1 && <p className="pk-alert">{k.remaining === 0 ? 'Paquete agotado: es momento de renovar.' : 'Queda 1 clase: pronto hay que renovar.'}</p>}
    {debe != null && <p className="small">{debe > 0 ? <span className="pk-debe">Pago pendiente: {money(debe)}</span> : 'Pagado ✓'}</p>}
    {extra}
  </article>;
}

// ---------- Paquetes y pagos (alumno) ----------
export function PaquetesAlumno({ db, player }) {
  const [rows, setRows] = useState([]), [pays, setPays] = useState([]);
  useEffect(() => { (async () => {
    const [b, p] = await Promise.all([db.rpc('package_balance', { p_player: player.id }), db.from('academy_payments').select('*').eq('player_id', player.id).order('paid_on', { ascending: false }).limit(12)]);
    setRows(b.error ? [] : (b.data || []).filter(k => k.active)); setPays(p.error ? [] : p.data || []);
  })(); }, [player.id]);
  if (!rows.length && !pays.length) return null;
  return <>{rows.length > 0 && <><h3>Mis clases</h3><div className="pk-grid">{rows.map(k => <PaqueteCard key={k.package_id} k={k} />)}</div></>}
    {pays.length > 0 && <><h3>Mis pagos</h3><table className="tbl"><thead><tr><th>Fecha</th><th>Monto</th><th>Forma</th></tr></thead><tbody>{pays.map(x => <tr key={x.id}><td>{fmt(x.paid_on)}</td><td>{money(x.amount_mxn)}</td><td>{METODOS[x.method] || x.method}</td></tr>)}</tbody></table></>}</>;
}

// ---------- Videos de corrección ----------
// Muestra el video dentro de la app: archivos subidos, YouTube o Google Drive; otro link se abre aparte.
function embedDe(url) {
  const u = String(url || '');
  const yt = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{6,})/);
  if (yt) return { tipo: 'iframe', src: 'https://www.youtube.com/embed/' + yt[1] };
  const dr = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (dr) return { tipo: 'iframe', src: 'https://drive.google.com/file/d/' + dr[1] + '/preview' };
  if (/\.(mp4|mov|webm|3gp)(\?|$)/i.test(u) || /\/storage\/v1\/object\/public\/videos\//.test(u)) return { tipo: 'video', src: u };
  return null;
}
function Reproductor({ v }) {
  const e = embedDe(v.url);
  if (!e) return <a href={v.url} target="_blank" rel="noopener noreferrer">Ver video ↗</a>;
  return e.tipo === 'video' ? <video src={e.src} controls playsInline preload="metadata" /> : <iframe src={e.src} title={v.title} allow="encrypted-media; picture-in-picture" allowFullScreen />;
}
export function VideosCoach({ db, notify, player }) {
  const [rows, setRows] = useState(null), [falta, setFalta] = useState(false), [f, setF] = useState({ title: '', url: '', comment: '' }), [file, setFile] = useState(null), [subiendo, setSubiendo] = useState(false);
  async function load() { const r = await db.from('academy_videos').select('*').eq('player_id', player.id).order('created_at', { ascending: false }); if (faltaTabla(r.error)) { setFalta(true); setRows([]); return; } setRows(r.data || []); }
  useEffect(() => { load(); }, [player.id]);
  async function add(e) {
    e.preventDefault();
    let url = f.url.trim();
    if (file) {
      if (file.size > 50 * 1024 * 1024) { notify('El video pesa más de 50 MB. Grábalo más corto (unos 30 segundos) o súbelo a YouTube y pega el link.'); return; }
      setSubiendo(true);
      const ext = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4';
      const path = `jugador-${player.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const up = await db.storage.from('videos').upload(path, file, { contentType: file.type || 'video/mp4', upsert: false });
      setSubiendo(false);
      if (up.error) { notify(/bucket|not found/i.test(up.error.message) ? 'Primero ejecuta el SQL 6-mejoras_v8 en Supabase (crea el espacio para videos).' : 'No se pudo subir: ' + up.error.message); return; }
      url = db.storage.from('videos').getPublicUrl(path).data.publicUrl;
    } else if (!/^https:\/\//i.test(url)) { notify('Elige un video del celular o pega un link que empiece con https://'); return; }
    const r = await db.from('academy_videos').insert({ player_id: player.id, title: f.title, url, comment: f.comment || null });
    notify(r.error ? 'No se pudo guardar: ' + r.error.message : 'Video agregado. El alumno ya lo ve en su perfil.'); if (!r.error) { setF({ title: '', url: '', comment: '' }); setFile(null); load(); }
  }
  async function del(v) {
    if (!window.confirm(`¿Quitar el video "${v.title}"?`)) return;
    const r = await db.from('academy_videos').delete().eq('id', v.id);
    const m = String(v.url).match(/\/storage\/v1\/object\/public\/videos\/(.+)$/);
    if (!r.error && m) await db.storage.from('videos').remove([decodeURIComponent(m[1])]);
    notify(r.error ? r.error.message : 'Video quitado.'); load();
  }
  if (rows === null) return <p>Cargando…</p>;
  if (falta) return AVISO_SQL;
  return <div>
    <p className="small">Graba el golpe con el celular y súbelo aquí (máximo 50 MB, unos 30 a 60 segundos). También puedes pegar un link de YouTube o Google Drive.</p>
    <form onSubmit={add} className="grid2">
      <label>Título<input required value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder="Ej. Saque · 5 de diciembre" /></label>
      <label>Video del celular<input type="file" accept="video/*" onChange={e => setFile(e.target.files?.[0] || null)} /></label>
      {!file && <label>…o link del video<input type="url" value={f.url} onChange={e => setF({ ...f, url: e.target.value })} placeholder="https://youtu.be/…" /></label>}
      <label>Corrección o comentario<input value={f.comment} onChange={e => setF({ ...f, comment: e.target.value })} placeholder="Ej. Lanza la pelota más adelante" /></label>
      <div className="actions"><button className="primary" disabled={subiendo}>{subiendo ? 'Subiendo video…' : 'Agregar video'}</button></div>
    </form>
    {rows.length ? rows.map(v => <div className="entry" key={v.id}><strong>🎬 {v.title}</strong><p>{fmt(v.created_at)}{v.comment ? ' · ' + v.comment : ''}</p><div className="actions"><a href={v.url} target="_blank" rel="noopener noreferrer">Ver video ↗</a><button className="textbtn" onClick={() => del(v)}>Quitar</button></div></div>) : <p>Sin videos todavía.</p>}
  </div>;
}
export function VideosAlumno({ db, player }) {
  const [rows, setRows] = useState([]), [ver, setVer] = useState(null), [cmp, setCmp] = useState([]);
  useEffect(() => { db.from('academy_videos').select('*').eq('player_id', player.id).order('created_at', { ascending: false }).then(r => setRows(r.error ? [] : r.data || [])); }, [player.id]);
  if (!rows.length) return null;
  const toggle = id => setCmp(c => c.includes(id) ? c.filter(x => x !== id) : [...c, id].slice(-2));
  const par = cmp.map(id => rows.find(v => v.id === id)).filter(Boolean).sort((a, b) => a.created_at < b.created_at ? -1 : 1);
  return <><h3>Videos de corrección</h3>
    {rows.length > 1 && <p className="small">Marca dos videos con “Comparar” para verlos lado a lado y ver cuánto has mejorado.</p>}
    {par.length === 2 && <div className="vidgrid">{par.map(v => <div key={v.id}><Reproductor v={v} /><p className="small"><strong>{v.title}</strong> · {fmt(v.created_at)}</p></div>)}</div>}
    {rows.map(v => <div className="entry" key={v.id}><strong>🎬 {v.title}</strong><p>{fmt(v.created_at)}{v.comment ? ' · ' + v.comment : ''}</p>
      {ver === v.id && <div className="vidone"><Reproductor v={v} /></div>}
      <div className="actions"><button className="textbtn" onClick={() => setVer(ver === v.id ? null : v.id)}>{ver === v.id ? 'Cerrar' : '▶ Ver aquí'}</button>{rows.length > 1 && <label className="check small"><input type="checkbox" checked={cmp.includes(v.id)} onChange={() => toggle(v.id)} /> Comparar</label>}</div></div>)}
  </>;
}

// ---------- Logros ----------
export function Logros({ att, evals, res, score }) {
  const pres = att.filter(a => a.present && a.kind !== 'fisico').map(a => a.session_date).sort();
  const todas = [...att].sort((a, b) => a.session_date < b.session_date ? -1 : 1);
  let racha = 0, max = 0; for (const a of todas) { racha = a.present ? racha + 1 : 0; max = Math.max(max, racha); }
  const tec = evals.filter(e => e.kind === 'tecnica').sort((a, b) => a.eval_date < b.eval_date ? -1 : 1);
  const mejoro = tec.length >= 2 && score(tec[tec.length - 1].scores) > score(tec[tec.length - 2].scores);
  const L = [
    ['🎾', 'Primera clase', 'Asiste a tu primera clase', pres.length >= 1],
    ['🔟', '10 clases', 'Asiste a 10 clases', pres.length >= 10],
    ['🏅', '25 clases', 'Asiste a 25 clases', pres.length >= 25],
    ['👑', '50 clases', 'Asiste a 50 clases', pres.length >= 50],
    ['🔥', 'Racha de 5', '5 clases seguidas sin faltar', max >= 5],
    ['📈', 'Voy mejorando', 'Sube tu calificación técnica', mejoro],
    ['⭐', 'Técnica 80+', 'Obtén 80/100 o más en técnica', tec.some(e => score(e.scores) >= 80)],
    ['🏟️', 'Primer torneo', 'Juega tu primer torneo', res.length >= 1],
    ['🥇', 'Primera victoria', 'Gana un partido en torneo', res.some(r => r.wins > 0)],
  ];
  const n = L.filter(x => x[3]).length;
  return <><h3>Mis logros · {n} de {L.length}</h3><div className="lg-grid">{L.map(([e, t, d, ok]) => <div key={t} className={'lg' + (ok ? ' ok' : '')} title={d}><span>{e}</span><strong>{t}</strong><small>{ok ? '¡Conseguido!' : d}</small></div>)}</div></>;
}

// ---------- Lista de espera (alumno) ----------
export function useUsage(db) {
  const [u, setU] = useState({});
  const load = async () => { if (!db) return; const r = await db.rpc('slot_usage'); if (!r.error) setU(Object.fromEntries((r.data || []).map(x => [String(x.availability_id), x.used]))); };
  useEffect(() => { load(); }, []);
  return [u, load];
}
export function useWaitlist(db, session) {
  const [w, setW] = useState([]);
  const load = async () => { if (!db || !session) { setW([]); return; } const r = await db.from('waitlist').select('*').eq('player_id', session.id); setW(r.error ? [] : r.data || []); };
  useEffect(() => { load(); }, [session?.id]);
  return [w, load];
}
export function WaitButton({ db, session, slotId, waits, reload, notify, goLogin }) {
  const en = waits.find(x => String(x.availability_id) === String(slotId));
  if (!session) return <button className="outline" onClick={goLogin}>Cupo lleno · Entrar para lista de espera</button>;
  return en ? <button className="outline" onClick={async () => { const r = await db.from('waitlist').delete().eq('id', en.id); notify(r.error ? r.error.message : 'Saliste de la lista de espera.'); reload(); }}>En lista de espera · Salir</button>
    : <button className="outline" onClick={async () => { const r = await db.from('waitlist').insert({ availability_id: slotId }); notify(r.error ? (faltaTabla(r.error) ? 'La lista de espera aún no está activa.' : r.error.message) : 'Listo: estás en lista de espera. Si se libera un lugar, Sebastián te avisará por WhatsApp.'); reload(); }}>Cupo lleno · Unirme a lista de espera</button>;
}

// ---------- Panel del coach: lista de espera, recordatorios y opiniones ----------
export function CoachExtras({ db, slots, bookings, profiles, service, when }) {
  const [wait, setWait] = useState([]), [fb, setFb] = useState([]);
  useEffect(() => { (async () => {
    const [w, f] = await Promise.all([db.from('waitlist').select('*').order('created_at'), db.from('class_feedback').select('*').order('created_at', { ascending: false }).limit(30)]);
    setWait(w.error ? [] : w.data || []); setFb(f.error ? [] : f.data || []);
  })(); }, [slots.length, bookings.length]);
  const prof = id => profiles.find(p => p.id === id);
  const now = new Date(), en48 = new Date(now.getTime() + 48 * 3600e3);
  const proximas = bookings.filter(b => b.status === 'confirmed').map(b => ({ b, s: slots.find(s => String(s.id) === String(b.availability_id)) })).filter(x => x.s && new Date(x.s.starts_at) > now && new Date(x.s.starts_at) < en48).sort((a, z) => a.s.starts_at < z.s.starts_at ? -1 : 1);
  const conEspera = slots.map(s => ({ s, l: wait.filter(w => String(w.availability_id) === String(s.id)) })).filter(x => x.l.length);
  const reciente = fb.filter(x => new Date(x.created_at) > new Date(Date.now() - 30 * 864e5));
  const prom = reciente.length ? (reciente.reduce((a, x) => a + x.rating, 0) / reciente.length).toFixed(1) : null;
  return <div className="cols" style={{ marginTop: 24 }}>
    <section className="panel"><h2>📲 Recordatorios (próximas 48 h)</h2>
      {proximas.length ? proximas.map(({ b, s }) => { const p = prof(b.player_id), link = waLink(p?.phone, `Hola ${p?.full_name?.split(' ')[0] || ''}, te recuerdo tu clase de ${service(s.service_id)?.name || 'tenis'} el ${when(s.starts_at)} en ${s.location || 'la cancha'}. ¡Te espero! — Sebastián, SEBT Tennis Coach`); return <div className="entry" key={b.id}><strong>{p?.full_name || 'Alumno'}</strong><p>{when(s.starts_at)} · {s.location || ''}</p>{link ? <a href={link} target="_blank" rel="noopener noreferrer">Enviar recordatorio por WhatsApp ↗</a> : <p className="small">Sin celular registrado.</p>}</div>; }) : <p>No hay clases confirmadas en las próximas 48 horas.</p>}
      <h2 style={{ marginTop: 22 }}>⏳ Lista de espera</h2>
      {conEspera.length ? conEspera.map(({ s, l }) => <div className="entry" key={s.id}><strong>{service(s.service_id)?.name || 'Clase'} · {when(s.starts_at)}</strong>{l.map((w, i) => { const p = prof(w.player_id), link = waLink(p?.phone, `Hola ${p?.full_name?.split(' ')[0] || ''}, se liberó un lugar en ${service(s.service_id)?.name || 'la clase'} del ${when(s.starts_at)}. Si lo quieres, solicítalo en la app SEBT: https://sebas-tennis-coach.vercel.app`); return <p key={w.id}>{i + 1}. {p?.full_name || 'Alumno'} {link ? <a href={link} target="_blank" rel="noopener noreferrer">Avisar por WhatsApp ↗</a> : '· sin celular'}</p>; })}</div>) : <p>Nadie está en lista de espera.</p>}
    </section>
    <section className="panel"><h2>⭐ Opiniones de clases</h2>
      {prom ? <p><strong className="price">{prom} / 5</strong> promedio de {reciente.length} opinión{reciente.length === 1 ? '' : 'es'} en los últimos 30 días.</p> : <p>Aún no hay opiniones de los últimos 30 días.</p>}
      {fb.slice(0, 10).map(x => <div className="entry" key={x.id}><strong>{'★'.repeat(x.rating)}{'☆'.repeat(5 - x.rating)} · {prof(x.user_id)?.full_name || 'Alumno'}</strong><p>{fmt(x.class_date)}{x.comment ? ' · ' + x.comment : ''}</p></div>)}
    </section>
  </div>;
}

// ---------- Encuesta rápida (alumno) ----------
export function Encuesta({ db, session, notify }) {
  const [ya, setYa] = useState(null), [r, setR] = useState(0), [c, setC] = useState(''), [err, setErr] = useState('');
  useEffect(() => { if (!session) return; db.from('class_feedback').select('id').eq('user_id', session.id).eq('class_date', hoy()).then(x => setYa(x.error ? true : (x.data || []).length > 0)); }, [session?.id]);
  if (!session || ya !== false) return null;
  async function enviar() {
    if (!r) { setErr('Elige de 1 a 5 estrellas.'); return; }
    const x = await db.from('class_feedback').insert({ rating: r, comment: c.trim() || null, class_date: hoy() });
    if (x.error) { notify(x.error.message); return; }
    setYa(true); notify('¡Gracias por tu opinión!');
  }
  return <section className="panel enc"><h3>¿Cómo estuvo tu clase de hoy?</h3>
    <div className="stars" role="radiogroup" aria-label="Calificación">{[1, 2, 3, 4, 5].map(n => <button key={n} type="button" role="radio" aria-checked={r === n} aria-label={n + ' estrellas'} className={n <= r ? 'on' : ''} onClick={() => { setR(n); setErr(''); }}>★</button>)}</div>
    <input value={c} maxLength={500} onChange={e => setC(e.target.value)} placeholder="Comentario opcional" aria-label="Comentario" />
    {err && <p className="tv-err">{err}</p>}
    <div className="actions"><button className="primary" onClick={enviar}>Enviar</button><button className="textbtn" onClick={() => setYa(true)}>Hoy no tuve clase</button></div>
  </section>;
}

// ---------- Aviso de privacidad ----------
export function Privacidad() {
  return <section className="panel priv">
    <span className="eyebrow">AVISO DE PRIVACIDAD</span><h1>Aviso de privacidad</h1>
    <p className="small">Última actualización: 6 de diciembre de 2026.</p>
    <p><strong>SEBT Tennis Coach</strong> (Sebastián Suárez, entrenador de tenis en México) es responsable del uso de los datos personales que se registran en esta aplicación.</p>
    <h3>Datos que recabamos</h3>
    <p>Nombre, correo electrónico, celular, edad o fecha de nacimiento, género, nombre de la madre, padre o tutor, número de membresía del club, experiencia en tenis, condiciones médicas o lesiones que tú nos compartas, asistencia, evaluaciones deportivas, resultados de torneos, pagos registrados, videos de corrección y récords de los retos.</p>
    <h3>Para qué los usamos</h3>
    <p>Para agendar y confirmar clases, organizar grupos y torneos, dar seguimiento al avance deportivo, cuidar la salud del alumno durante el entrenamiento, llevar el control de paquetes y pagos, y comunicarnos contigo por WhatsApp o correo. No vendemos ni compartimos tus datos con terceros para publicidad.</p>
    <h3>Menores de edad</h3>
    <p>Las cuentas de menores deben crearse con el conocimiento de su madre, padre o tutor. En los récords públicos solo se muestra el nombre y la inicial del apellido.</p>
    <h3>Dónde se guardan</h3>
    <p>Los datos se guardan en servicios en la nube (Supabase y Vercel) con acceso restringido: cada alumno solo ve su propia información y únicamente el equipo de coaches ve la de todos.</p>
    <h3>Tus derechos y eliminación de cuenta</h3>
    <p>Puedes pedir en cualquier momento ver, corregir o borrar tus datos, o eliminar tu cuenta, escribiendo por WhatsApp al +52 427 243 8914. Atenderemos tu solicitud en un plazo máximo de 20 días hábiles.</p>
    <p><a className="btn" href={waLink(WA_OFICIAL, 'Hola, quiero solicitar la eliminación de mi cuenta y mis datos de la app SEBT Tennis Coach. Mi correo es: ')} target="_blank" rel="noopener noreferrer">Solicitar eliminar mi cuenta</a></p>
    <h3>Cambios a este aviso</h3>
    <p>Cualquier cambio se publicará en esta misma sección de la app.</p>
  </section>;
}

// ---------- Servicios y precios (coach) ----------
export function ServiciosAdmin({ db, notify, onChange }) {
  const [list, setList] = useState(null), [f, setF] = useState({ name: '', price_mxn: '', duration_minutes: 60, capacity: 1, description: '' });
  async function load() {
    let r = await db.from('services').select('*').order('id');
    setList(r.error ? [] : r.data || []);
  }
  useEffect(() => { load(); }, []);
  const set = (i, k, v) => { const l = [...list]; l[i] = { ...l[i], [k]: v }; setList(l); };
  const limpio = s => ({ name: s.name.trim(), price_mxn: Number(s.price_mxn) || 0, duration_minutes: Number(s.duration_minutes) || 60, capacity: Math.max(1, Number(s.capacity) || 1), ...(s.description !== undefined ? { description: s.description || null } : {}) });
  async function save(s) {
    if (!s.name.trim()) { notify('Escribe el nombre del servicio.'); return; }
    let r = await db.from('services').update({ ...limpio(s), active: s.active !== false }).eq('id', s.id);
    if (r.error && /description/.test(r.error.message || '')) { const { description, ...x } = limpio(s); r = await db.from('services').update({ ...x, active: s.active !== false }).eq('id', s.id); }
    notify(r.error ? 'No se pudo guardar: ' + r.error.message : `${s.name} guardado.`); if (!r.error) { load(); onChange?.(); }
  }
  async function add(e) {
    e.preventDefault();
    let r = await db.from('services').insert({ ...limpio(f), active: true });
    if (r.error && /description/.test(r.error.message || '')) { const { description, ...x } = limpio(f); r = await db.from('services').insert({ ...x, active: true }); }
    notify(r.error ? 'No se pudo agregar: ' + r.error.message + (/row-level|policy/i.test(r.error.message) ? ' (ejecuta mejoras_v6 en Supabase)' : '') : 'Servicio agregado.');
    if (!r.error) { setF({ name: '', price_mxn: '', duration_minutes: 60, capacity: 1, description: '' }); load(); onChange?.(); }
  }
  async function toggle(s) { const r = await db.from('services').update({ active: !s.active }).eq('id', s.id); notify(r.error ? r.error.message : s.active ? `${s.name} oculto: ya no aparece en Reservar.` : `${s.name} visible otra vez.`); load(); onChange?.(); }
  if (list === null) return <section className="panel"><p>Cargando servicios…</p></section>;
  return <section className="panel" style={{ marginTop: 24 }}><h2>🏷️ Servicios y precios</h2>
    <p className="small">Aquí cambias el tipo de clase, el precio, la duración y cuántos alumnos caben por horario. Los cambios se ven al momento en la pestaña Reservar. Un servicio oculto no se borra: conserva sus reservas.</p>
    {list.map((s, i) => <div className={'entry' + (s.active === false ? ' svc-off' : '')} key={s.id}>
      <div className="grid2">
        <label>Tipo de clase<input value={s.name || ''} onChange={e => set(i, 'name', e.target.value)} /></label>
        <label>Precio (MXN)<input type="number" min="0" step="1" value={s.price_mxn ?? ''} onChange={e => set(i, 'price_mxn', e.target.value)} /></label>
        <label>Duración (minutos)<input type="number" min="15" step="5" value={s.duration_minutes ?? 60} onChange={e => set(i, 'duration_minutes', e.target.value)} /></label>
        <label>Alumnos por horario<input type="number" min="1" max="50" value={s.capacity ?? 1} onChange={e => set(i, 'capacity', e.target.value)} /></label>
      </div>
      {'description' in s && <label>Descripción (opcional)<input value={s.description || ''} onChange={e => set(i, 'description', e.target.value)} placeholder="Ej. Incluye pelotas y raqueta de préstamo" /></label>}
      <div className="actions"><button className="primary" onClick={() => save(list[i])}>Guardar</button><button className="outline" onClick={() => toggle(s)}>{s.active === false ? 'Mostrar en Reservar' : 'Ocultar'}</button>{s.active === false && <span className="small">Oculto</span>}</div>
    </div>)}
    <h3>Agregar un tipo de clase</h3>
    <form onSubmit={add} className="grid2">
      <label>Tipo de clase<input required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Ej. Clínica de saque" /></label>
      <label>Precio (MXN)<input required type="number" min="0" step="1" value={f.price_mxn} onChange={e => setF({ ...f, price_mxn: e.target.value })} /></label>
      <label>Duración (minutos)<input type="number" min="15" step="5" value={f.duration_minutes} onChange={e => setF({ ...f, duration_minutes: e.target.value })} /></label>
      <label>Alumnos por horario<input type="number" min="1" max="50" value={f.capacity} onChange={e => setF({ ...f, capacity: e.target.value })} /></label>
      <label>Descripción (opcional)<input value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></label>
      <div className="actions"><button className="primary">Agregar servicio</button></div>
    </form>
  </section>;
}

// Calendario en el celular: el coach se suscribe una vez y sus clases aparecen solas en el calendario del teléfono.
export function CalendarioCoach({ db, notify }) {
  const [token, setToken] = useState(''), [busy, setBusy] = useState(false), [copied, setCopied] = useState(false);
  const host = typeof window !== 'undefined' ? window.location.host : 'sebas-tennis-coach.vercel.app';
  const https = token ? `https://${host}/api/calendario?k=${token}` : '';
  const webcal = token ? `webcal://${host}/api/calendario?k=${token}` : '';
  async function get(nuevo) {
    if (nuevo && !window.confirm('¿Cambiar el enlace del calendario?\n\nEl enlace anterior dejará de funcionar y tendrás que volver a agregar el calendario en el celular.')) return;
    setBusy(true);
    const r = await db.rpc('coach_calendar_token', { p_new: !!nuevo });
    setBusy(false);
    if (r.error) { notify(/coach_calendar_token|PGRST202/.test(r.error.message + r.error.code) ? 'Primero ejecuta el SQL 5-calendario en Supabase.' : 'No se pudo obtener el enlace: ' + r.error.message); return; }
    setToken(r.data); setCopied(false);
    if (nuevo) notify('Enlace nuevo creado. Vuelve a agregarlo en el celular.');
  }
  async function copy() {
    try { await navigator.clipboard.writeText(https); setCopied(true); } catch { window.prompt('Copia este enlace:', https); }
  }
  return <section className="panel" style={{ marginTop: 24 }}>
    <h2>📱 Clases en el calendario del celular</h2>
    <p className="small">Conecta una sola vez y tus clases reservadas aparecen solas en el calendario del teléfono y en su widget de la pantalla de inicio, con aviso 1 hora antes. Las pendientes salen con ⏳.</p>
    {!token ? <button className="primary" disabled={busy} onClick={() => get(false)}>Conectar mi calendario</button> : <>
      <div className="actions" style={{ flexWrap: 'wrap', gap: 8 }}>
        <a className="btn primary" href={webcal}>🍎 Agregar en iPhone</a>
        <button className="outline" onClick={copy}>{copied ? '✓ Enlace copiado' : '📋 Copiar enlace (Google / Android)'}</button>
      </div>
      <p className="small"><strong>iPhone:</strong> abre este panel en el iPhone, toca “Agregar en iPhone” y luego “Suscribirse”. En Ajustes → Calendario → Cuentas → Calendarios suscritos puedes poner que se actualice cada 15 minutos.</p>
      <p className="small"><strong>Android / Google:</strong> copia el enlace, abre calendar.google.com en la computadora → “Otros calendarios” (+) → “Desde URL” → pégalo → “Agregar calendario”. Google lo actualiza solo cada varias horas.</p>
      <p className="small">No compartas este enlace: muestra nombres y teléfonos de alumnos. Si se compartió por error, <button className="textbtn" disabled={busy} onClick={() => get(true)}>cambia el enlace</button>.</p>
    </>}
  </section>;
}
