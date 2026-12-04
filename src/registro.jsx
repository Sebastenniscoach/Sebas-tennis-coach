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
  const [list, setList] = useState(null);
  const load = () => db.from('academy_categories').select('*').order('sort').then(({ data, error }) => setList(error ? [] : data || []));
  useEffect(() => { load(); }, []);
  async function save(c) {
    const { id, ...row } = c;
    const r = await db.from('academy_categories').update(row).eq('id', id);
    notify(r.error ? 'No se pudo guardar: ' + r.error.message : `${c.name} guardada.`);
  }
  if (list === null) return <section className="panel"><p>Cargando categorías…</p></section>;
  if (!list.length) return <section className="panel"><p>Ejecuta <strong>supabase/mejoras_v3_2026-12.sql</strong> en Supabase para editar las categorías.</p></section>;
  return <section className="panel"><h2>Categorías y requisitos</h2>
    <p className="small">Escribe un requisito por renglón. Los alumnos los ven en la pestaña Registro.</p>
    {list.map((c, i) => <div className="entry" key={c.id}>
      <div className="grid3">
        <label>Nombre<input value={c.name} onChange={e => { const l = [...list]; l[i] = { ...c, name: e.target.value }; setList(l); }} /></label>
        <label>Color<input type="color" value={c.color || '#102a52'} onChange={e => { const l = [...list]; l[i] = { ...c, color: e.target.value }; setList(l); }} /></label>
        <label>Código<input value={c.code} disabled /></label>
      </div>
      <label>Requisitos<textarea rows="4" value={reqList(c.requirements).join('\n')} onChange={e => { const l = [...list]; l[i] = { ...c, requirements: e.target.value }; setList(l); }} /></label>
      <div className="actions"><button className="primary" onClick={() => save(list[i])}>Guardar {c.name}</button></div>
    </div>)}
  </section>;
}
