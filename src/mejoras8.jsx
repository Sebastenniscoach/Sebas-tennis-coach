import React, { useEffect, useMemo, useState } from 'react';
import { useCategories } from './registro.jsx';

// SEBT · Mejoras v8: ingresos, créditos, familia, invita a un amigo, opiniones, diploma,
// calendario del alumno, pago con Mercado Pago y avisos en el celular.

const money = n => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(n || 0);
const TZ = 'America/Mexico_City';
const monthKey = d => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ }).slice(0, 7);
const monthName = k => { const [y, m] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('es-MX', { month: 'long', year: 'numeric', timeZone: 'UTC' }); };
const faltaSQL = e => e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === 'PGRST202' || e.code === '42703' || /does not exist|schema cache/i.test(e.message || ''));
export const AVISO_V8 = <p className="warnbox small">Para usar esto, primero ejecuta el archivo <strong>6-mejoras_v8</strong> en Supabase → SQL Editor.</p>;
export const WA_SEBAS = '524272438914';

// ---------- Política de cancelación ----------
export const HORAS_CANCELAR = 24;
export const horasPara = starts => (new Date(starts) - new Date()) / 3600000;

// ---------- Datos de reserva (familia y créditos) ----------
export function useFamilia(db, session) {
  const [fam, setFam] = useState([]), [credits, setCredits] = useState(0), [ok, setOk] = useState(true);
  async function reload() {
    if (!db || !session) { setFam([]); setCredits(0); return; }
    const [f, c] = await Promise.all([
      db.from('family_members').select('*').eq('parent_id', session.id).order('created_at'),
      db.from('class_credits').select('id').eq('user_id', session.id).is('used_at', null)
    ]);
    setOk(!faltaSQL(f.error));
    setFam(f.error ? [] : f.data || []);
    setCredits(c.error ? 0 : (c.data || []).length);
  }
  useEffect(() => { reload(); }, [session?.id]);
  return { fam, credits, ok, reload };
}

