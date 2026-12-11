// Mercado Pago avisa aquí cuando cambia un pago. Se consulta el pago directo a Mercado Pago
// (no se confía en lo que llega) y, si está aprobado y el monto coincide, se marca la clase como pagada.
import { rpc, SECRET } from './_sebt.js';

export default async function handler(req, res) {
  const MP = process.env.MP_ACCESS_TOKEN || '';
  if (!MP || !SECRET) { res.status(200).send('sin configurar'); return; }
  const q = req.query || {};
  const body = typeof req.body === 'string' ? (() => { try { return JSON.parse(req.body); } catch { return {}; } })() : (req.body || {});
  const tipo = q.type || q.topic || body.type || body.topic;
  const pid = q['data.id'] || body?.data?.id || (tipo === 'payment' ? q.id : null);
  if (tipo !== 'payment' || !pid || !/^\d+$/.test(String(pid))) { res.status(200).send('ignorado'); return; }

  const m = await fetch(`https://api.mercadopago.com/v1/payments/${pid}`, { headers: { Authorization: `Bearer ${MP}` } });
  if (!m.ok) { res.status(500).send('no se pudo consultar el pago'); return; }   // Mercado Pago reintenta
  const p = await m.json();
  const booking = Number(p.external_reference);
  if (p.status !== 'approved' || p.currency_id !== 'MXN' || !booking) { res.status(200).send('no aprobado'); return; }

  const r = await rpc('server_mark_paid', { p_secret: SECRET, p_booking_id: booking, p_amount: Number(p.transaction_amount) || 0, p_ref: 'mp:' + pid });
  res.status(r.ok ? 200 : 500).send(r.ok ? 'ok' : 'error');
}
