import React, { useEffect, useState } from 'react';
import { RetoSaque, corto } from './juego.jsx';
import { RetoVolea } from './volea.jsx';
import { RetoDerecha } from './derecha.jsx';
import { RetoTrivia } from './trivia.jsx';
import { SebasDice } from './avatar.jsx';

// Zona de retos: 4 mini juegos, récords semanales/mensuales y reto del mes (app_settings.reto_mes).
export const JUEGOS = {
  saque: { n: 'Reto de saque', e: '🎾', C: RetoSaque, u: 'saques seguidos' },
  volea: { n: 'Reflejos de volea', e: '⚡', C: RetoVolea, u: 'voleas' },
  derecha: { n: 'Precisión de derecha', e: '🎯', C: RetoDerecha, u: 'derechas adentro' },
  trivia: { n: 'Trivia SEBT', e: '🧠', C: RetoTrivia, u: 'puntos' },
};
const EXPLICA = {
  saque: 'Mira la barra de abajo. Toca la cancha justo cuando la línea blanca pase por lo verde. Si le atinas a lo verde claro, ¡es un ace! Tienes primer y segundo saque: dos fallas seguidas son doble falta. Cada saque bueno hace la barra más rápida. Al terminar, guarda tu récord o reta a un compañero de tu grupo.',
  volea: 'Estás en la red. Las pelotas vienen hacia ti: tócalas antes de que pasen la red. Al principio van despacio y luego más rápido. Si se te escapan tres, se acaba el reto. ¡Manos rápidas! Al terminar, guarda tu récord o reta a un compañero de tu grupo.',
  derecha: 'Desliza el dedo hacia arriba, hacia la zona dorada. La dirección del dedo dice hacia dónde va la pelota y el largo del deslizamiento, qué tan profunda. Muy corto se va a la red; muy largo, afuera. Tienes tres vidas. Al terminar, guarda tu récord o reta a un compañero de tu grupo.',
  trivia: 'Son diez preguntas de reglas, técnica y mente. Elige tu respuesta y toca Siguiente. Si aciertas tres seguidas, ganas un punto extra en cada pregunta. ¡Piensa como campeón! Al terminar, guarda tu récord o reta a un compañero de tu grupo.',
};
const inicioMes = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1);
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export async function topRecords(db, game, desde, hasta) {
  if (!db) return [];
  let q = db.from('game_scores').select('user_id,player,score,created_at').eq('game', game).gte('created_at', desde.toISOString());
  if (hasta) q = q.lt('created_at', hasta.toISOString());
  const r = await q.order('score', { ascending: false }).limit(300);
  if (r.error) return [];
  const vistos = new Set(), top = [];
  for (const x of r.data || []) { if (!vistos.has(x.user_id)) { vistos.add(x.user_id); top.push(x); } if (top.length === 10) break; }
  return top;
}
export async function retoDelMes(db) {
  if (!db) return 'saque';
  const r = await db.from('app_settings').select('value').eq('key', 'reto_mes').maybeSingle();
  return JUEGOS[r.data?.value] ? r.data.value : 'saque';
}