// Ventana para elegir para quién es la clase y si se usa un crédito.
export function ElegirReserva({ titulo, fam, credits, permitirCredito = true, onConfirm, onClose }) {
  const [who, setWho] = useState(''), [useCredit, setUseCredit] = useState(false);
  return <div className="modalback" onClick={onClose}>
    <div className="modalbox panel" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true">
      <h3>{titulo}</h3>
      {fam.length > 0 && <label>¿Para quién es la clase?
        <select value={who} onChange={e => setWho(e.target.value)}>
          <option value="">Para mí</option>
          {fam.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select></label>}
      {permitirCredito && credits > 0 && <label className="check"><input type="checkbox" checked={useCredit} onChange={e => setUseCredit(e.target.checked)} /> Usar 1 clase a favor (tienes {credits}). Ya queda pagada.</label>}
      <div className="actions" style={{ marginTop: 14 }}>
        <button className="primary" onClick={() => onConfirm(who ? Number(who) : null, useCredit)}>Enviar solicitud</button>
        <button className="outline" onClick={onClose}>Cancelar</button>
      </div>
    </div>
  </div>;
}

// ---------- Mi familia ----------
export function MiFamilia({ db, session, fam, ok, reload, notify }) {
  const [f, setF] = useState({ name: '', birth_year: '' }), [abierto, setAbierto] = useState(false);
  if (!session) return null;
  async function add(e) {
    e.preventDefault();
    const r = await db.from('family_members').insert({ name: f.name.trim(), birth_year: f.birth_year ? Number(f.birth_year) : null });
    notify(r.error ? 'No se pudo agregar: ' + r.error.message : `${f.name.trim()} se agregó a tu familia. Ya puedes reservar clases para él o ella.`);
    if (!r.error) { setF({ name: '', birth_year: '' }); reload(); }
  }
  async function del(m) {
    if (!window.confirm(`¿Quitar a ${m.name} de tu familia? Sus reservas anteriores se conservan.`)) return;
    const r = await db.from('family_members').delete().eq('id', m.id);
    notify(r.error ? r.error.message : 'Quitado.'); reload();
  }
  return <section className="panel" style={{ marginTop: 24 }}>
    <div className="rowhead"><h2>👨‍👩‍👧 Mi familia</h2><button className="textbtn" onClick={() => setAbierto(!abierto)}>{abierto ? 'Cerrar' : fam.length ? 'Administrar' : 'Agregar hijos'}</button></div>
    <p className="small">Con una sola cuenta puedes reservar clases para cada uno de tus hijos.{fam.length ? ' En tu familia: ' + fam.map(x => x.name).join(', ') + '.' : ''}</p>
    {abierto && (!ok ? AVISO_V8 : <>
      {fam.map(m => <div className="entry pickrow" key={m.id}><span style={{ flex: 1 }}>🎾 <strong>{m.name}</strong>{m.birth_year ? ` · nació en ${m.birth_year}` : ''}</span><button className="textbtn" onClick={() => del(m)}>Quitar</button></div>)}
      <form onSubmit={add} className="grid2">
        <label>Nombre del hijo o hija<input required minLength={2} maxLength={80} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Ej. Sofía López" /></label>
        <label>Año de nacimiento (opcional)<input type="number" min="1930" max="2100" value={f.birth_year} onChange={e => setF({ ...f, birth_year: e.target.value })} placeholder="2015" /></label>
        <div className="actions"><button className="primary">Agregar</button></div>
      </form>
    </>)}
  </section>;
}

// ---------- Clases a favor (créditos) ----------
export function CreditosAviso({ credits }) {
  return <p className="small creditbox">🎟️ {credits > 0 ? <><strong>Tienes {credits} clase{credits > 1 ? 's' : ''} a favor.</strong> Al solicitar una clase marca “Usar 1 clase a favor”. </> : null}
    Política: si cancelas una clase pagada con más de {HORAS_CANCELAR} horas de anticipación, te queda como clase a favor. Con menos tiempo ya no se puede cancelar desde la app.</p>;
}

// ---------- Agregar clase al calendario del alumno ----------
const icsStamp = d => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
export function CalendarioClase({ titulo, inicio, fin, lugar }) {
  if (!inicio) return null;
  const end = fin || new Date(new Date(inicio).getTime() + 3600e3).toISOString();
  const google = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('🎾 ' + titulo) +
    '&dates=' + icsStamp(inicio) + '/' + icsStamp(end) + '&location=' + encodeURIComponent(lugar || '') + '&details=' + encodeURIComponent('Clase con SEBT Tennis Coach');
  function ics() {
    const esc = s => String(s || '').replace(/[\\;,]/g, m => '\\' + m);
    const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SEBT//Clase//ES', 'BEGIN:VEVENT', 'UID:' + icsStamp(inicio) + '-' + Math.random().toString(36).slice(2) + '@sebt',
      'DTSTAMP:' + icsStamp(new Date()), 'DTSTART:' + icsStamp(inicio), 'DTEND:' + icsStamp(end), 'SUMMARY:' + esc('🎾 ' + titulo), 'LOCATION:' + esc(lugar),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Clase de tenis', 'TRIGGER:-PT60M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' }));
    a.download = 'clase-sebt.ics'; document.body.appendChild(a); a.click(); a.remove();
  }
  return <div className="calbtns"><button type="button" className="calbtn" onClick={ics}>📅 Calendario iPhone</button><a className="calbtn" href={google} target="_blank" rel="noopener noreferrer">📅 Google Calendar</a></div>;
}

// ---------- Pago en línea (Mercado Pago automático o link manual) ----------
let mpCache = null;
export function useMercadoPago() {
  const [on, setOn] = useState(mpCache);
  useEffect(() => {
    if (mpCache !== null) return;
    fetch('/api/mp-crear').then(r => r.ok ? r.json() : { enabled: false }).catch(() => ({ enabled: false }))
      .then(j => { mpCache = !!j.enabled; setOn(mpCache); });
  }, []);
  return !!on;
}
export function PagarBoton({ db, booking, servicio, mp, notify }) {
  const [busy, setBusy] = useState(false);
  if (!mp && !servicio?.payment_url) return <p className="small">Pago por transferencia: Sebastián te compartirá los datos.</p>;
  async function pagar() {
    if (!mp) { window.open(servicio.payment_url, '_blank', 'noopener'); return; }
    setBusy(true);
    const { data } = await db.auth.getSession();
    const r = await fetch('/api/mp-crear', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (data.session?.access_token || '') }, body: JSON.stringify({ booking_id: booking.id }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (j.url) { window.location.href = j.url; return; }
    if (servicio?.payment_url) { window.open(servicio.payment_url, '_blank', 'noopener'); return; }
    notify(j.error || 'No se pudo abrir el pago en línea. Intenta más tarde o paga por transferencia.');
  }
  return <button className="btn paybtn" disabled={busy} onClick={pagar}>{busy ? 'Abriendo pago…' : `💳 Pagar en línea · ${money(servicio?.price_mxn)}`}</button>;
}
export const etiquetaPago = b => !b.paid_at ? null : b.paid_method === 'credito' ? '✓ Pagada con clase a favor' : b.paid_method === 'en_linea' ? '✓ Pagada en línea' : '✓ Pagada';

// ---------- Avisos en el celular (notificaciones) ----------
const b64ToBytes = s => { const p = '='.repeat((4 - s.length % 4) % 4); const raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...raw].map(c => c.charCodeAt(0))); };
export function AvisosCelular({ db, session, notify }) {
  const [estado, setEstado] = useState('cargando');
  const soporta = typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const ios = typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent);
  const instalada = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone);
  useEffect(() => {
    if (!soporta) { setEstado('nosoporta'); return; }
    navigator.serviceWorker.getRegistration('/sw.js').then(reg => reg?.pushManager.getSubscription()).then(s => setEstado(s ? 'on' : 'off')).catch(() => setEstado('off'));
  }, []);
  if (!session) return null;
  async function activar() {
    try {
      const k = await fetch('/api/push-key').then(r => r.ok ? r.json() : {}).catch(() => ({}));
      if (!k.key) { notify('Los avisos todavía no están configurados en el servidor. Avísale a Sebastián.'); return; }
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { notify('No diste permiso de notificaciones. Puedes activarlo en los ajustes del celular.'); return; }
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(k.key) });
      const j = sub.toJSON();
      const r = await db.from('push_subscriptions').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_id: session.id });
      if (r.error) { notify(faltaSQL(r.error) ? 'Primero ejecuta el SQL 6-mejoras_v8 en Supabase.' : 'No se pudo activar: ' + r.error.message); return; }
      setEstado('on'); notify('¡Listo! Te avisaremos en el celular el día de tu clase.');
    } catch (e) { notify('No se pudieron activar los avisos en este celular: ' + (e.message || e)); }
  }
  async function desactivar() {
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    const sub = await reg?.pushManager.getSubscription();
    if (sub) { await db.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
    setEstado('off'); notify('Avisos desactivados en este celular.');
  }
  return <section className="panel" style={{ marginTop: 24 }}>
    <h2>🔔 Avisos de mis clases</h2>
    {estado === 'nosoporta' ? (ios && !instalada
      ? <p className="small">En iPhone primero agrega la app a tu pantalla de inicio: en Safari toca <strong>Compartir</strong> → <strong>Agregar a inicio</strong>. Ábrela desde ese ícono y vuelve aquí para activar los avisos.</p>
      : <p className="small">Este navegador no permite avisos. Prueba con Chrome o con la app agregada a la pantalla de inicio.</p>)
      : <>
        <p className="small">Recibe un aviso en el celular la mañana de cada clase con la hora y el lugar.</p>
        {estado === 'on' ? <div className="actions"><span className="eyebrow">✓ Avisos activados</span><button className="textbtn" onClick={desactivar}>Desactivar</button></div>
          : <button className="primary" disabled={estado === 'cargando'} onClick={activar}>Activar avisos en este celular</button>}
      </>}
  </section>;
}

