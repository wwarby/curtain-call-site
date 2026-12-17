# Curtain Call site

Plain Jekyll, served by GitHub Pages at curtaincall.wwarby.com (`CNAME`). English only so far; layout strings and home-page copy live in `_data/i18n/en.yml`, prices and flags in `_data/site.yml` (`store.live` switches the "coming soon" button to the store link; `turnstile_sitekey` enables the support form).

- Build: `LANG=C.UTF-8 LC_ALL=C.UTF-8 JEKYLL_NO_BUNDLER_REQUIRE=true jekyll build`
- Favicons, touch icon and social image: `node scripts/favicons.mjs && python3 scripts/ico.py` (source `favicon.svg`, `scripts/og.html`).
- `contact-worker/`: Cloudflare Worker behind the support form (see its README). Deployed as `curtaincall-contact` on curtaincall-api.wwarby.com.
- The hero alert and the menu list are HTML mock-ups, not screenshots; swap in real captures when wanted.
