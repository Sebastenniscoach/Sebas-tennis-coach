// Consejos de la Academia (pestaña pública "Academia" y editor del coach).
// Si la tabla academy_tips aún no existe o está vacía, se muestran los consejos base.
import React, { useEffect, useState } from 'react';

export const BASE = [
 {
  "tema": "Técnica",
  "para": "Todos",
  "title": "Agarre continental para sacar",
  "body": "Toma la raqueta como si fueras a clavar un clavo con el canto. Es el agarre del saque, la volea y el smash."
 },
 {
  "tema": "Técnica",
  "para": "Todos",
  "title": "Lanzamiento de saque",
  "body": "Suelta la pelota con el brazo estirado, sin mover la muñeca y un poco delante de ti. Si sale mal, atrápala y vuelve a empezar."
 },
 {
  "tema": "Técnica",
  "para": "Todos",
  "title": "Derecha: prepara temprano",
  "body": "Gira hombros y lleva la raqueta atrás en cuanto sepas que la bola viene a tu derecha. Llegar tarde es el error número uno."
 },
 {
  "tema": "Técnica",
  "para": "Todos",
  "title": "Revés: los dos hombros",
  "body": "En el revés a dos manos, gira los hombros hasta que tu espalda mire un poco hacia la red. El golpe sale del giro, no de los brazos."
 },
 {
  "tema": "Técnica",
  "para": "Adolescentes y adultos",
  "title": "Volea: golpe corto",
  "body": "En la red no hay que hacer un golpe completo: bloquea la pelota adelante con la muñeca firme y un paso hacia ella."
 },
 {
  "tema": "Técnica",
  "para": "Todos",
  "title": "Split-step",
  "body": "Da un pequeño salto justo cuando tu rival golpea. Te deja listo para salir rápido a cualquier lado."
 },
 {
  "tema": "Mente",
  "para": "Adolescentes y adultos",
  "title": "Rutina entre puntos",
  "body": "Suelta, respira (4 tiempos dentro, 6 fuera), decide un plan sencillo y actívate con tu palabra clave."
 },
 {
  "tema": "Mente",
  "para": "Adolescentes y adultos",
  "title": "Nervios antes del partido",
  "body": "Los nervios son energía. Calienta bien, respira lento y concéntrate en tu primer objetivo, no en el resultado."
 },
 {
  "tema": "Mente",
  "para": "Todos",
  "title": "Después de un error",
  "body": "Un error es información, no un juicio. Pregúntate qué vas a ajustar y deja ir el punto."
 },
 {
  "tema": "Mente",
  "para": "Niños",
  "title": "Tu palabra clave",
  "body": "Elige una palabra que te dé energía (“¡vamos!”, “pies”, “suelto”) y dila antes de cada punto."
 },
 {
  "tema": "Temporada",
  "para": "Papás",
  "title": "Cómo avanza la temporada",
  "body": "Trimestre 1: bases. Trimestre 2: constancia y dirección. Trimestre 3: saque y red. Trimestre 4: juego y competencia."
 },
 {
  "tema": "Temporada",
  "para": "Papás",
  "title": "Cómo medimos el avance",
  "body": "Al cierre de cada trimestre hacemos evaluación técnica y física. La ven en Mis reservas → Mi perfil y progreso."
 },
 {
  "tema": "Temporada",
  "para": "Papás",
  "title": "Cómo apoyar desde casa",
  "body": "Pregunte “¿te divertiste?” antes que “¿ganaste?”. Elogie el esfuerzo, no el marcador. Puntualidad, agua y descanso."
 },
 {
  "tema": "En casa",
  "para": "Niños",
  "title": "Bota con la raqueta",
  "body": "Haz botar la pelota sobre las cuerdas hacia arriba. Meta: 50 seguidos sin que caiga."
 },
 {
  "tema": "En casa",
  "para": "Todos",
  "title": "Frontón en la pared",
  "body": "Golpes suaves contra una pared lisa. Cuenta tu récord sin fallar y trata de superarlo cada día."
 },
 {
  "tema": "En casa",
  "para": "Todos",
  "title": "Sombra frente al espejo",
  "body": "Repite tus golpes despacio y sin pelota. Revisa la preparación y el final."
 },
 {
  "tema": "En casa",
  "para": "Niños",
  "title": "Escalera con gis",
  "body": "Dibuja 8 cuadros en el piso y entra y sal de cada uno con pies rápidos. 3 rondas."
 },
 {
  "tema": "En casa",
  "para": "Adolescentes y adultos",
  "title": "Fuerza para el tenis",
  "body": "30 s en un pie por lado, plancha de 20 a 40 s y 3×10 sentadillas, tres veces por semana."
 }
];
const TEMAS = ['Técnica', 'Mente', 'Temporada', 'En casa'];
const PARA = ['Todos', 'Niños', 'Adolescentes y adultos', 'Papás'];
const ICON = { 'Técnica': '🎾', 'Mente': '🧠', 'Temporada': '📅', 'En casa': '🏠' };
const missing = e => e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(e.message || ''));