// ---------- Invita a un amigo ----------
export const codigoDe = id => String(id || '').replace(/-/g, '').slice(0, 8);
export function guardarReferido() {
  try { const c = new URLSearchParams(location.search).get('ref'); if (c && /^[a-f0-9]{8}$/i.test(c)) localStorage.setItem('sebt_ref', c.toLowerCase()); } catch { }
}
export async function aplicarReferido(db, session) {
  try {
    const c = localStorage.getItem('sebt_ref');
    if (!c || !session || codigoDe(session.id) === c) return;
    const r = await db.rpc('claim_referral', { p_code: c });
    if (!r.error || !faltaSQL(r.error)) localStorage.removeItem('sebt_ref');
  } catch { }
}
export function InvitaAmigo({ db, session, notify }) {
  const [st, setSt] = useState(null);
  useEffect(() => { if (session) db.rpc('my_referrals').then(r => setSt(r.error ? null : (r.data || [])[0] || { invited: 0, qualified: 0 })); }, [session?.id]);
  if (!session) return null;
  const link = `${location.origin}/?ref=${codigoDe(session.id)}`;
  const msg = `¡Te invito a entrenar tenis con SEBT Tennis Coach! 🎾 Crea tu cuenta con este link y los dos ganamos 50 puntos cuando tomes tu primera clase: ${link}`;
  async function copiar() { try { await navigator.clipboard.writeText(link); notify('Link copiado.'); } catch { window.prompt('Copia tu link:', link); } }
  return <section className="panel" style={{ marginTop: 24 }}>
    <h2>🤝 Invita a un amigo</h2>
    <p className="small">Comparte tu link. Cuando tu amigo cree su cuenta y tome su primera clase, <strong>los dos ganan 50 puntos</strong> para canjear en Mi Zona SEBT.</p>
    <div className="actions">
      <a className="btn primary" href={'https://wa.me/?text=' + encodeURIComponent(msg)} target="_blank" rel="noopener noreferrer">Compartir por WhatsApp</a>
      <button className="outline" onClick={copiar}>Copiar mi link</button>
    </div>
    {st && <p className="small">Amigos invitados: <strong>{st.invited}</strong> · Ya tomaron clase: <strong>{st.qualified}</strong> (+{st.qualified * 50} puntos)</p>}
  </section>;
}

