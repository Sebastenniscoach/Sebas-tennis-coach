// Pestaña Registro: categorías A, B, C, D y Novatos con sus requisitos desplegables.
// El coach edita nombres, colores y requisitos en Panel coach → Academia → Categorías.
import React, { useEffect, useState } from 'react';

export const DEFAULT_CATS = [
  { code: 'A', name: 'Categoría A', color: '#b7791f', requirements: 'Juega torneos estatales o nacionales con resultados\nSaque con primer y segundo servicio consistentes\nDomina todos los golpes con control de dirección y profundidad\nEntrena 4 o más veces por semana' },
  { code: 'B', name: 'Categoría B', color: '#1c4580', requirements: 'Compite en torneos internos o regionales\nPeloteo sostenido de 20+ golpes desde el fondo\nSaque por arriba con buen porcentaje\nVoleas y smash básicos' },
  { code: 'C', name: 'Categoría C', color: '#3b7a2a', requirements: 'Conoce las reglas y lleva el marcador\nPeloteo de 10+ golpes con derecha y revés\nSaque por arriba en desarrollo\nJuega partidos de práctica' },
  { code: 'D', name: 'Categoría D', color: '#8e3f24', requirements: 'Derecha y revés con técnica básica\nPeloteo corto con el entrenador\nSaque por abajo o por arriba inicial\nAsiste al menos 2 veces por semana' },
  { code: 'NOVATOS', name: 'Novatos', color: '#5d6a80', requirements: 'Sin experiencia previa o menos de 6 meses jugando\nRaqueta adecuada a su estatura (te orientamos)\nTenis deportivos y ropa cómoda\nGanas de aprender y divertirse' },
];
export const reqList = t => (t || '').split(/\\n|\n/).map(x => x.trim()).filter(Boolean);

export function useCategories(db) {
  const [cats, setCats] = useState(DEFAULT_CATS);
  useEffect(() => {
    if (!db) return;
    db.from('academy_categories').select('*').order('sort').then(({ data, error }) => { if (!error && data?.length) setCats(data); });
  }, []);
  return cats;
}

export function Registro({ db, session, profileCat, choose, notify }) {
  const cats = useCategories(db);
  const [open, setOpen] = useState(null);
  async function request(code) {
    if (!session) { choose(code); return; }
    const r = await db.from('profiles').update({ category: code }).eq('id', session.id).select('id');
    notify(r.error || !r.data?.length ? 'No se pudo guardar la categoría. Escríbele a Sebastián por WhatsApp.' : `Listo: quedaste en ${cats.find(c => c.code === code)?.name || code}. El coach la confirmará en tu primera clase.`);
  }
  return <>
    <div className="sectionhead"><span className="eyebrow">ÚNETE A LA ACADEMIA</span><h1>Registro</h1>
      <p>Revisa los requisitos de cada categoría, elige la que mejor te describa y crea tu cuenta. Sebastián confirmará tu categoría en tu primera clase.</p></div>
    {session && profileCat && <p className="panel">Tu categoría actual: <strong>{cats.find(c => c.code === profileCat)?.name || profileCat}</strong></p>}
    <div className="catlist">{cats.map(c => <section key={c.code} className={'panel cat' + (open === c.code ? ' open' : '')} style={{ borderTopColor: c.color || '#102a52' }}>
      <button className="cathead" aria-expanded={open === c.code} onClick={() => setOpen(open === c.code ? null : c.code)}>
        <span className="catbadge" style={{ background: c.color || '#102a52' }}>{c.code === 'NOVATOS' ? 'N' : c.code}</span>
        <span className="catname">{c.name}</span>
        <span className="catchev" aria-hidden="true">{open === c.code ? '▲' : '▼'}</span>
      </button>
      {open === c.code && <div className="catbody">
        <h3>Requisitos</h3>
        <ul>{reqList(c.requirements).map((r, i) => <li key={i}>{r}</li>)}</ul>
        <button className="primary" onClick={() => request(c.code)}>{session ? 'Elegir esta categoría' : 'Registrarme en esta categoría'}</button>
      </div>}
    </section>)}</div>
  </>;
}

