// Vercel la ejecuta sola cada mañana (ver vercel.json): avisa en el celular a quien tiene clase hoy.
// Cada reserva recibe un solo aviso por día aunque la función corra varias veces.
import webpush from 'web-push';
import { rpc, SECRET } from './_sebt.js';

export default async function handler(req, res) {
  const pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv || !SECRET) { res.status(200).json({ enviados: 0, nota: 'Faltan variables en Vercel' }); return; }
  webpush.setVapidDetails('https://sebas-tennis-coach.vercel.app', pub, priv);

  const r = await rpc('server_push_due', { p_secret: SECRET });
  if (!r.ok) { res.status(500).json({ error: 'No se pudo leer Supabase' }); return; }
  const rows = r.data || [];
  const enviados = new Set(), muertos = new Set();
  await Promise.all(rows.map(async x => {
    const hora = new Date(x.starts_at).toLocaleTimeString('es-MX', { timeZone: 'America/Mexico_City', hour: 'numeric', minute: '2-digit' });
    const quien = x.who ? `${x.who}, ` : '';
    const payload = JSON.stringify({
      title: '🎾 Hoy tienes clase',
      body: `${quien}${x.service_name || 'tu clase'} a las ${hora}${x.location ? ' en ' + x.location : ''}. ¡Nos vemos en la cancha!`,
      url: '/?tab=reservas'
    });
    try {
      await webpush.sendNotification({ endpoint: x.endpoint, keys: { p256dh: x.p256dh, auth: x.auth } }, payload, { TTL: 6 * 3600 });
      enviados.add(x.booking_id);
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) { muertos.add(x.endpoint); enviados.add(x.booking_id); }
    }
  }));
  if (enviados.size || muertos.size) await rpc('server_push_done', { p_secret: SECRET, p_booking_ids: [...enviados], p_dead_endpoints: [...muertos] });
  res.status(200).json({ enviados: enviados.size });
}
