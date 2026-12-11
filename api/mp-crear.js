// Crea el cobro de Mercado Pago para una clase confirmada.
// GET  → { enabled } (la app pregunta si el pago automático está configurado)
// POST → { url } con el link de pago, solo para el dueño de la reserva.
import { rpc, siteUrl, SECRET } from './_sebt.js';

export default async function handler(req, res) {
  const MP = process.env.MP_ACCESS_TOKEN || '';
  if (req.method === 'GET') { res.status(200).json({ enabled: !!(MP && SECRET) }); return; }
  if (req.method !== 'POST') { res.status(405).json({ error: 'Método no permitido' }); return; }
  if (!MP || !SECRET) { res.status(501).json({ error: 'El pago automático aún no está configurado.' }); return; }

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const id = Number(body.booking_id);
  if (!token || !id) { res.status(400).json({ error: 'Falta la reserva o la sesión.' }); return; }

  const r = await rpc('booking_for_payment', { p_booking_id: id }, token);
  const b = Array.isArray(r.data) ? r.data[0] : null;
  if (!r.ok || !b) { res.status(404).json({ error: 'Esta clase no está pendiente de pago (o ya se pagó).' }); return; }
  const price = Number(b.price);
  if (!(price > 0)) { res.status(400).json({ error: 'Este servicio no tiene precio.' }); return; }

  const site = siteUrl(req);
  const fecha = new Date(b.starts_at).toLocaleString('es-MX', { timeZone: 'America/Mexico_City', dateStyle: 'medium', timeStyle: 'short' });
  const pref = {
    items: [{ id: String(b.booking_id), title: `${b.service_name} · ${fecha}`, quantity: 1, unit_price: price, currency_id: 'MXN' }],
    external_reference: String(b.booking_id),
    payer: b.email ? { email: b.email } : undefined,
    notification_url: `${site}/api/mp-webhook`,
    back_urls: { success: `${site}/?pago=ok`, pending: `${site}/?pago=pendiente`, failure: `${site}/?pago=error` },
    auto_return: 'approved',
    statement_descriptor: 'SEBT TENIS'
  };
  const m = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: { Authorization: `Bearer ${MP}`, 'Content-Type': 'application/json', 'X-Idempotency-Key': `sebt-${b.booking_id}-${Date.now()}` },
    body: JSON.stringify(pref)
  });
  const j = await m.json().catch(() => ({}));
  if (!m.ok || !j.init_point) { res.status(502).json({ error: 'Mercado Pago no respondió. Intenta en unos minutos.' }); return; }
  res.status(200).json({ url: j.init_point });
}
