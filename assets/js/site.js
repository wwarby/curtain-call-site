(() => {
  // Looping countdown in the hero demo.
  const el = document.querySelector('[data-countdown]');
  if (el && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const start = +el.dataset.countdown;
    let n = start;
    setInterval(() => {
      n = n <= 6 ? start : n - 1;
      el.textContent = `Starts in ${n} seconds`;
    }, 1000);
  }

  // Support form: load Turnstile lazily and post with fetch.
  const form = document.getElementById('contact');
  if (!form) return;
  const status = form.querySelector('.form-status');
  const sitekey = form.dataset.sitekey;
  let token = '';
  if (sitekey) {
    window.onTurnstile = () => {
      window.turnstile.render(form.querySelector('.cf-turnstile'), {
        sitekey, appearance: 'interaction-only', callback: t => { token = t; },
      });
    };
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstile';
    s.async = true;
    document.head.appendChild(s);
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = form.querySelector('button');
    btn.disabled = true;
    status.textContent = 'Sending…';
    try {
      const data = new FormData(form);
      data.set('cf-turnstile-response', token);
      const res = await fetch(form.action, { method: 'POST', body: data });
      if (!res.ok) throw new Error(String(res.status));
      form.reset();
      status.textContent = 'Thanks, your message is on its way. I’ll reply by email.';
    } catch {
      status.textContent = 'That didn’t send. Please check your details and try again.';
      if (window.turnstile) { window.turnstile.reset(); token = ''; }
    } finally {
      btn.disabled = false;
    }
  });
})();

// Language picker: go to the same page in the chosen language (only enabled languages are selectable).
(() => {
  const picker = document.getElementById('lang-picker');
  if (!picker) return;
  picker.addEventListener('change', () => {
    const slug = picker.value;
    try { localStorage.lang = slug || 'en'; } catch {}
    const path = location.pathname.replace(/^\/[a-zA-Z-]+(?=\/)/, m => (m === '/support' || m === '/privacy' ? m : ''));
    location.href = (slug ? `/${slug}` : '') + (path === '/' ? '/' : path);
  });
})();

// Local price: the page says "$7.99" (USD); swap it for the App Store price in the visitor's country when known.
// assets/prices.json comes from scripts/iap-prices.mjs once the in-app purchase exists in App Store Connect.
(async () => {
  try {
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
    let region = null;
    for (const l of langs) { try { region = new Intl.Locale(l).region; } catch {} if (region) break; }
    if (!region) { try { region = new Intl.Locale(langs[0]).maximize().region; } catch {} }
    const data = await (await fetch('/assets/prices.json')).json();
    const p = data.countries?.[region];
    if (!p || (p.currency === 'USD' && p.amount === 7.99)) return;
    const text = new Intl.NumberFormat(langs[0], { style: 'currency', currency: p.currency }).format(p.amount);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeValue.includes('$7.99')) n.nodeValue = n.nodeValue.replaceAll('$7.99', text);
    }
  } catch {}
})();
