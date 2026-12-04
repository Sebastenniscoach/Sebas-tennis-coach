// Noticias y eventos: el coach publica desde su panel; todos los visitantes las ven en la pestaña Noticias.
// Requiere la tabla public.news y el bucket de fotos "news" (ver supabase/noticias_2026-12.sql).
import React, { useEffect, useState } from 'react';

const fmt = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('es-MX', { dateStyle: 'long' }) : '';
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
const missing = e => e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(e.message || ''));
const TAGS = ['Noticia', 'Torneo', 'Clínica', 'Evento', 'Logro'];

// Reduce la foto en el navegador antes de subirla (las del celular pesan varios MB).
async function shrink(file, max = 1600) {
  try {
    const img = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
    return blob || file;
  } catch { return file; }
}

function Post({ n, children }) {
  return <article className="panel news">
    {n.image_url && <img src={n.image_url} alt={n.title} loading="lazy" decoding="async" />}
    <span className="eyebrow">{n.tag || 'Noticia'} · {fmt(n.published_at)}</span>
    <h3>{n.title}</h3>
    {n.body && n.body.split('\n').filter(Boolean).map((t, i) => <p key={i}>{t}</p>)}
    {n.link_url && <a href={n.link_url} target="_blank" rel="noopener noreferrer">Más información</a>}
    {children}
  </article>;
}

// Vista pública (pestaña Noticias). Si no hay publicaciones, muestra el contenido original.
export function NoticiasPublic({ db, fallback }) {
  const [list, setList] = useState(null);
  useEffect(() => {
    if (!db) { setList([]); return; }
    db.from('news').select('*').eq('published', true).order('published_at', { ascending: false }).limit(30)
      .then(({ data, error }) => setList(error ? [] : data || []));
  }, []);
  if (list === null) return <p>Cargando noticias…</p>;
  if (!list.length) return fallback;
  return <div className="newsgrid">{list.map(n => <Post key={n.id} n={n} />)}</div>;
}

// Editor del coach (Panel coach → Noticias)
export function NoticiasAdmin({ db, notify }) {
  const blank = { title: '', body: '', tag: 'Noticia', published_at: today(), link_url: '' };
  const [f, setF] = useState(blank), [file, setFile] = useState(null), [list, setList] = useState(null), [busy, setBusy] = useState(false), [ready, setReady] = useState(true);
  const load = () => db.from('news').select('*').order('published_at', { ascending: false }).then(({ data, error }) => { if (missing(error)) setReady(false); setList(data || []); });
  useEffect(() => { load(); }, []);

  async function save(e) {
    e.preventDefault(); setBusy(true);
    let image_url = null;
    if (file) {
      const blob = await shrink(file);
      const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const up = await db.storage.from('news').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
      if (up.error) { setBusy(false); notify('No se pudo subir la foto: ' + up.error.message); return; }
      image_url = db.storage.from('news').getPublicUrl(path).data.publicUrl;
    }
    const r = await db.from('news').insert({ ...f, link_url: f.link_url || null, image_url, published: true });
    setBusy(false);
    notify(r.error ? 'No se pudo publicar: ' + r.error.message : 'Noticia publicada. Ya aparece en la pestaña Noticias.');
    if (!r.error) { setF(blank); setFile(null); e.target.reset(); load(); }
  }
  async function toggle(n) { const r = await db.from('news').update({ published: !n.published }).eq('id', n.id); notify(r.error ? r.error.message : n.published ? 'Noticia ocultada.' : 'Noticia visible de nuevo.'); load(); }
  async function remove(n) {
    if (!window.confirm(`¿Eliminar "${n.title}"? Esta acción no se puede deshacer.`)) return;
    const r = await db.from('news').delete().eq('id', n.id);
    if (!r.error && n.image_url) { const p = n.image_url.split('/news/').pop(); if (p) await db.storage.from('news').remove([p]); }
    notify(r.error ? r.error.message : 'Noticia eliminada.'); load();
  }

  if (!ready) return <section className="panel"><h2>Activa las Noticias</h2><p>Ejecuta una vez el archivo <strong>supabase/noticias_2026-12.sql</strong> en Supabase → SQL Editor y recarga la página.</p></section>;
  return <div className="cols">
    <section className="panel"><h2>Nueva publicación</h2>
      <form onSubmit={save}>
        <label>Título<input required maxLength={120} value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder="Ej. Clínica de saque este sábado" /></label>
        <div className="grid2">
          <label>Tipo<select value={f.tag} onChange={e => setF({ ...f, tag: e.target.value })}>{TAGS.map(t => <option key={t}>{t}</option>)}</select></label>
          <label>Fecha<input type="date" value={f.published_at} onChange={e => setF({ ...f, published_at: e.target.value })} /></label>
        </div>
        <label>Texto<textarea rows="5" value={f.body} onChange={e => setF({ ...f, body: e.target.value })} placeholder="Detalles, horario, costo, cómo inscribirse…" /></label>
        <label>Foto (opcional)<input type="file" accept="image/*" onChange={e => setFile(e.target.files?.[0] || null)} /></label>
        <label>Link (opcional)<input type="url" value={f.link_url} onChange={e => setF({ ...f, link_url: e.target.value })} placeholder="https://…" /></label>
        <button className="primary" disabled={busy}>{busy ? 'Publicando…' : 'Publicar'}</button>
      </form>
    </section>
    <section className="panel"><h2>Publicadas</h2>
      {list === null ? <p>Cargando…</p> : list.length ? list.map(n => <div className="entry" key={n.id}>
        <strong>{n.title}</strong><p>{n.tag} · {fmt(n.published_at)} · {n.published ? 'Visible' : 'Oculta'}</p>
        <div className="actions"><button className="textbtn" onClick={() => toggle(n)}>{n.published ? 'Ocultar' : 'Mostrar'}</button><button className="textbtn" onClick={() => remove(n)}>Eliminar</button></div>
      </div>) : <p>Aún no has publicado nada.</p>}
    </section>
  </div>;
}
