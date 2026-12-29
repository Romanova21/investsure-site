# Investsure Financial Inc. — website

A static site: plain HTML, CSS and JavaScript written into the page itself.
There is no server code, no database and no build step. Whatever is in this
folder is the whole site.

## Files

| File | What it is |
|---|---|
| `index.html` | The site — every section, and the broker data near the bottom of the file |
| `privacy.html` | Privacy policy (PIPEDA) |
| `calculator.html`, `calculator.js` | Mortgage calculator page and the engine (also used by the quick card on the home page) |
| `insurance.html`, `for-brokers.html`, `articles.html`, `articles/` | Insurance, broker programs, the article list and the articles |
| `ru/`, `uk/` | Russian and Ukrainian versions of every page, same folder layout as the root (see "Languages") |
| `i18n/en.js`, `i18n/ru.js`, `i18n/uk.js` | The strings the scripts show (calculator labels, notes and warnings, the quick card), one file per language |
| `i18n/GLOSSARY.md` | en / ru / uk terminology (mortgage and insurance); the reference for any new text |
| `scripts/check_i18n.mjs` | Quality gate: the three versions of every page have the same ids, anchors, links and images, correct hreflang, no untranslated English |
| `scripts/browser_check.mjs` | Headless Chromium: every page in every language renders, both calculators compute, the phone menu opens, no console errors |
| `*.jpg`, `*.png`, `*.webp` | Photographs and the logo |

## Languages

English is the default and lives at the root. Russian lives under `ru/` and Ukrainian under
`uk/`; each folder mirrors the root file for file (`ru/index.html`, `ru/calculator.html`,
`ru/articles/mortgage-renewal-2027.html`, and the same under `uk/`). Only HTML is duplicated:
styles, scripts, images and `calculator.js` are shared from the root and referenced with relative
paths (`../site.css` from `ru/index.html`, `../../site.css` from `ru/articles/*.html`).

Every page carries `<html lang>`, a canonical URL, four `hreflang` links (en, ru, uk and
`x-default` = en), `og:locale`, JSON-LD with `inLanguage`, and a small switcher in the header
(`nav.lang`, "EN · RU · UK") that links to the same page in the other languages. `sitemap.xml`
lists all 24 URLs with `xhtml:link` alternates; `llms.txt` lists the Russian and Ukrainian pages.

Texts produced by scripts live in `i18n/<lang>.js`, which defines `window.I18N` and is included
immediately before `calculator.js` on the home page and the calculator page. `calculator.js` keeps
its English strings as the default and uses `I18N.calc` when present; money and percentages are
formatted with `toLocaleString(I18N.locale)`: `en-CA`, `ru-RU`, `uk-UA`. The numbers are the same
in every language. Russian and Ukrainian menu labels are longer, so `site.css` switches those pages
to the hamburger menu below 1240px instead of 1060px (`html[lang="ru"]`, `html[lang="uk"]`).

To add a page in all three languages: write the English page at the root with canonical, hreflang,
`og:locale` and the switcher copied from a neighbouring page; copy it to `ru/` and `uk/`, set
`<html lang>`, canonical, `og:url`, `og:locale`, the switcher links and the asset paths, translate
every visible string and the JSON-LD text fields (terms: `i18n/GLOSSARY.md`); add the three URLs to
`sitemap.xml` and the ru/uk URLs to `llms.txt`; add the page to `PAGES` in both scripts; run
`node scripts/check_i18n.mjs` (must pass) and `node scripts/browser_check.mjs`.

## Preview

Until the domain is switched, the site is visible at
https://romanova21.github.io/investsure-site/ — every push to `main` shows there
within a minute or two. Both pages name `https://www.investsure.ca/` as their
canonical address, so search engines credit the real domain, not the preview.

## Putting it online

The domain `investsure.ca` is registered at GoDaddy (DNS servers
`ns07/ns08.domaincontrol.com`). There are two ways to publish; choose one.

### Option A — point the domain at this repository (recommended, done once)

In GoDaddy → My Products → investsure.ca → DNS, change only these records:

| Type | Name | Value | Action |
|---|---|---|---|
| A | `@` | `50.63.179.127` | delete (the old hosting) |
| A | `@` | `185.199.108.153` | add |
| A | `@` | `185.199.109.153` | add |
| A | `@` | `185.199.110.153` | add |
| A | `@` | `185.199.111.153` | add |
| CNAME | `www` | `romanova21.github.io` | change (now it points to `@`) |

Then, in this repository: Settings → Pages → Custom domain `www.investsure.ca`,
and tick "Enforce HTTPS" once GitHub has issued the certificate (it does that
itself, usually within an hour). From then on every change is a push to `main`;
nobody needs the GoDaddy account again.

### Option B — upload the files to the GoDaddy hosting

Copy every file except `README.md` and `.gitignore` into the web root of the
hosting account (`public_html` on cPanel). Then issue an SSL certificate and turn
on the redirect from `http://` to `https://` — the certificate on investsure.ca
expired in August 2023. Every later change has to be uploaded the same way.

### Either way

Do not touch the MX and TXT records: the mail for `info@investsure.ca` runs
through Microsoft 365 and is not part of the website.

## Editing a broker

Open `index.html` and find `var BROKERS = [`. Each broker is one block:
name, role, photo file, email, phone, Instagram handle, website, languages,
a short biography and three bullet points. An empty value means the row simply
does not appear on the page.
