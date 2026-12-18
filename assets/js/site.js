(() => {
  // Looping countdown in the hero demo.
  const el = document.querySelector('[data-countdown]');
  if (el && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const start = +el.dataset.countdown;
    let n = start;
    setInterval(() => {
      n = n <= 6 ? start : n - 1;
      el.textContent = el.dataset.tpl.replace('@n@', n);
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
    status.textContent = form.dataset.sending;
    try {
      const data = new FormData(form);
      data.set('cf-turnstile-response', token);
      const res = await fetch(form.action, { method: 'POST', body: data });
      if (!res.ok) throw new Error(String(res.status));
      form.reset();
      status.textContent = form.dataset.ok;
    } catch {
      status.textContent = form.dataset.fail;
      if (window.turnstile) { window.turnstile.reset(); token = ''; }
    } finally {
      btn.disabled = false;
    }
  });
})();

// Language picker: each option's value is the same page in that language. Choosing one is remembered.
(() => {
  const picker = document.getElementById('lang-picker');
  if (!picker) return;
  picker.addEventListener('change', () => {
    const opt = picker.selectedOptions[0];
    try { localStorage.lang = opt.dataset.slug || 'en'; } catch {}
    location.href = picker.value;
  });
})();

// First visit to an English page: send people to the best matching language, unless they chose one already.
// Never for crawlers or automated audits, so every language is indexed at its own URL.
(() => {
  const root = document.documentElement;
  if (root.dataset.slug !== '' || navigator.webdriver || /bot|crawl|spider|lighthouse|pagespeed|headless/i.test(navigator.userAgent)) return;
  try { if (localStorage.lang) return; } catch { return; }
  const aliases = { 'zh-tw': 'zh-hant', 'zh-cn': 'zh-hans', 'zh-sg': 'zh-hans', 'zh-mo': 'zh-hant', nb: 'no', nn: 'no', pt: 'pt-br', iw: 'he', in: 'id' };
  const spanishLatam = r => r && r !== 'es' && !['es-es'].includes(r);
  const byCode = new Map(window.LANGS.map(l => [l.code.toLowerCase(), l]));
  for (const raw of navigator.languages || [navigator.language]) {
    let tag = raw.toLowerCase();
    const primary = tag.split('-')[0];
    if (primary === 'en') return;
    if (aliases[tag]) tag = aliases[tag];
    else if (aliases[primary] && !byCode.has(tag)) tag = aliases[primary];
    else if (primary === 'es' && spanishLatam(tag)) tag = 'es-419';
    let hit = byCode.get(tag) || byCode.get(tag.split('-')[0]);
    if (hit && hit.slug) {
      location.replace('/' + hit.slug + '/' + root.dataset.base);
      return;
    }
  }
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