// ---------- Opiniones de papás ----------
const Estrellas = ({ n }) => <span className="starline" aria-label={`${n} de 5 estrellas`}>{'★'.repeat(n)}{'☆'.repeat(5 - n)}</span>;
export function OpinionesInicio({ db }) {
  const [rows, setRows] = useState([]);
  useEffect(() => { if (db) db.from('testimonials').select('id,author_name,relation,stars,body').eq('approved', true).order('created_at', { ascending: false }).limit(6).then(r => setRows(r.error ? [] : r.data || [])); }, []);
  if (!rows.length) return null;
  return <><section className="sectionhead"><span className="eyebrow">LO QUE DICEN LAS FAMILIAS</span><h2>Opiniones</h2></section>
    <div className="cards">{rows.map(t => <article className="panel" key={t.id}><Estrellas n={t.stars} /><p>“{t.body}”</p><p className="small"><strong>{t.author_name}</strong>{t.relation ? ' · ' + t.relation : ''}</p></article>)}</div></>;
}
export function OpinionForm({ db, session, profile, notify }) {
  const [f, setF] = useState(null), [mias, setMias] = useState([]);
  async function load() { const r = await db.from('testimonials').select('*').eq('user_id', session.id); setMias(r.error ? [] : r.data || []); }
  useEffect(() => { if (session) load(); }, [session?.id]);
  if (!session) return null;
  async function send(e) {
    e.preventDefault();
    const r = await db.from('testimonials').insert({ author_name: f.author_name.trim(), relation: f.relation.trim() || null, stars: f.stars, body: f.body.trim() });
    notify(r.error ? (faltaSQL(r.error) ? 'Primero ejecuta el SQL 6-mejoras_v8 en Supabase.' : 'No se pudo enviar: ' + r.error.message) : '¡Gracias! Sebastián la revisará antes de publicarla en Inicio.');
    if (!r.error) { setF(null); load(); }
  }
  return <section className="panel" style={{ marginTop: 24 }}>
    <h2>⭐ Tu opinión</h2>
    {mias.map(t => <p className="small" key={t.id}><Estrellas n={t.stars} /> “{t.body}” · {t.approved ? 'Publicada en Inicio' : 'En revisión'}</p>)}
    {!f ? <><p className="small">¿Te gustan las clases? Escribe unas palabras. Con tu permiso las mostramos en la página de Inicio.</p>
      <button className="outline" onClick={() => setF({ author_name: (profile?.full_name || '').trim(), relation: '', stars: 5, body: '' })}>Escribir mi opinión</button></>
      : <form onSubmit={send}>
        <div className="stars">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} className={'starbtn' + (n <= f.stars ? ' on' : '')} onClick={() => setF({ ...f, stars: n })} aria-label={n + ' estrellas'}>★</button>)}</div>
        <div className="grid2">
          <label>Tu nombre como aparecerá<input required minLength={2} maxLength={60} value={f.author_name} onChange={e => setF({ ...f, author_name: e.target.value })} /></label>
          <label>Relación (opcional)<input maxLength={60} value={f.relation} onChange={e => setF({ ...f, relation: e.target.value })} placeholder="Ej. Mamá de Sofía, alumno adulto" /></label>
        </div>
        <label>Tu opinión<textarea required minLength={10} maxLength={400} rows={3} value={f.body} onChange={e => setF({ ...f, body: e.target.value })} /></label>
        <p className="small">Al enviarla aceptas que se publique con el nombre que escribiste.</p>
        <div className="actions"><button className="primary">Enviar</button><button type="button" className="outline" onClick={() => setF(null)}>Cancelar</button></div>
      </form>}
  </section>;
}
export function OpinionesAdmin({ db, notify }) {
  const [rows, setRows] = useState(null), [falta, setFalta] = useState(false);
  async function load() { const r = await db.from('testimonials').select('*').order('created_at', { ascending: false }); if (faltaSQL(r.error)) { setFalta(true); setRows([]); return; } setRows(r.data || []); }
  useEffect(() => { load(); }, []);
  async function set(t, approved) { const r = await db.from('testimonials').update({ approved }).eq('id', t.id); notify(r.error ? r.error.message : approved ? 'Opinión publicada en Inicio.' : 'Opinión ocultada.'); load(); }
  async function del(t) { if (!window.confirm('¿Borrar esta opinión?')) return; const r = await db.from('testimonials').delete().eq('id', t.id); notify(r.error ? r.error.message : 'Borrada.'); load(); }
  return <section className="panel" style={{ marginTop: 24 }}>
    <h2>⭐ Opiniones de papás y alumnos</h2>
    {falta ? AVISO_V8 : rows === null ? <p>Cargando…</p> : !rows.length ? <p className="small">Todavía no hay opiniones. Los alumnos las escriben desde “Mis reservas”.</p> :
      rows.map(t => <div className="entry" key={t.id}><Estrellas n={t.stars} /> <strong>{t.author_name}</strong>{t.relation ? ' · ' + t.relation : ''} {t.approved ? <span className="chip">Publicada</span> : <span className="chip">Por revisar</span>}
        <p>“{t.body}”</p>
        <div className="actions">{t.approved ? <button className="outline" onClick={() => set(t, false)}>Ocultar</button> : <button className="primary" onClick={() => set(t, true)}>Publicar en Inicio</button>}<button className="textbtn" onClick={() => del(t)}>Borrar</button></div></div>)}
  </section>;
}

