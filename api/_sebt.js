// Ayudas compartidas de las funciones de Vercel (los archivos con _ no son páginas).
export const SB_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
export const SB_KEY = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
export const SECRET = process.env.SEBT_SECRET || '';

// Llama una función de Supabase. Con `token` actúa como el usuario que inició sesión.
export async function rpc(name, args, token) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: SB_KEY, Authorization: `Bearer ${token || SB_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args || {})
  });
  const text = await r.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { ok: r.ok, status: r.status, data };
}
export const siteUrl = req => `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
