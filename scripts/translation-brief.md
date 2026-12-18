# Translating the Curtain Call site

You are translating `_data/i18n/en.yml` into one language and writing `_data/i18n/<code>.yml`. The file holds every word of the marketing site: the pages, the picture captions that mimic the app's own screen, the privacy policy and the support page. Nobody will proofread it, so take real care: it has to read as if a skilled native copywriter wrote it.

## Output

- Same keys, same order, same structure, same list lengths. Never translate keys. Keep booleans and `color:` hex values as they are.
- Quote every string value with double quotes (escape inner double quotes), except `privacy.body`, which stays a `|` block scalar with the same indentation and is Markdown.
- Keep `$7.99` exactly as written wherever it appears (a script swaps it for the local price). Keep the digits of "14 days" correct and natural for the language.
- Never translate: Curtain Call, Zoom, Google Meet, Microsoft Teams, Webex, Google, Microsoft 365, Outlook.com, Exchange, iCloud, CalDAV, Yahoo, macOS, Mac, William Warby, Resend, Cloudflare Turnstile, GitHub Pages, Cloudflare, URLs, and the `calendar.readonly` permission name. Apple product and feature names (App Store, Mac App Store, Family Sharing, Apple Account, Calendar, Reminders, System Settings, Keychain) use Apple's own localised names for this language and region as they appear on apple.com and in macOS.
- Markdown in `privacy.body`: keep headings, bold, links `[text](url)` (translate the text, never the URL) and backticks.

## Voice

Warm, plain, confident, concise: a small independent maker talking to a busy professional. "I" for the developer in the support and privacy text. Use the register Apple uses in its own marketing for this language (for example German "du", Japanese polite です/ます, Spanish "tú"). Short sentences. No literal word-for-word translation: rewrite so it sounds natural, keep the meaning and every factual claim exactly (prices, 14 days, no subscription, no servers, what the app reads and never does). Use the language's proper quotation marks, punctuation, number and date conventions.

## The picture captions (`demo`, `banner`, `menu`, `ui`, `aria`)

They imitate the app's real screen, which would itself be in this language. Use macOS terminology for this language. Localise times to the region's convention (24-hour or AM/PM), weekday and day labels, and give the fake meeting titles and calendar name natural local equivalents. Key names `Return` and `Esc` stay as macOS labels them in this language.

`demo.starts` must contain the number 42 in ASCII digits (a script counts it down), even in languages that use other numerals.

## SEO (`meta`)

`home_title`, `support_title`, `privacy_title`: 60 characters at most. `home_desc`, `support_desc`, `privacy_desc`: 110 to 160 characters. Write them fresh for searchers in this language, not as translations of the English.

## Finish

Run `python3 scripts/check-i18n.py <code>` from the repository root and fix everything it reports. Do not edit any other file. Reply with one line: the code and "ok", or what you could not fix.
