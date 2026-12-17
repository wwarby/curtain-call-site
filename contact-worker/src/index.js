const ALLOWED_EXT = /\.(png|jpe?g|gif|webp|heic|mov|mp4|pdf|txt|log|zip)$/i;
const MAX_FILES = 5, MAX_BYTES = 10 * 1024 * 1024;

const cors = (env, origin) => ({
  'access-control-allow-origin': env.ALLOWED_ORIGINS.split(',').includes(origin) ? origin : 'null',
  'access-control-allow-methods': 'POST, OPTIONS',
  vary: 'origin',
});
const reply = (env, origin, status, body = '') => new Response(body, { status, headers: cors(env, origin) });
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export async function verifyTurnstile(env, token, ip) {
  if (!token) return false;
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip || '' }),
  });
  const j = await r.json();
  return j.success === true && env.TURNSTILE_HOSTNAMES.split(',').includes(j.hostname);
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '';
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return reply(env, origin, 204);
    if (url.pathname !== '/contact' || req.method !== 'POST') return reply(env, origin, 404);
    if (!env.ALLOWED_ORIGINS.split(',').includes(origin)) return reply(env, origin, 403);
    const ip = req.headers.get('cf-connecting-ip') || '';
    if (env.LIMITER && !(await env.LIMITER.limit({ key: ip })).success) return reply(env, origin, 429);

    const form = await req.formData();
    if (form.get('website')) return reply(env, origin, 200); // honeypot: pretend success
    if (!(await verifyTurnstile(env, form.get('cf-turnstile-response'), ip))) return reply(env, origin, 400, 'verification failed');

    const name = String(form.get('name') || '').slice(0, 100).trim();
    const email = String(form.get('email') || '').slice(0, 200).trim();
    const message = String(form.get('message') || '').slice(0, 5000).trim();
    if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !message) return reply(env, origin, 400, 'invalid');

    const files = form.getAll('files').filter(f => typeof f !== 'string' && f.size > 0);
    if (files.length > MAX_FILES || files.some(f => f.size > MAX_BYTES || !ALLOWED_EXT.test(f.name))) return reply(env, origin, 400, 'attachments');
    const attachments = await Promise.all(files.map(async f => ({
      filename: f.name.replace(/[^\w.\- ]/g, '_'),
      content: btoa(String.fromCharCode(...new Uint8Array(await f.arrayBuffer()))),
    })));

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: env.FROM_EMAIL, to: [env.TO_EMAIL], reply_to: email,
        subject: `${env.APP_NAME} support: ${name}`.slice(0, 150),
        html: `<p><b>${esc(name)}</b> &lt;${esc(email)}&gt;</p><p style="white-space:pre-wrap">${esc(message)}</p>`,
        attachments,
      }),
    });
    return reply(env, origin, res.ok ? 200 : 502);
  },
};