// ---------- Diploma de categoría ----------
function cargarImg(src) { return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
async function dibujarDiploma(nombre, cat) {
  const W = 1754, H = 1240, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), navy = '#102a52', gold = '#c99a2e', color = cat?.color || navy;
  g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, W, H);
  g.strokeStyle = navy; g.lineWidth = 26; g.strokeRect(40, 40, W - 80, H - 80);
  g.strokeStyle = gold; g.lineWidth = 5; g.strokeRect(84, 84, W - 168, H - 168);
  const logo = await cargarImg('/icon-512.png');
  if (logo) g.drawImage(logo, W / 2 - 110, 130, 220, 220);
  g.textAlign = 'center'; g.fillStyle = navy;
  g.font = '700 38px Georgia, serif'; g.fillText('SEBT TENNIS COACH', W / 2, 410);
  g.font = 'italic 700 120px Georgia, serif'; g.fillText('Diploma', W / 2, 545);
  g.font = '34px Georgia, serif'; g.fillStyle = '#4a5870'; g.fillText('Se otorga con orgullo a', W / 2, 625);
  let size = 92; g.font = `700 ${size}px Georgia, serif`;
  while (g.measureText(nombre).width > W - 360 && size > 40) { size -= 4; g.font = `700 ${size}px Georgia, serif`; }
  g.fillStyle = navy; g.fillText(nombre, W / 2, 735);
  g.strokeStyle = gold; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2 - 420, 765); g.lineTo(W / 2 + 420, 765); g.stroke();
  g.font = '34px Georgia, serif'; g.fillStyle = '#4a5870'; g.fillText('por su esfuerzo y dedicación al alcanzar la', W / 2, 835);
  g.fillStyle = color; g.font = '700 64px Georgia, serif'; g.fillText((cat?.name || 'Categoría').toUpperCase(), W / 2, 920);
  const hoy = new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });
  g.fillStyle = navy; g.font = '30px Georgia, serif';
  g.fillText(hoy, W / 2 - 400, 1065); g.fillText('Sebastián Suárez', W / 2 + 400, 1065);
  g.font = '24px Georgia, serif'; g.fillStyle = '#6b778c';
  g.fillText('Fecha', W / 2 - 400, 1102); g.fillText('Head coach · SEBT', W / 2 + 400, 1102);
  g.strokeStyle = '#9aa5b8'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(W / 2 - 560, 1022); g.lineTo(W / 2 - 240, 1022); g.moveTo(W / 2 + 240, 1022); g.lineTo(W / 2 + 560, 1022); g.stroke();
  return c;
}
export function Diplomas({ db, session, profile }) {
  const cats = useCategories(db), [players, setPlayers] = useState([]), [busy, setBusy] = useState(false);
  useEffect(() => { if (session) db.from('academy_players').select('*').eq('profile_id', session.id).then(r => setPlayers(r.error ? [] : r.data || [])); }, [session?.id]);
  const lista = useMemo(() => {
    const L = players.filter(p => p.category && p.full_name).map(p => ({ key: 'p' + p.id, nombre: p.full_name, code: p.category }));
    if (!L.length && profile?.category && profile?.full_name) L.push({ key: 'yo', nombre: profile.full_name, code: profile.category });
    return L.map(x => ({ ...x, cat: cats.find(c => c.code === x.code) })).filter(x => x.cat);
  }, [players, profile, cats]);
  if (!session || !lista.length) return null;
  async function bajar(x) {
    setBusy(true);
    const c = await dibujarDiploma(x.nombre, x.cat);
    c.toBlob(async blob => {
      setBusy(false);
      const file = new File([blob], `Diploma SEBT ${x.nombre}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Diploma SEBT' }); return; } catch { } }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    }, 'image/png');
  }
  return <section className="panel" style={{ marginTop: 24 }}>
    <h2>🎓 Diploma de categoría</h2>
    <p className="small">Descarga el diploma de tu categoría actual para imprimirlo o compartirlo. Cuando Sebastián te suba de categoría, aquí aparece el nuevo.</p>
    <div className="actions">{lista.map(x => <button key={x.key} className="outline" disabled={busy} onClick={() => bajar(x)}>🎓 {x.nombre} · {x.cat.name}</button>)}</div>
  </section>;
}

// ---------- Resumen de ingresos (Panel coach) ----------
export function IngresosCoach({ db, bookings, slotOf, service, nombre }) {
  const [pagos, setPagos] = useState([]), [mes, setMes] = useState(monthKey(new Date()));
  useEffect(() => { db.from('academy_payments').select('amount_mxn,paid_on,method').then(r => setPagos(r.error ? [] : r.data || [])); }, []);
  const datos = useMemo(() => {
    const M = {};
    const m = k => (M[k] ||= { clases: 0, cobradoClases: 0, porCobrar: 0, paquetes: 0, enLinea: 0, porServicio: {}, pendientes: [] });
    const ahora = new Date();
    for (const b of bookings) {
      if (b.status !== 'confirmed') continue;
      const s = slotOf(b.availability_id); if (!s?.starts_at) continue;
      const sv = service(s.service_id), precio = Number(sv?.price_mxn) || 0, x = m(monthKey(s.starts_at));
      if (new Date(s.starts_at) <= ahora) x.clases++;
      const nom = sv?.name || 'Clase';
      x.porServicio[nom] ||= { n: 0, total: 0 }; x.porServicio[nom].n++;
      if (b.paid_at) {
        const v = b.paid_method === 'credito' ? 0 : Number(b.paid_amount ?? precio) || 0;
        x.cobradoClases += v; x.porServicio[nom].total += v; if (b.paid_method === 'en_linea') x.enLinea += v;
      } else { x.porCobrar += precio; x.pendientes.push({ b, s, precio, nom }); }
    }
    for (const p of pagos) m(String(p.paid_on).slice(0, 7)).paquetes += Number(p.amount_mxn) || 0;
    return M;
  }, [bookings, pagos]);
  const meses = [...Array(6)].map((_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); return monthKey(d); });
  const x = datos[mes] || { clases: 0, cobradoClases: 0, porCobrar: 0, paquetes: 0, enLinea: 0, porServicio: {}, pendientes: [] };
  const max = Math.max(1, ...meses.map(k => (datos[k]?.cobradoClases || 0) + (datos[k]?.paquetes || 0)));
  const sinColumnas = bookings.length && !bookings.some(b => 'paid_at' in b);
  return <section className="panel" style={{ marginTop: 24 }}>
    <div className="rowhead"><h2>📊 Resumen de ingresos</h2>
      <select value={mes} onChange={e => setMes(e.target.value)} aria-label="Mes">{meses.map(k => <option key={k} value={k}>{monthName(k)}</option>)}</select></div>
    {sinColumnas ? AVISO_V8 : null}
    <div className="kpis">
      <div className="kpi"><span>Cobrado</span><strong>{money(x.cobradoClases + x.paquetes)}</strong><small>{money(x.cobradoClases)} en clases · {money(x.paquetes)} en paquetes</small></div>
      <div className="kpi"><span>Por cobrar</span><strong>{money(x.porCobrar)}</strong><small>{x.pendientes.length} clase(s) confirmadas sin pago</small></div>
      <div className="kpi"><span>Clases dadas</span><strong>{x.clases}</strong><small>confirmadas que ya pasaron</small></div>
      <div className="kpi"><span>Pagado en línea</span><strong>{money(x.enLinea)}</strong><small>con Mercado Pago</small></div>
    </div>
    <h3>Últimos 6 meses (cobrado)</h3>
    {meses.slice().reverse().map(k => { const t = (datos[k]?.cobradoClases || 0) + (datos[k]?.paquetes || 0); return <div className="barrow ingrow" key={k}><span className="small">{monthName(k)}</span><div className="bar"><div style={{ width: (t / max * 100) + '%', height: '100%', background: '#1c4580' }} /></div><span className="small">{money(t)}</span></div>; })}
    {Object.keys(x.porServicio).length > 0 && <><h3>Por servicio en {monthName(mes)}</h3>
      <table className="tbl"><thead><tr><th>Servicio</th><th>Clases</th><th>Cobrado</th></tr></thead><tbody>
        {Object.entries(x.porServicio).sort((a, b) => b[1].total - a[1].total).map(([n, v]) => <tr key={n}><td>{n}</td><td>{v.n}</td><td>{money(v.total)}</td></tr>)}
      </tbody></table></>}
    {x.pendientes.length > 0 && <><h3>Pendientes de cobro</h3>
      {x.pendientes.sort((a, b) => a.s.starts_at < b.s.starts_at ? -1 : 1).map(({ b, s, precio, nom }) => <p className="small" key={b.id}>• {nombre(b)} · {nom} · {new Date(s.starts_at).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', timeZone: TZ })} · {money(precio)}</p>)}
      <p className="small">Cuando te paguen, presiona <strong>Marcar pagada</strong> en la solicitud.</p></>}
    <p className="small">Las clases usan el precio actual de cada servicio. Las pagadas con “clase a favor” no se suman otra vez.</p>
  </section>;
}
