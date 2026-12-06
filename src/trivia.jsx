import React, { useEffect, useState } from 'react';

// Trivia SEBT: 10 preguntas al azar. Puntos = respuestas correctas + bono por racha.
const BANCO = [
  ['¿Cuántos puntos se necesitan para ganar un game sin llegar a deuce?', ['3', '4', '5', '6'], 1],
  ['Después de 40, ¿cómo se llama el empate 40-40?', ['Tie-break', 'Deuce', 'Ventaja', 'Set point'], 1],
  ['¿Cuántos saques tienes en cada punto?', ['1', '2', '3', 'Los que necesites'], 1],
  ['Si el saque toca la red y cae dentro del cuadro correcto, es…', ['Punto para el que saca', 'Falta', 'Let: se repite el saque', 'Doble falta'], 2],
  ['En el primer punto de cada game, el que saca se para…', ['A la izquierda de la marca central', 'A la derecha de la marca central', 'Donde quiera', 'Sobre la marca central'], 1],
  ['Para ganar un set normal hay que ganar…', ['4 games', '5 games', '6 games con 2 de ventaja', '10 games'], 2],
  ['Un tie-break normal se gana al llegar a…', ['5 puntos', '7 puntos con 2 de ventaja', '10 puntos', '15 puntos'], 1],
  ['¿Qué significa "love" en el marcador?', ['Cero', 'Empate', 'Ventaja', 'Punto de oro'], 0],
  ['Si la pelota toca la línea, la pelota está…', ['Afuera', 'Adentro', 'Se repite', 'Depende del árbitro'], 1],
  ['¿Cuántas veces puede botar la pelota en tu lado antes de que la golpees?', ['Ninguna', 'Una', 'Dos', 'Tres'], 1],
  ['El "split-step" es…', ['Un tipo de saque', 'Un saltito justo cuando el rival golpea', 'Un golpe de revés', 'Una regla de dobles'], 1],
  ['El agarre continental se usa sobre todo para…', ['Saque, volea y smash', 'Solo la derecha', 'Solo el revés a dos manos', 'Ningún golpe'], 0],
  ['En el saque, el lanzamiento de la pelota debe ir…', ['Muy atrás de la cabeza', 'Un poco adelante y arriba', 'Pegado al cuerpo', 'Lo más bajo posible'], 1],
  ['En la volea, el movimiento de la raqueta debe ser…', ['Un swing completo', 'Corto, bloqueando adelante', 'Desde abajo hacia arriba', 'Con la muñeca muy suelta'], 1],
  ['¿Cuál es el error más común en la derecha?', ['Preparar tarde', 'Mirar la pelota', 'Doblar las rodillas', 'Girar los hombros'], 0],
  ['En el revés a dos manos, el golpe sale principalmente de…', ['Los dedos', 'El giro del tronco y los hombros', 'Saltar', 'Correr hacia atrás'], 1],
  ['Para el smash conviene moverse hacia atrás…', ['De frente, corriendo', 'De lado, con pasos cruzados', 'Con los ojos cerrados', 'Sin moverse'], 1],
  ['Entre punto y punto hay alrededor de…', ['5 segundos', '20 segundos', '2 minutos', '5 minutos'], 1],
  ['Para calmar los nervios entre puntos ayuda…', ['Exhalar más largo que inhalar', 'Contener la respiración', 'Gritarle a la raqueta', 'Pensar en el marcador final'], 0],
  ['Después de un error, lo mejor es…', ['Enojarte para concentrarte', 'Tomarlo como información y ajustar', 'Cambiar de raqueta', 'Pensar en ese punto todo el partido'], 1],
  ['¿Qué pelota usan los niños de 4 a 8 años?', ['Amarilla', 'Verde', 'Naranja', 'Roja'], 3],
  ['La pelota más rápida y la de los adultos es la…', ['Roja', 'Naranja', 'Verde', 'Amarilla'], 3],
  ['En dobles, el "callejón" (las líneas de afuera)…', ['Siempre está afuera', 'Cuenta como adentro', 'Solo cuenta en el saque', 'No existe'], 1],
  ['En el saque de dobles, el callejón…', ['Cuenta como adentro', 'No cuenta: el saque debe caer en el cuadro', 'Cuenta solo en el segundo saque', 'Es ace automático'], 1],
  ['Un "ace" es…', ['Un saque que el rival no alcanza a tocar', 'Un error del sacador', 'Un golpe de revés', 'Un empate'], 0],
  ['Una "doble falta" es…', ['Fallar los dos saques', 'Tocar la red con la raqueta', 'Golpear dos veces', 'Pisar la línea'], 0],
  ['Si tocas la red con tu cuerpo o raqueta mientras la pelota está en juego…', ['No pasa nada', 'Pierdes el punto', 'Se repite el punto', 'Ganas el punto'], 1],
  ['¿Qué es un "passing shot"?', ['Un golpe que pasa al rival que está en la red', 'Un saque corto', 'Un globo', 'Un golpe a la red'], 0],
  ['Un globo (lob) sirve para…', ['Pasar por encima del rival que sube a la red', 'Sacar más fuerte', 'Hacer una volea', 'Descansar la muñeca'], 0],
  ['Antes de entrenar, lo mejor es…', ['Calentar y estirar suave', 'Comer mucho justo antes', 'Empezar con saques a toda velocidad', 'No tomar agua'], 0],
];
const mezclar = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);

