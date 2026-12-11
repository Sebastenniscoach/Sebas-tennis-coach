// SEBT · Calendario del coach para suscribirse desde el celular (iPhone o Google Calendar).
// URL: https://sebas-tennis-coach.vercel.app/api/calendario?k=LLAVE
// Usa la misma clave pública de Supabase que la app; la llave secreta la valida la base de datos.

const pad = n => String(n).padStart(2, '0');
const stamp = d => {
  const x = new Date(d);
  return `${x.getUTCFullYear()}${pad(x.getUTCMonth() + 1)}${pad(x.getUTCDate())}T${pad(x.getUTCHours())}${pad(x.getUTCMinutes())}${pad(x.getUTCSeconds())}Z`;
};
const esc = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// Las líneas del formato de calendario no deben pasar de 75 bytes.
const fold = line => {
  const out = [];
  let cur = '', bytes = 0;
  for (const ch of line) {
    const b = Buffer.byteLength(ch);
    if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; }
    cur += ch; bytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
};

export default async function handler(req, res) {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  const token = String(req.query?.k || '').replace(/[^a-zA-Z0-9]/g, '');
  if (!url || !key) { res.status(500).send('Falta configurar Supabase en Vercel.'); return; }
  if (token.length < 40) { res.status(403).send('Enlace de calendario no válido.'); return; }

  const r = await fetch(`${url}/rest/v1/rpc/calendar_feed`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_token: token })
  });
  if (!r.ok) { res.status(502).send('No se pudo leer el calendario. ¿Ya se ejecutó el SQL 5-calendario en Supabase?'); return; }
  const rows = await r.json();

  const now = stamp(Date.now());
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SEBT Tennis Coach//Calendario//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Clases SEBT',
    'X-WR-TIMEZONE:America/Mexico_City',
    'REFRESH-INTERVAL;VALUE=DURATION:PT15M',
    'X-PUBLISHED-TTL:PT15M'
  ];
  for (const e of rows) {
    const total = (e.pending || 0) + (e.confirmed || 0);
    const who = total === 1 ? (e.students || '').split('\n')[0].split(' · ')[0].replace(' (por confirmar)', '').replace(/ \(hijo\/a de .*\)/, '') : `${total} alumnos`;
    const mark = e.pending ? ' ⏳' : '';
    lines.push(
      'BEGIN:VEVENT',
      `UID:sebt-horario-${e.slot_id}@sebas-tennis-coach`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(e.starts_at)}`,
      `DTEND:${stamp(e.ends_at || new Date(new Date(e.starts_at).getTime() + 3600e3))}`,
      `SUMMARY:${esc(`🎾 ${e.service_name} · ${who}${mark}`)}`,
      `LOCATION:${esc(e.location || '')}`,
      `DESCRIPTION:${esc((e.students || '') + (e.pending ? `\n\n⏳ ${e.pending} por confirmar en el Panel coach.` : ''))}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Clase SEBT en 1 hora',
      'TRIGGER:-PT60M',
      'END:VALARM',
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');

  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'inline; filename="clases-sebt.ics"');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(lines.map(fold).join('\r\n') + '\r\n');
}
