// Banco de ejercicios y armado de sesiones reutilizables (Panel coach → Academia → Ejercicios).
// Las fotos o dibujos de pista se guardan en la carpeta pública "news", dentro de ejercicios/.
import React, { useEffect, useState } from 'react';

const CATS = ['Calentamiento', 'Fondo', 'Saque', 'Resto', 'Red', 'Físico', 'Juego', 'Otro'];
const LVLS = ['Todos', 'Iniciación', 'Intermedio', 'Avanzado', 'Competencia'];

async function shrink(file, max = 1400) {
  try {
    const img = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return (await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82))) || file;
  } catch { return file; }
}

export function Ejercicios({ db, notify }) {
  const [view, setView] = useState('Banco'), [exs, setExs] = useState(null), [sessions, setSessions] = useState([]);
  const load = async () => {
    const [e, s] = await Promise.all([db.from('academy_exercises').select('*').order('category').order('name'), db.from('academy_sessions').select('*').order('created_at', { ascending: false })]);
    if (e.error) { setExs([]); notify('Para usar el banco de ejercicios ejecuta supabase/mejoras_entrena_2026-12.sql en Supabase.'); return; }
    setExs(e.data || []); setSessions(s.data || []);
  };
  useEffect(() => { load(); }, []);
  if (exs === null) return <section className="panel"><p>Cargando ejercicios…</p></section>;
  return <>
    <div className="subtabs">{['Banco', 'Armar sesión', 'Sesiones guardadas'].map(t => <button key={t} className={view === t ? 'selected' : ''} onClick={() => setView(t)}>{t}</button>)}</div>
    {view === 'Banco' && <Banco db={db} notify={notify} exs={exs} reload={load} />}
    {view === 'Armar sesión' && <Armar db={db} notify={notify} exs={exs} done={() => { load(); setView('Sesiones guardadas'); }} />}
    {view === 'Sesiones guardadas' && <Guardadas db={db} notify={notify} exs={exs} sessions={sessions} reload={load} />}
  </>;
}

