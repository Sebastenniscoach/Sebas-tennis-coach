// La app pide la llave pública para activar los avisos en el celular.
export default function handler(req, res) {
  const key = process.env.VAPID_PUBLIC_KEY || '';
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.status(key ? 200 : 501).json({ key });
}