export function Tips({ db }) {
  const [list, setList] = useState(null), [tema, setTema] = useState(''), [para, setPara] = useState('');
  useEffect(() => {
    if (!db) { setList(BASE); return; }
    db.from('academy_tips').select('*').eq('published', true).order('sort').order('id')
      .then(({ data, error }) => setList(error || !data?.length ? BASE : data));
  }, []);
  if (list === null) return <p>Cargando consejos…</p>;
  const shown = list.filter(t => (!tema || t.tema === tema) && (!para || t.para === para || t.para === 'Todos' || para === 'Todos'));
  return <>
    <div className="tipfilters">
      <div className="chips" role="group" aria-label="Tema">{['', ...TEMAS].map(t => <button key={t || 'all'} className={tema === t ? 'chipbtn on' : 'chipbtn'} aria-pressed={tema === t} onClick={() => setTema(t)}>{t ? `${ICON[t]} ${t}` : 'Todos los temas'}</button>)}</div>
      <label className="parasel">Para<select value={para} onChange={e => setPara(e.target.value)}><option value="">Todos</option>{PARA.filter(p => p !== 'Todos').map(p => <option key={p}>{p}</option>)}</select></label>
    </div>
    <div className="cards tips">{shown.map((t, i) => <article className="panel tip" key={t.id || i}>
      <span className="tipicon" aria-hidden="true">{ICON[t.tema] || '🎾'}</span>
      <span className="eyebrow">{t.tema} · {t.para}</span>
      <h3>{t.title}</h3><p>{t.body}</p>
      {t.video_url && <a className="btn" href={t.video_url} target="_blank" rel="noopener noreferrer">▶ Ver video</a>}
    </article>)}</div>
    {!shown.length && <p>No hay consejos con ese filtro.</p>}
  </>;
}

