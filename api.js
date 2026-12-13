const SENSIBO = 'https://home.sensibo.com/api/v2';

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});

// המפתח מגיע בכותרת X-Sensibo-Key (מדף הניהול), או מהמשתנה SENSIBO_API_KEY ב-Cloudflare
const getKey = (request, env) => request.headers.get('X-Sensibo-Key') || env.SENSIBO_API_KEY;

const sensibo = async (path, apiKey) => {
  const sep = path.includes('?') ? '&' : '?';
  const res = await fetch(`${SENSIBO}${path}${sep}apiKey=${encodeURIComponent(apiKey)}`);
  let body;
  try { body = await res.json(); } catch (e) { body = null; }
  return { ok: res.ok, status: res.status, body };
};

export default async function apiHandler(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/sensibo\/api/, '') || '/';

  if (request.method !== 'GET') {
    return json({ error: 'Method not allowed' }, 405);
  }

  const apiKey = getKey(request, env);
  if (!apiKey) {
    return json({ error: 'חסר מפתח API של סנסיבו' }, 401);
  }

  // כל המזגנים בחשבון עם כל השדות
  if (path === '/devices') {
    const r = await sensibo('/users/me/pods?fields=*', apiKey);
    if (!r.ok) return json({ error: 'סנסיבו דחה את הבקשה', status: r.status, details: r.body }, r.status);
    return json({ devices: r.body?.result || [] });
  }

  // היסטוריית הפקודות האחרונות של מזגן אחד
  const m = path.match(/^\/devices\/([A-Za-z0-9]+)\/history$/);
  if (m) {
    const r = await sensibo(`/pods/${m[1]}/acStates?limit=20`, apiKey);
    if (!r.ok) return json({ error: 'סנסיבו דחה את הבקשה', status: r.status, details: r.body }, r.status);
    return json({ history: r.body?.result || [] });
  }

  return json({ error: 'Not found' }, 404);
}