function ExForm({ db, notify, initial, done, cancel }) {
  const blank = { name: '', category: 'Fondo', objective: '', level: 'Todos', duration_min: 10, players: '', description: '' };
  const [f, setF] = useState(initial || blank), [file, setFile] = useState(null), [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault(); setBusy(true);
    let image_url = f.image_url || null;
    if (file) {
      const path = `ejercicios/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
      const up = await db.storage.from('news').upload(path, await shrink(file), { contentType: 'image/jpeg' });
      if (up.error) { setBusy(false); notify('No se pudo subir la imagen: ' + up.error.message); return; }
      image_url = db.storage.from('news').getPublicUrl(path).data.publicUrl;
    }
    const { id, created_at, ...row } = f;
    const data = { ...row, image_url, duration_min: f.duration_min ? Number(f.duration_min) : null };
    const r = id ? await db.from('academy_exercises').update(data).eq('id', id) : await db.from('academy_exercises').insert(data);
    setBusy(false); notify(r.error ? 'No se pudo guardar: ' + r.error.message : id ? 'Ejercicio actualizado.' : 'Ejercicio agregado al banco.');
    if (!r.error) done();
  }
  return <form onSubmit={save} className="importbox">
    <label>Nombre<input required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Ej. Peloteo cruzado de derecha" /></label>
    <div className="grid3">
      <label>Tipo<select value={f.category || ''} onChange={e => setF({ ...f, category: e.target.value })}>{CATS.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Nivel<select value={f.level || ''} onChange={e => setF({ ...f, level: e.target.value })}>{LVLS.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Minutos<input type="number" min="1" max="120" value={f.duration_min || ''} onChange={e => setF({ ...f, duration_min: e.target.value })} /></label>
    </div>
    <div className="grid2">
      <label>Objetivo<input value={f.objective || ''} onChange={e => setF({ ...f, objective: e.target.value })} placeholder="Ej. Consistencia en diagonal" /></label>
      <label>Jugadores<input value={f.players || ''} onChange={e => setF({ ...f, players: e.target.value })} placeholder="Ej. 2-4" /></label>
    </div>
    <label>Cómo se hace<textarea rows="4" value={f.description || ''} onChange={e => setF({ ...f, description: e.target.value })} /></label>
    <label>Dibujo de pista o foto (opcional){f.image_url && <small> · ya tiene imagen; elige otra para reemplazarla</small>}<input type="file" accept="image/*" onChange={e => setFile(e.target.files?.[0] || null)} /></label>
    <div className="actions"><button className="primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar ejercicio'}</button>{cancel && <button type="button" className="outline" onClick={cancel}>Cancelar</button>}</div>
  </form>;
}

function ExCard({ e, children }) {
  return <article className="panel excard">
    {e.image_url && <img src={e.image_url} alt={`Dibujo: ${e.name}`} loading="lazy" decoding="async" />}
    <span className="eyebrow">{[e.category, e.level, e.duration_min && `${e.duration_min} min`, e.players && `${e.players} jug.`].filter(Boolean).join(' · ')}</span>
    <h3>{e.name}</h3>
    {e.objective && <p><strong>Objetivo:</strong> {e.objective}</p>}
    {e.description && <p className="small">{e.description}</p>}
    {children}
  </article>;
}

function Banco({ db, notify, exs, reload }) {
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [editing, setEditing] = useState(null);
  const list = exs.filter(e => (!cat || e.category === cat) && (e.name + ' ' + (e.objective || '')).toLowerCase().includes(q.toLowerCase()));
  async function del(e) { if (!window.confirm(`¿Borrar el ejercicio "${e.name}"?`)) return; const r = await db.from('academy_exercises').delete().eq('id', e.id); notify(r.error ? r.error.message : 'Ejercicio borrado.'); reload(); }
  return <section className="panel">
    <div className="rowhead"><h2>Banco de ejercicios ({exs.length})</h2><button className="primary" onClick={() => setEditing(editing ? null : {})}>{editing ? 'Cerrar' : '+ Nuevo ejercicio'}</button></div>
    {editing && <ExForm db={db} notify={notify} initial={editing.id ? editing : null} done={() => { setEditing(null); reload(); }} cancel={() => setEditing(null)} />}
    <div className="grid2"><label>Buscar<input value={q} onChange={e => setQ(e.target.value)} placeholder="Nombre u objetivo" /></label>
      <label>Tipo<select value={cat} onChange={e => setCat(e.target.value)}><option value="">Todos</option>{CATS.map(c => <option key={c}>{c}</option>)}</select></label></div>
    <div className="newsgrid">{list.map(e => <ExCard key={e.id} e={e}><div className="actions"><button className="textbtn" onClick={() => { setEditing(e); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Editar</button><button className="textbtn" onClick={() => del(e)}>Borrar</button></div></ExCard>)}</div>
    {!list.length && <p>No hay ejercicios {q || cat ? 'con ese filtro' : 'todavía'}.</p>}
  </section>;
}

function Armar({ db, notify, exs, done }) {
  const [title, setTitle] = useState(''), [focus, setFocus] = useState(''), [notes, setNotes] = useState(''), [picked, setPicked] = useState([]), [cat, setCat] = useState('');
  const total = picked.reduce((a, id) => a + (exs.find(e => e.id === id)?.duration_min || 0), 0);
  const move = (i, d) => { const p = [...picked]; const j = i + d; if (j < 0 || j >= p.length) return; [p[i], p[j]] = [p[j], p[i]]; setPicked(p); };
  async function save() {
    if (!title.trim() || !picked.length) { notify('Ponle un título y elige al menos un ejercicio.'); return; }
    const r = await db.from('academy_sessions').insert({ title: title.trim(), focus: focus.trim() || null, notes: notes.trim() || null, exercise_ids: picked });
    notify(r.error ? 'No se pudo guardar: ' + r.error.message : 'Sesión guardada. Ya la puedes elegir en el Plan semanal.');
    if (!r.error) done();
  }
  return <div className="cols">
    <section className="panel"><h2>1. Elige ejercicios</h2>
      <label>Tipo<select value={cat} onChange={e => setCat(e.target.value)}><option value="">Todos</option>{CATS.map(c => <option key={c}>{c}</option>)}</select></label>
      {exs.filter(e => !cat || e.category === cat).map(e => <div className="entry pickrow" key={e.id}><span><strong>{e.name}</strong><br /><small>{[e.category, e.level, e.duration_min && `${e.duration_min} min`].filter(Boolean).join(' · ')}</small></span><button className="outline" onClick={() => setPicked([...picked, e.id])}>+ Agregar</button></div>)}
    </section>
    <section className="panel"><h2>2. Tu sesión · {total} min</h2>
      <label>Título<input value={title} onChange={e => setTitle(e.target.value)} placeholder="Ej. Competencia · Saque y primer golpe" /></label>
      <label>Objetivo<input value={focus} onChange={e => setFocus(e.target.value)} placeholder="Ej. Ganar el punto con el primer golpe" /></label>
      {picked.length ? <ol className="exlist">{picked.map((id, i) => { const e = exs.find(x => x.id === id); return <li key={i}><span>{e?.name} {e?.duration_min ? `(${e.duration_min} min)` : ''}</span><span className="actions"><button className="textbtn" onClick={() => move(i, -1)} aria-label="Subir">↑</button><button className="textbtn" onClick={() => move(i, 1)} aria-label="Bajar">↓</button><button className="textbtn" onClick={() => setPicked(picked.filter((_, k) => k !== i))}>Quitar</button></span></li>; })}</ol> : <p>Agrega ejercicios desde la lista de la izquierda.</p>}
      <label>Notas<textarea rows="2" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Material: conos, aros…" /></label>
      <button className="primary" onClick={save}>Guardar sesión</button>
    </section>
  </div>;
}

function Guardadas({ db, notify, exs, sessions, reload }) {
  const [open, setOpen] = useState(null);
  async function del(s) { if (!window.confirm(`¿Borrar la sesión "${s.title}"? Los ejercicios del banco no se borran.`)) return; const r = await db.from('academy_sessions').delete().eq('id', s.id); notify(r.error ? r.error.message : 'Sesión borrada.'); reload(); }
  async function copy(s) {
    const lines = [`🎾 ${s.title}`, s.focus && `Objetivo: ${s.focus}`, '', ...s.exercise_ids.map((id, i) => { const e = exs.find(x => x.id === id); return e ? `${i + 1}. ${e.name}${e.duration_min ? ` (${e.duration_min} min)` : ''}` : null; }), s.notes && `\nNotas: ${s.notes}`].filter(x => x !== null && x !== undefined && x !== false);
    try { await navigator.clipboard.writeText(lines.join('\n')); notify('Sesión copiada. Pégala en WhatsApp o en tus notas.'); } catch { notify('No se pudo copiar en este navegador.'); }
  }
  if (!sessions.length) return <section className="panel"><p>Aún no tienes sesiones guardadas. Ármalas en "Armar sesión".</p></section>;
  return <section className="panel"><h2>Sesiones guardadas</h2>
    {sessions.map(s => { const items = s.exercise_ids.map(id => exs.find(e => e.id === id)).filter(Boolean); const total = items.reduce((a, e) => a + (e.duration_min || 0), 0);
      return <div className="entry" key={s.id}>
        <strong>{s.title}</strong><p>{s.focus ? s.focus + ' · ' : ''}{items.length} ejercicios · {total} min</p>
        <div className="actions"><button className="textbtn" onClick={() => setOpen(open === s.id ? null : s.id)}>{open === s.id ? 'Ocultar' : 'Ver ejercicios'}</button><button className="textbtn" onClick={() => copy(s)}>Copiar para WhatsApp</button><button className="textbtn" onClick={() => del(s)}>Borrar</button></div>
        {open === s.id && <div className="newsgrid">{items.map((e, i) => <ExCard key={i} e={{ ...e, name: `${i + 1}. ${e.name}` }} />)}</div>}
        {open === s.id && s.notes && <p className="small"><strong>Notas:</strong> {s.notes}</p>}
      </div>; })}
  </section>;
}
