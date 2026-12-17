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