export function RetoTrivia({ onEnd, runKey }) {
  const [qs, setQs] = useState([]), [i, setI] = useState(0), [pick, setPick] = useState(null), [pts, setPts] = useState(0), [racha, setRacha] = useState(0), [err, setErr] = useState('');
  useEffect(() => { setQs(mezclar(BANCO).slice(0, 10).map(([q, ops, ok]) => { const orden = mezclar(ops.map((o, k) => [o, k === ok])); return { q, ops: orden.map(o => o[0]), ok: orden.findIndex(o => o[1]) }; })); setI(0); setPick(null); setPts(0); setRacha(0); setErr(''); }, [runKey]);
  const q = qs[i]; if (!q) return null;
  const elegir = k => {
    if (pick !== null) return;
    setPick(k);
    if (k === q.ok) { const r = racha + 1; setRacha(r); setPts(p => p + 1 + (r >= 3 ? 1 : 0)); } else setRacha(0);
  };
  const siguiente = () => {
    if (pick === null) { setErr('Elige una respuesta primero.'); return; }
    setErr('');
    if (i === qs.length - 1) { onEnd(pts); return; }
    setI(i + 1); setPick(null);
  };
  return <div className="rs-stage rs-trivia">
    <div className="tv-top"><span>Pregunta {i + 1} de {qs.length}</span><span>Puntos: {pts}{racha >= 3 ? ' · Racha x' + racha : ''}</span></div>
    <h3 className="tv-q">{q.q}</h3>
    <div className="tv-ops">{q.ops.map((o, k) => <button key={k} className={'tv-op' + (pick !== null && k === q.ok ? ' ok' : '') + (pick === k && k !== q.ok ? ' bad' : '')} onClick={() => elegir(k)}>{o}</button>)}</div>
    {pick !== null && <p className="tv-res">{pick === q.ok ? (racha >= 3 ? '¡Correcto! +1 de bono por racha.' : '¡Correcto!') : 'Casi. La respuesta correcta está en verde.'}</p>}
    {err && <p className="tv-err">{err}</p>}
    <button className="primary tv-next" onClick={siguiente}>{i === qs.length - 1 ? 'Ver resultado' : 'Siguiente'}</button>
    <p className="rs-hint">3 aciertos seguidos o más dan 1 punto extra por pregunta.</p>
  </div>;
}