export function Retos({ db, session, profile, coach, notify }) {
  const [game, setGame] = useState('saque'), [mes, setMes] = useState('saque'), [run, setRun] = useState(0), [end, setEnd] = useState(null);
  const [duelo, setDuelo] = useState(null), [duelos, setDuelos] = useState([]), [mates, setMates] = useState(null), [rival, setRival] = useState(''), [enviado, setEnviado] = useState(null);
  const [periodo, setPeriodo] = useState('semana'), [board, setBoard] = useState(null), [saved, setSaved] = useState(false), [note, setNote] = useState(''), [best, setBest] = useState({});
  useEffect(() => { const h = (location.hash || '').replace('#reto-', ''); retoDelMes(db).then(m => { setMes(m); setGame(JUEGOS[h] ? h : m); if (JUEGOS[h]) setTimeout(() => document.querySelector('.rs')?.scrollIntoView({ behavior: 'smooth' }), 300); }); try { setBest(JSON.parse(localStorage.getItem('sebt-retos-best') || '{}')); } catch (e) {} }, []);
  const cargarDuelos = async () => { if (!db || !session) return; const r = await db.from('duels').select('*').or(`challenger.eq.${session.id},rival.eq.${session.id}`).order('created_at', { ascending: false }).limit(20); setDuelos(r.error ? [] : r.data || []); };
  useEffect(() => { cargarDuelos(); }, [session?.id]);
  const cargar = async () => {
    setBoard(null);
    const desde = periodo === 'semana' ? new Date(Date.now() - 7 * 864e5) : inicioMes();
    setBoard(await topRecords(db, game, desde));
  };
  useEffect(() => { cargar(); }, [game, periodo]);
  const elegir = k => { setGame(k); setEnd(null); setSaved(false); setNote(''); setDuelo(null); setEnviado(null); setRun(r => r + 1); setPeriodo(k === mes ? 'mes' : 'semana'); };
  const jugarDuelo = d => { setGame(d.game); setEnd(null); setSaved(false); setNote(''); setEnviado(null); setDuelo(d); setRun(r => r + 1); setTimeout(() => document.querySelector('.rs-stage')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100); };
  const verMates = async () => { if (mates) { setMates(null); return; } const r = await db.rpc('group_mates'); setMates(r.error ? [] : r.data || []); setRival(r.data?.[0]?.user_id || ''); };
  const retar = async () => {
    if (!rival) { setNote('Elige a un compañero.'); return; }
    const r = await db.rpc('create_duel', { p_rival: rival, p_game: game, p_score: end });
    if (r.error) { setNote(r.error.message); return; }
    const m = mates.find(x => x.user_id === rival); setEnviado(m?.nombre || 'tu compañero'); setMates(null); cargarDuelos();
  };
  const alTerminar = s => {
    setEnd(s); setSaved(false); setNote(''); setEnviado(null);
    if (duelo) { const d = duelo; setDuelo(null); db.rpc('answer_duel', { p_id: d.id, p_score: s }).then(r => { setNote(r.error ? r.error.message : r.data === 'ganaste' ? `⚔️ ¡Ganaste el duelo contra ${d.challenger_name}! ${s} a ${d.challenger_score}. +15 puntos` : r.data === 'empate' ? `⚔️ Empate con ${d.challenger_name}: ${s} a ${d.challenger_score}.` : `⚔️ ${d.challenger_name} ganó este duelo: ${d.challenger_score} a ${s}. ¡Rétalo de vuelta!`); cargarDuelos(); }); }
    setBest(b => { const nb = { ...b, [game]: Math.max(b[game] || 0, s) }; try { localStorage.setItem('sebt-retos-best', JSON.stringify(nb)); } catch (e) {} return nb; });
  };
  const guardar = async () => {
    if (!session || !db || !end) return;
    const nombre = corto(profile?.full_name || session.user_metadata?.full_name || session.email?.split('@')[0]);
    const r = await db.from('game_scores').insert({ user_id: session.id, player: nombre, score: Math.min(end, 300), game });
    if (r.error) { setNote('No se pudo guardar el récord. Intenta más tarde.'); return; }
    setSaved(true); setNote('Récord guardado.'); cargar();
  };
  const compartir = async () => {
    const t = `${J.e} Hice ${end} ${J.u} en ${J.n} de SEBT Tennis Coach. ¿Me superas? #SEBTTennisCoach #Tenis`;
    try { await navigator.clipboard.writeText(t); setNote('Texto copiado. Pégalo en tu historia de Instagram con una captura de pantalla.'); } catch (e) { setNote(t); }
  };
  const cambiarMes = async k => {
    const r = await db.from('app_settings').upsert({ key: 'reto_mes', value: k, updated_at: new Date().toISOString() });
    if (r.error) { notify?.('No se pudo cambiar el reto del mes.'); return; }
    setMes(k); notify?.('Reto del mes actualizado.');
  };
  const J = JUEGOS[game], Juego = J.C;

  return <section className="rs">
    <div className="rs-head"><h2>Zona de retos</h2><span className="rs-mes">🏆 Reto de {MESES[new Date().getMonth()]}: {JUEGOS[mes].n}</span></div>
    <SebasDice key={'reto-' + game} id={'reto-' + game} titulo={'Sebas te explica: ' + J.n}>{EXPLICA[game]}</SebasDice>
    {duelo && <p className="rs-duel-on">⚔️ Duelo contra {duelo.challenger_name}: tienes que superar {duelo.challenger_score} en {JUEGOS[duelo.game].n}.</p>}
    <div className="rs-tabs" role="tablist">{Object.entries(JUEGOS).map(([k, x]) => <button key={k} role="tab" aria-selected={game === k} className={game === k ? 'on' : ''} onClick={() => elegir(k)}>{x.e} {x.n}{k === mes ? ' 🏆' : ''}{best[k] ? <small>Tu récord: {best[k]}</small> : null}</button>)}</div>
    {coach && <label className="rs-coach">Reto del mes (solo coach)<select value={mes} onChange={e => cambiarMes(e.target.value)}>{Object.entries(JUEGOS).map(([k, x]) => <option key={k} value={k}>{x.n}</option>)}</select></label>}
    <Juego key={game} runKey={run} onEnd={alTerminar} />
    {end !== null && <div className="rs-panel">
      <h3>{end > 0 && end >= (best[game] || 0) ? '¡Nuevo récord!' : 'Fin del reto'}</h3>
      <p>Hiciste {end} {J.u}.</p>
      <div className="rs-row">
        {session ? (!saved && end > 0 && <button className="primary" onClick={guardar}>Guardar en récords</button>) : <p className="rs-note">Inicia sesión en Mi cuenta para aparecer en los récords.</p>}
        {end > 0 && <button className="primary" onClick={compartir}>Copiar para Instagram</button>}
        {session && end > 0 && !enviado && <button className="outline" onClick={verMates}>⚔️ Retar a un compañero</button>}
        {end > 0 && <a className="btn rs-duelo" href={`https://wa.me/?text=${encodeURIComponent(`${J.e} ¡Te reto! Hice ${end} ${J.u} en ${J.n} de SEBT. ¿Me superas? Juega aquí: https://sebas-tennis-coach.vercel.app/#reto-${game}`)}`} target="_blank" rel="noopener noreferrer">⚔️ Rétame por WhatsApp</a>}
        <button className="outline" onClick={() => { setEnd(null); setRun(r => r + 1); }}>Jugar otra vez</button>
      </div>
      {mates && (mates.length ? <div className="rs-row rs-mates"><label>¿A quién retas?<select value={rival} onChange={e => setRival(e.target.value)}>{mates.map(m => <option key={m.user_id} value={m.user_id}>{m.nombre}{m.grupo ? ' · ' + m.grupo : ''}</option>)}</select></label><button className="primary" onClick={retar}>Enviar reto</button></div> : <p className="rs-note">Todavía no hay compañeros de tu grupo con cuenta en la app. Pídele a Sebastián que los agregue a tu grupo.</p>)}
      {enviado && <p className="rs-note">⚔️ Reto enviado a {enviado}. Lo verá en su Zona de retos. <a href={`https://wa.me/?text=${encodeURIComponent(`⚔️ ¡Te reté en ${J.n}! Hice ${end}. Entra a la app SEBT → Academia → Zona de retos y supérame: https://sebas-tennis-coach.vercel.app/#reto-${game}`)}`} target="_blank" rel="noopener noreferrer">Avisarle por WhatsApp ↗</a></p>}
      {note && <p className="rs-note">{note}</p>}
    </div>}
    {session && duelos.length > 0 && <div className="rs-panel"><h3>⚔️ Mis duelos</h3>{duelos.map(d => { const yoReto = d.challenger === session.id, otro = yoReto ? d.rival_name : d.challenger_name, mio = yoReto ? d.challenger_score : d.rival_score, suyo = yoReto ? d.rival_score : d.challenger_score;
      return <div className="rs-duel" key={d.id}><span>{JUEGOS[d.game]?.e} <strong>{otro}</strong> · {JUEGOS[d.game]?.n}</span>
        {d.rival_score == null ? (yoReto ? <em>Esperando a que juegue (tú: {d.challenger_score})</em> : <button className="primary" onClick={() => jugarDuelo(d)}>Jugar · supera {d.challenger_score}</button>)
          : <em className={mio > suyo ? 'win' : mio < suyo ? 'lose' : ''}>{mio > suyo ? 'Ganaste' : mio < suyo ? 'Perdiste' : 'Empate'} {mio}–{suyo}</em>}</div>; })}</div>}
    <div className="rs-panel">
      <div className="rs-rhead"><h3>Récords · {J.n}</h3><div className="rs-seg"><button className={periodo === 'semana' ? 'on' : ''} onClick={() => setPeriodo('semana')}>Semana</button><button className={periodo === 'mes' ? 'on' : ''} onClick={() => setPeriodo('mes')}>Mes</button></div></div>
      {board === null ? <p className="rs-note">Cargando…</p> : board.length ? <ol className="rs-board">{board.map((x, i) => <li key={x.user_id}>{i + 1}. {x.player}<em>{x.score}</em></li>)}</ol> : <p className="rs-note">Todavía no hay récords en este periodo. ¡Sé el primero!</p>}
    </div>
  </section>;
}

// Para Noticias: campeón del reto del mes anterior y líder del mes actual.
export function CampeonReto({ db }) {
  const [d, setD] = useState(null);
  useEffect(() => {
    (async () => {
      const g = await retoDelMes(db), hoy = new Date(), ini = inicioMes(hoy), antes = inicioMes(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1));
      const [ahora, pasado] = await Promise.all([topRecords(db, g, ini), topRecords(db, g, antes, ini)]);
      setD({ g, lider: ahora[0], campeon: pasado[0], mesPasado: MESES[antes.getMonth()] });
    })();
  }, []);
  if (!d || (!d.lider && !d.campeon)) return null;
  return <section className="panel rs-champ"><h2>🏆 Reto del mes: {JUEGOS[d.g].n}</h2>
    {d.campeon && <p>Campeón de {d.mesPasado}: <strong>{d.campeon.player}</strong> con {d.campeon.score} {JUEGOS[d.g].u}. ¡Felicidades!</p>}
    {d.lider && <p>Va ganando este mes: <strong>{d.lider.player}</strong> con {d.lider.score}. Juega en Academia → Zona de retos.</p>}
  </section>;
}