export function TipsAdmin({ db, notify }) {
  const blank = { tema: 'Técnica', para: 'Todos', title: '', body: '', video_url: '' };
  const [f, setF] = useState(blank), [list, setList] = useState(null), [ready, setReady] = useState(true), [ed, setEd] = useState(null);
  const load = () => db.from('academy_tips').select('*').order('sort').order('id').then(({ data, error }) => { if (missing(error)) setReady(false); setList(data || []); });
  useEffect(() => { load(); }, []);
  async function add(e) {
    e.preventDefault();
    const r = await db.from('academy_tips').insert({ ...f, video_url: f.video_url || null, sort: (list?.length || 0) + 1 });
    notify(r.error ? 'No se pudo guardar: ' + r.error.message : 'Consejo publicado en la pestaña Academia.'); if (!r.error) { setF(blank); load(); }
  }
  async function save(e) {
    e.preventDefault();
    const r = await db.from('academy_tips').update({ tema: ed.tema, para: ed.para, title: ed.title.trim(), body: ed.body.trim(), video_url: ed.video_url || null }).eq('id', ed.id);
    notify(r.error ? 'No se pudo guardar: ' + r.error.message : 'Consejo actualizado.'); if (!r.error) { setEd(null); load(); }
  }
  async function mover(i, d) {
    const j = i + d; if (j < 0 || j >= list.length) return;
    const l = [...list]; [l[i], l[j]] = [l[j], l[i]]; setList(l);
    await Promise.all(l.map((t, k) => t.sort !== k + 1 ? db.from('academy_tips').update({ sort: k + 1 }).eq('id', t.id) : null));
    load();
  }
  async function toggle(t) { await db.from('academy_tips').update({ published: !t.published }).eq('id', t.id); load(); }
  async function del(t) { if (!window.confirm(`¿Borrar el consejo "${t.title}"?`)) return; await db.from('academy_tips').delete().eq('id', t.id); load(); }
  if (!ready) return <section className="panel"><p>Ejecuta <strong>supabase/consejos_2026-12.sql</strong> en Supabase para editar los consejos de la Academia.</p></section>;
  return <div className="cols" style={{ marginTop: 24 }}>
    <section className="panel"><h2>Nuevo consejo para la Academia</h2><form onSubmit={add}>
      <div className="grid2"><label>Tema<select value={f.tema} onChange={e => setF({ ...f, tema: e.target.value })}>{TEMAS.map(t => <option key={t}>{t}</option>)}</select></label>
        <label>Para<select value={f.para} onChange={e => setF({ ...f, para: e.target.value })}>{PARA.map(p => <option key={p}>{p}</option>)}</select></label></div>
      <label>Título<input required maxLength={80} value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></label>
      <label>Consejo<textarea required rows="3" value={f.body} onChange={e => setF({ ...f, body: e.target.value })} /></label>
      <label>Video (opcional: link de YouTube, Instagram o TikTok)<input type="url" value={f.video_url} onChange={e => setF({ ...f, video_url: e.target.value })} placeholder="https://…" /></label>
      <button className="primary">Publicar consejo</button></form></section>
    <section className="panel"><h2>Consejos ({list?.length || 0})</h2>
      <p className="small">Toca <strong>Editar</strong> para cambiar el texto de cualquier consejo. El orden de esta lista es el que ven los alumnos.</p>
      {list === null ? <p>Cargando…</p> : list.map((t, i) => ed?.id === t.id ? <form className="entry" key={t.id} onSubmit={save}>
        <div className="grid2"><label>Tema<select value={ed.tema} onChange={e => setEd({ ...ed, tema: e.target.value })}>{TEMAS.map(x => <option key={x}>{x}</option>)}</select></label>
          <label>Para<select value={ed.para} onChange={e => setEd({ ...ed, para: e.target.value })}>{PARA.map(x => <option key={x}>{x}</option>)}</select></label></div>
        <label>Título<input required maxLength={80} value={ed.title} onChange={e => setEd({ ...ed, title: e.target.value })} /></label>
        <label>Consejo<textarea required rows="4" value={ed.body} onChange={e => setEd({ ...ed, body: e.target.value })} /></label>
        <label>Video (opcional)<input type="url" value={ed.video_url || ''} onChange={e => setEd({ ...ed, video_url: e.target.value })} placeholder="https://…" /></label>
        <div className="actions"><button className="primary">Guardar cambios</button><button type="button" className="outline" onClick={() => setEd(null)}>Cancelar</button></div>
      </form> : <div className="entry" key={t.id}><strong>{ICON[t.tema]} {t.title}</strong><p>{t.tema} · {t.para} · {t.published ? 'Visible' : 'Oculto'}</p><p className="small">{t.body}</p>
        <div className="actions"><button className="outline" onClick={() => setEd({ ...t })}>✏️ Editar</button><button className="textbtn" onClick={() => mover(i, -1)} disabled={i === 0}>↑</button><button className="textbtn" onClick={() => mover(i, 1)} disabled={i === list.length - 1}>↓</button><button className="textbtn" onClick={() => toggle(t)}>{t.published ? 'Ocultar' : 'Mostrar'}</button><button className="textbtn" onClick={() => del(t)}>Borrar</button></div></div>)}
    </section>
  </div>;
}