// Editor de categorías para el coach
export function CategoriasAdmin({ db, notify }) {
  const [list, setList] = useState(null), [nueva, setNueva] = useState({ name: '', color: '#102a52' });
  const load = () => db.from('academy_categories').select('*').order('sort').then(({ data, error }) => setList(error ? [] : data || []));
  useEffect(() => { load(); }, []);
  async function save(c) {
    const { id, ...row } = c;
    if (!String(row.name || '').trim()) { notify('Escribe el nombre de la categoría.'); return; }
    const r = await db.from('academy_categories').update(row).eq('id', id);
    notify(r.error ? 'No se pudo guardar: ' + r.error.message : `${c.name} guardada.`);
  }
  async function mover(i, d) {
    const j = i + d; if (j < 0 || j >= list.length) return;
    const a = list[i], b = list[j];
    const r = await Promise.all([db.from('academy_categories').update({ sort: j }).eq('id', a.id), db.from('academy_categories').update({ sort: i }).eq('id', b.id)]);
    list.forEach((c, k) => { if (k !== i && k !== j && c.sort !== k) db.from('academy_categories').update({ sort: k }).eq('id', c.id); });
    notify(r.some(x => x.error) ? 'No se pudo cambiar el orden.' : 'Orden actualizado.'); load();
  }
  async function agregar(e) {
    e.preventDefault();
    const name = nueva.name.trim(); if (!name) { notify('Escribe el nombre de la categoría.'); return; }
    let code = name.normalize('NFD').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 12) || 'CAT';
    while (list.some(c => c.code === code)) code = code.slice(0, 10) + Math.floor(Math.random() * 90 + 10);
    const r = await db.from('academy_categories').insert({ code, name, color: nueva.color, sort: list.length, requirements: '' });
    notify(r.error ? 'No se pudo agregar: ' + r.error.message : `Categoría ${name} agregada. Escribe sus requisitos.`); if (!r.error) { setNueva({ name: '', color: '#102a52' }); load(); }
  }
  async function borrar(c) {
    if (!window.confirm(`¿Borrar la categoría "${c.name}"? Los alumnos que la tengan asignada conservarán el código "${c.code}" hasta que les asignes otra.`)) return;
    const r = await db.from('academy_categories').delete().eq('id', c.id);
    notify(r.error ? 'No se pudo borrar: ' + r.error.message : `Categoría ${c.name} borrada.`); load();
  }
  if (list === null) return <section className="panel"><p>Cargando categorías…</p></section>;
  if (!list.length) return <section className="panel"><p>Ejecuta <strong>supabase/mejoras_v3_2026-12.sql</strong> en Supabase para editar las categorías.</p></section>;
  return <section className="panel"><h2>Categorías y requisitos</h2>
    <p className="small">Cambia el nombre, el color, el orden y los requisitos (uno por renglón). Toca Guardar en cada categoría. Los alumnos las ven en la pestaña Registro.</p>
    {list.map((c, i) => <div className="entry" key={c.id}>
      <div className="grid3">
        <label>Nombre<input value={c.name} onChange={e => { const l = [...list]; l[i] = { ...c, name: e.target.value }; setList(l); }} /></label>
        <label>Color<input type="color" value={c.color || '#102a52'} onChange={e => { const l = [...list]; l[i] = { ...c, color: e.target.value }; setList(l); }} /></label>
        <label>Código<input value={c.code} disabled /></label>
      </div>
      <label>Requisitos<textarea rows="4" value={reqList(c.requirements).join('\n')} onChange={e => { const l = [...list]; l[i] = { ...c, requirements: e.target.value }; setList(l); }} /></label>
      <div className="actions"><button className="primary" onClick={() => save(list[i])}>Guardar {c.name}</button><button className="outline" onClick={() => mover(i, -1)} disabled={i === 0} aria-label="Subir">↑ Subir</button><button className="outline" onClick={() => mover(i, 1)} disabled={i === list.length - 1} aria-label="Bajar">↓ Bajar</button><button className="textbtn" onClick={() => borrar(c)}>Borrar</button></div>
    </div>)}
    <h3>Agregar categoría</h3>
    <form onSubmit={agregar} className="grid3">
      <label>Nombre<input required value={nueva.name} onChange={e => setNueva({ ...nueva, name: e.target.value })} placeholder="Ej. Pre-competencia" /></label>
      <label>Color<input type="color" value={nueva.color} onChange={e => setNueva({ ...nueva, color: e.target.value })} /></label>
      <div className="actions"><button className="primary">Agregar categoría</button></div>
    </form>
  </section>;
}
