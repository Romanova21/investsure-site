#!/usr/bin/env node
/* i18n quality gate for www.investsure.ca (ported from insurance.investsure.ca).
   Usage: node scripts/check_i18n.mjs [--verbose] [--lang ru,uk] [--page index.html,calculator.html]
   For every page triple (en at the root, ru/, uk/):
     - same set of id attributes and of in-page anchor targets;
     - same external links (http/https/mailto/tel), same count, identical URLs — except the per-language variants
       below (wa.me ?text=, mailto ?subject=, the insurance site's ru/ and uk/ folders, the footer social links),
       which are compared on their normalised form and must each be this language's own variant;
     - same number of <img> and the same image files (shared from the root, never copied);
     - every relative href/src resolves to an existing file; every #fragment exists in its target page;
     - <html lang>, canonical, the four hreflang links (en, ru, uk, x-default), og:locale, og:url;
       pages that load calculator.js include i18n/<lang>.js before it and no other language's file;
     - JSON-LD parses, carries inLanguage of the page and the page URL;
     - no untranslated English in ru/uk: a run of 6+ consecutive ASCII words in visible text
       (outside <script>/<style>/comments and href/src/class/style attributes; alt, aria-label,
       title, placeholder and meta content ARE checked) fails, except known fixed names (ALLOW below);
       string literals inside inline <script> blocks (the broker roster, button labels) are checked the same way;
     - lists the longest remaining Latin-script fragments per language for a human look.
   Exit code 1 on any failure. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://www.investsure.ca/";
const argv = process.argv.slice(2);
const VERBOSE = argv.includes("--verbose");
const opt = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : null; };
const ALL_LANGS = ["en", "ru", "uk"];
const LANGS = opt("--lang") ? ["en", ...opt("--lang").split(",").filter(l => l !== "en")] : ALL_LANGS;
const ALL_PAGES = [
  { file: "index.html", canon: "" },
  { file: "insurance.html", canon: "insurance.html" },
  { file: "calculator.html", canon: "calculator.html" },
  { file: "articles.html", canon: "articles.html", extraHeadings: { ru: 1, uk: 1 } }, /* the CUAET article (ru/uk only) adds one card = one h2 */
  { file: "for-brokers.html", canon: "for-brokers.html" },
  { file: "privacy.html", canon: "privacy.html" },
  { file: "articles/first-time-home-buyer-manitoba-2027.html", canon: "articles/first-time-home-buyer-manitoba-2027.html" },
  { file: "articles/mortgage-renewal-2027.html", canon: "articles/mortgage-renewal-2027.html" },
  { file: "articles/newcomer-mortgage-manitoba.html", canon: "articles/newcomer-mortgage-manitoba.html" },
  { file: "articles/down-payment-without-surprises.html", canon: "articles/down-payment-without-surprises.html" },
  { file: "articles/bank-said-no-what-next.html", canon: "articles/bank-said-no-what-next.html" },
  { file: "articles/self-employed-mortgage-canada.html", canon: "articles/self-employed-mortgage-canada.html" },
  /* langs: a page that exists only in some languages (no English version). Parity is then checked against the first listed
     language; hreflang/sitemap carry only these languages and x-default points at xDefault; the switcher link of a missing
     language goes to that language's articles index. */
  { file: "articles/cuaet-mortgage-preparation.html", canon: "articles/cuaet-mortgage-preparation.html", langs: ["ru", "uk"], xDefault: "uk" },
  /* third batch of 30.12 (built by tools/build_articles_1230.mjs from inbox_own/<slug>.meta.json), en/ru/uk each */
  { file: "articles/prepayment-penalty-posted-rate.html", canon: "articles/prepayment-penalty-posted-rate.html" },
  { file: "articles/cashback-mortgage-true-cost.html", canon: "articles/cashback-mortgage-true-cost.html" },
  { file: "articles/duplex-5-percent-down.html", canon: "articles/duplex-5-percent-down.html" },
  { file: "articles/purchase-plus-improvements.html", canon: "articles/purchase-plus-improvements.html" },
  { file: "articles/between-approval-and-closing.html", canon: "articles/between-approval-and-closing.html" },
  { file: "articles/appraisal-below-purchase-price.html", canon: "articles/appraisal-below-purchase-price.html" },
  { file: "articles/porting-insured-mortgage.html", canon: "articles/porting-insured-mortgage.html" },
  { file: "articles/collateral-charge-and-heloc.html", canon: "articles/collateral-charge-and-heloc.html" },
  { file: "articles/fixed-vs-variable-by-budget.html", canon: "articles/fixed-vs-variable-by-budget.html" },
  { file: "articles/fhsa-and-home-buyers-plan.html", canon: "articles/fhsa-and-home-buyers-plan.html" }
];
const PAGES = opt("--page") ? ALL_PAGES.filter(p => opt("--page").split(",").includes(p.file)) : ALL_PAGES;
const FILTERED = LANGS.length !== 3 || PAGES.length !== ALL_PAGES.length;
/* Fixed names that legitimately stay in English on ru/uk pages */
const ALLOW = [
  "Investsure Financial Inc.", "Investsure Financial", "CENTUM Financial Group", "Centum Financial Group Inc.", "CENTUM Optimus Awards",
  "Manitoba Financial Services Agency", "Real Estate Council of Alberta", "Optimus Diamond 2025", "Optimus Diamond",
  "Canada Guaranty", "Associate Program", "Pro Plus", "Campbell St., Winnipeg, MB", "O.A.C. E.&O.E.", "O.A.C. E.&amp;O.E.",
  "Notice of Assessment", "Home Buyers' Plan", "First Home Savings Account", "Tax-Free Savings Account",
  "Marianna Fradkov", "Natalia Tsarenko", "Nina Ostrozhko", "Oleksii Shramko", "Ievgeniia Popelo",
  "CFP, CPA, CMA, MBA", "Cormorant Garamond", "Archivo", "Owner / Mortgage Broker"
];
/* Footer .social links per language (knowledge/SOCIAL_LINKS_2026-12-30.md): exact URLs, this order; English has no Facebook */
const SOCIAL = {
  en: ["https://www.instagram.com/investsure.ca/", "https://www.facebook.com/investsure"],
  ru: ["https://www.instagram.com/mortgage_ca_rus/", "https://www.facebook.com/profile.php?id=61597585591100"],
  uk: ["https://www.instagram.com/mortgage_ca/", "https://www.facebook.com/profile.php?id=61597650268198", "https://facebook.com/groups/883407731067248", "https://t.me/MortgageBrokerCA"]
};

/* Per-language variants of otherwise identical external links (UX review 30.12.2026 §4, items 1, 2, 4, 11).
   Link parity with English is checked on the normalised form (parityKey); the variant itself must be in this language's list. */
const WA_TEXT = { /* allowed ?text= values of https://wa.me/12042991277 links: [client, mortgage agent] */
  en: ["Hello%20Investsure%20Financial%20Inc.%2C%20I%20would%20like%20to%20talk%20about%20a%20mortgage.",
       "Hello%20Investsure%20Financial%20Inc.%2C%20I%20am%20a%20licensed%20mortgage%20agent%20and%20would%20like%20to%20talk%20about%20joining%20the%20brokerage."],
  ru: [encodeURIComponent("Здравствуйте, Investsure Financial Inc. Хочу обсудить ипотеку."),
       encodeURIComponent("Здравствуйте, Investsure Financial Inc. Я лицензированный ипотечный агент, хочу обсудить работу с вашей брокерской компанией.")],
  uk: [encodeURIComponent("Доброго дня, Investsure Financial Inc. Хочу обговорити іпотеку."),
       encodeURIComponent("Доброго дня, Investsure Financial Inc. Я ліцензований іпотечний агент, хочу обговорити співпрацю з вашою брокерською компанією.")]
};
const MAIL_SUBJECT = { /* allowed ?subject= values of mailto:info@investsure.ca links */
  en: [encodeURIComponent("Joining Investsure Financial Inc. as a mortgage agent")],
  ru: [encodeURIComponent("Присоединение к Investsure Financial Inc. в качестве ипотечного агента")],
  uk: [encodeURIComponent("Приєднання до Investsure Financial Inc. як іпотечного агента")]
};
const INSURANCE_SITE = "https://romanova21.github.io/investsure-insurance/"; /* ru/ and uk/ pages link to its ru/ and uk/ folders */
function parityKey(url, lang) {
  let u = url;
  if (lang !== "en" && u.startsWith(INSURANCE_SITE + lang + "/")) u = INSURANCE_SITE + u.slice((INSURANCE_SITE + lang + "/").length);
  if (/^https:\/\/wa\.me\/\d+\?text=/.test(u)) u = u.replace(/\?text=.*$/, "");
  if (/^mailto:[^?]+\?subject=/.test(u)) u = u.replace(/\?subject=.*$/, "");
  return u;
}

const failures = [];
const fail = (m) => failures.push(m);
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const exists = (p) => fs.existsSync(path.join(ROOT, p));
const langFile = (lang, file) => (lang === "en" ? file : `${lang}/${file}`);
const langUrl = (lang, canon) => SITE + (lang === "en" ? "" : lang + "/") + canon;

function attrs(tag) {
  const out = {};
  const re = /([a-zA-Z:-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let m; while ((m = re.exec(tag))) out[m[1].toLowerCase()] = m[3] ?? m[4] ?? m[5] ?? "";
  return out;
}
function allTags(html) {
  const re = /<([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g; const out = []; let m;
  while ((m = re.exec(html))) out.push({ name: m[1].toLowerCase(), raw: m[0], attrs: attrs(m[0]) });
  return out;
}
function decode(s) { return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " "); }

function analyse(lang, page) {
  const file = langFile(lang, page.file);
  if (!exists(file)) { fail(`${file}: missing`); return null; }
  const html = read(file);
  const dir = path.posix.dirname(file);
  /* The language switcher (checked separately below) and the footer .social block (per-language links by design,
     checked against SOCIAL below) are left out of the link parity and "stays in its folder" checks. */
  const socialBlock = (html.match(/<div class="social">[\s\S]*?<\/div>/) || [""])[0];
  const social = [...socialBlock.matchAll(/<a href="([^"]+)"/g)].map(m => m[1]);
  const body = html.replace(/<nav class="lang"[\s\S]*?<\/nav>/g, "").replace(socialBlock, "");
  const tags = allTags(body.replace(/<script\b[\s\S]*?<\/script>/gi, (s) => s.startsWith('<script type="application/ld+json"') ? s : "<script></script>"));
  const ids = new Set(tags.map(t => t.attrs.id).filter(Boolean));
  const anchors = new Set(), external = [], images = [], relLinks = [];
  for (const t of tags) {
    const href = t.attrs.href, src = t.attrs.src;
    for (const [kind, v] of [["href", href], ["src", src]]) {
      if (v === undefined || v === "") continue;
      if (/^(https?:)?\/\//.test(v) || /^(mailto|tel):/.test(v)) { if (kind === "href" && t.name === "a") external.push(v); continue; }
      if (v.startsWith("#")) { anchors.add(v.slice(1)); continue; }
      if (v.startsWith("data:")) continue;
      const [p, frag] = v.split("#");
      const resolved = path.posix.normalize(path.posix.join(dir, p.split("?")[0]));
      relLinks.push({ v, resolved, frag, tag: t.name });
      if (t.name === "img") images.push(resolved);
    }
  }
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const inlineScripts = [...html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*ld\+json)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  return { lang, page, file, html, tags, ids, anchors, external, images, relLinks, ld, inlineScripts, social };
}

/* ---------- visible text extraction for the English-run heuristic ---------- */
function visibleText(html) {
  let s = html.replace(/<script\b[\s\S]*?<\/script>/gi, "\n").replace(/<style\b[\s\S]*?<\/style>/gi, "\n").replace(/<!--[\s\S]*?-->/g, "\n");
  s = s.replace(/<([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g, (all, name) => {
    const a = attrs(all);
    const bits = [];
    for (const k of ["alt", "aria-label", "title", "placeholder", "label"]) if (a[k]) bits.push(a[k]);
    if (name === "meta" && a.content && /^(description|og:title|og:description|twitter:title|twitter:description)$/.test(a.name || a.property || "")) bits.push(a.content);
    return "\n" + bits.join("\n") + "\n";
  });
  return decode(s);
}
/* string literals of inline scripts: the roster data and the labels the scripts write into the page */
function scriptStrings(scripts) {
  const out = [];
  for (const s of scripts) {
    const body = s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
    for (const m of body.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'/g)) {
      const lit = m[1] ?? m[2];
      if (/^[\w\-#.]*$/.test(lit) || /^<[\s\S]*>$/.test(lit) || /^\s*[<>]/.test(lit) || /^(https?:|mailto:|tel:|#|\.\/|\.\.\/)/.test(lit)) continue;
      out.push(lit.replace(/\\u2014/g, "—"));
    }
  }
  return out.join("\n");
}
const WORD = /^[A-Za-z][A-Za-z'’\-]*[,.;:!?)]*$|^\([A-Za-z][A-Za-z'’\-]*[,.;:!?)]*$/;
function englishRuns(text, min) {
  let t = text;
  for (const a of ALLOW) t = t.split(a).join(" § ");
  const runs = [];
  for (const line of t.split(/\n+/)) {
    const toks = line.trim().split(/\s+/).filter(Boolean);
    let cur = [];
    const flush = () => { if (cur.length >= min) runs.push(cur.join(" ")); cur = []; };
    for (const tok of toks) { if (WORD.test(tok)) cur.push(tok); else flush(); }
    flush();
  }
  return runs.sort((a, b) => b.split(" ").length - a.split(" ").length);
}

/* ---------- checks ---------- */
const results = [];
for (const page of PAGES) {
  const pLangs = page.langs || ALL_LANGS;
  const ref = pLangs.includes("en") ? "en" : pLangs[0]; /* parity reference: English, or the first language of a page without English */
  const trio = {};
  for (const lang of LANGS) if (pLangs.includes(lang)) trio[lang] = analyse(lang, page);
  const en = trio[ref];
  if (!en) continue;
  for (const lang of LANGS) {
    const a = trio[lang]; if (!a) continue;
    const tag = a.file;
    const htmlLang = (a.html.match(/<html\s+lang="([^"]+)"/) || [])[1];
    if (htmlLang !== lang) fail(`${tag}: <html lang="${htmlLang}"> expected "${lang}"`);
    const canon = (a.html.match(/<link rel="canonical" href="([^"]+)">/) || [])[1];
    if (canon !== langUrl(lang, page.canon)) fail(`${tag}: canonical ${canon} expected ${langUrl(lang, page.canon)}`);
    const hre = Object.fromEntries([...a.html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(m => [m[1], m[2]]));
    for (const l of ALL_LANGS) {
      if (pLangs.includes(l)) { if (hre[l] !== langUrl(l, page.canon)) fail(`${tag}: hreflang ${l} is ${hre[l]} expected ${langUrl(l, page.canon)}`); }
      else if (hre[l]) fail(`${tag}: hreflang ${l} present but the page has no ${l} version`);
    }
    if (hre["x-default"] !== langUrl(page.xDefault || "en", page.canon)) fail(`${tag}: hreflang x-default is ${hre["x-default"]}`);
    const ogl = (a.html.match(/<meta property="og:locale" content="([^"]+)">/) || [])[1];
    const want = { en: "en_CA", ru: "ru_RU", uk: "uk_UA" }[lang];
    if (ogl !== want) fail(`${tag}: og:locale ${ogl} expected ${want}`);
    const alts = [...a.html.matchAll(/<meta property="og:locale:alternate" content="([^"]+)">/g)].map(m => m[1]).sort().join(",");
    const wantAlts = pLangs.map(l => ({ en: "en_CA", ru: "ru_RU", uk: "uk_UA" }[l])).filter(x => x !== want).sort().join(",");
    if (alts !== wantAlts) fail(`${tag}: og:locale:alternate ${alts || "-"} expected ${wantAlts}`);
    const ogu = (a.html.match(/<meta property="og:url" content="([^"]+)">/) || [])[1];
    if (ogu !== langUrl(lang, page.canon)) fail(`${tag}: og:url ${ogu}`);
    // scripts: i18n before calculator.js
    const iCalc = a.html.search(/<script src="(\.\.\/)*calculator\.js"/);
    if (iCalc >= 0) {
      const iI18n = a.html.indexOf(`i18n/${lang}.js"`);
      if (iI18n < 0) fail(`${tag}: i18n/${lang}.js not included`);
      else if (iI18n > iCalc) fail(`${tag}: i18n/${lang}.js must come before calculator.js`);
    }
    for (const l of ALL_LANGS) if (l !== lang && a.html.includes(`i18n/${l}.js"`)) fail(`${tag}: includes i18n/${l}.js`);
    // language switcher
    const sw = a.html.match(/<nav class="lang"[\s\S]*?<\/nav>/);
    if (!sw) fail(`${tag}: no language switcher`);
    else {
      const links = [...sw[0].matchAll(/<a href="([^"]+)" lang="([^"]+)" hreflang="([^"]+)"( aria-current="true")?>/g)];
      if (links.length !== 3) fail(`${tag}: switcher has ${links.length} links`);
      for (const m of links) {
        const [, href, l, hl, cur] = m;
        if (l !== hl) fail(`${tag}: switcher lang/hreflang mismatch ${l}/${hl}`);
        if ((l === lang) !== !!cur) fail(`${tag}: switcher aria-current wrong on ${l}`);
        const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(a.file), href));
        const expect = pLangs.includes(l) ? langFile(l, page.file) : langFile(l, "articles.html"); /* no page in that language: its articles index */
        if (resolved !== expect) fail(`${tag}: switcher ${l} -> ${resolved}, expected ${expect}`);
      }
      const label = (sw[0].match(/aria-label="([^"]+)"/) || [])[1] || "";
      if (lang !== "en" && !/[Ѐ-ӿ]/.test(label)) fail(`${tag}: switcher aria-label not translated: ${label}`);
    }
    // relative links resolve, fragments exist
    for (const r of a.relLinks) {
      if (!exists(r.resolved)) { fail(`${tag}: ${r.tag} ${r.v} -> ${r.resolved} does not exist`); continue; }
      if (r.frag) {
        const target = r.resolved.endsWith(".html") ? analyse(lang, { file: r.resolved.replace(/^(ru|uk)\//, ""), canon: "" }) : null;
        if (target && !target.ids.has(r.frag)) fail(`${tag}: ${r.v}: no id="${r.frag}" in ${r.resolved}`);
      }
      if (lang !== "en" && /^(ru|uk)\/.*\.(css|js|png|webp|json|jpg|svg|txt)$/.test(r.resolved)) fail(`${tag}: ${r.v} points at a copied asset; use the root one`);
      if (lang !== "en" && r.resolved.endsWith(".html") && !r.resolved.startsWith(lang + "/")) fail(`${tag}: ${r.v} leaves the ${lang}/ folder (links must stay in the same language)`);
    }
    for (const f of a.anchors) if (!a.ids.has(f)) fail(`${tag}: #${f} has no matching id`);
    // JSON-LD
    if (!a.ld.length) fail(`${tag}: no JSON-LD`);
    let anyLang = false, anyUrl = false;
    for (const block of a.ld) {
      let j; try { j = JSON.parse(block); } catch (e) { fail(`${tag}: JSON-LD does not parse: ${e.message}`); continue; }
      const txt = JSON.stringify(j);
      const langs = [...txt.matchAll(/"inLanguage":"([^"]+)"/g)].map(m => m[1]);
      if (langs.length) anyLang = true;
      if (langs.some(l => !l.startsWith(lang))) fail(`${tag}: JSON-LD inLanguage ${langs.join(",")} expected ${lang}*`);
      if (txt.includes(JSON.stringify(langUrl(lang, page.canon)).slice(1, -1))) anyUrl = true;
    }
    if (!anyLang) fail(`${tag}: JSON-LD has no inLanguage`);
    if (!anyUrl) fail(`${tag}: JSON-LD does not mention the page URL ${langUrl(lang, page.canon)}`);
    // footer .social: exactly this language's links, byte-identical, in order; English pages carry no Facebook link at all
    if (a.social.join("\n") !== SOCIAL[lang].join("\n")) fail(`${tag}: .social links are [${a.social.join(", ")}], expected [${SOCIAL[lang].join(", ")}]`);
    const markup = a.html.replace(/<script\b[\s\S]*?<\/script>/gi, ""); // the broker roster builds its Instagram links in a script
    for (const m of markup.matchAll(/<a href="(https:\/\/(?:www\.)?(?:instagram\.com|facebook\.com|t\.me)\/[^"]*)"/g)) if (!SOCIAL[lang].includes(m[1])) fail(`${tag}: social link outside the list for ${lang}: ${m[1]}`);
    // per-language link variants: each must be this language's own
    for (const u of a.external) {
      const wa = u.match(/^https:\/\/wa\.me\/\d+\?text=(.*)$/);
      if (wa && !WA_TEXT[lang].includes(wa[1])) fail(`${tag}: WhatsApp text is not the ${lang} one: ${decodeURIComponent(wa[1]).slice(0, 60)}`);
      const ms = u.match(/^mailto:[^?]+\?subject=(.*)$/);
      if (ms && !MAIL_SUBJECT[lang].includes(ms[1])) fail(`${tag}: mailto subject is not the ${lang} one: ${decodeURIComponent(ms[1]).slice(0, 60)}`);
      if (u.startsWith(INSURANCE_SITE)) {
        const rest = u.slice(INSURANCE_SITE.length);
        if (lang === "en" && /^(ru|uk)\//.test(rest)) fail(`${tag}: insurance-site link points at another language: ${u}`);
        if (lang !== "en" && !rest.startsWith(lang + "/")) fail(`${tag}: insurance-site link must use the ${lang}/ folder: ${u}`);
      }
    }
    // parity with the reference language (English, or ru for a page without an English version)
    if (lang !== ref) {
      const diff = (A, B) => [...A].filter(x => !B.has(x));
      const mi = diff(en.ids, a.ids), ex = diff(a.ids, en.ids);
      if (mi.length || ex.length) fail(`${tag}: ids differ from English (missing: ${mi.join(",") || "-"}; extra: ${ex.join(",") || "-"})`);
      const ma = diff(en.anchors, a.anchors), ea = diff(a.anchors, en.anchors);
      if (ma.length || ea.length) fail(`${tag}: anchors differ (missing: ${ma.join(",") || "-"}; extra: ${ea.join(",") || "-"})`);
      /* footer-style social links inside the body (e.g. Telegram in the Ukrainian article action block) are per language by design
         and already checked against SOCIAL above; everything else must match English after parityKey normalisation */
      const keyed = (x) => x.external.filter(u => !SOCIAL[x.lang].includes(u)).map(u => parityKey(u, x.lang)).sort();
      const se = keyed(en), sa = keyed(a);
      if (se.length !== sa.length || se.join("\n") !== sa.join("\n")) {
        const only = (A, B) => A.filter(x => !B.includes(x));
        fail(`${tag}: external links differ (${sa.length} vs ${se.length} in English; missing: ${only(se, sa).join(", ") || "-"}; extra: ${only(sa, se).join(", ") || "-"})`);
      }
      if (en.images.length !== a.images.length) fail(`${tag}: ${a.images.length} images, English has ${en.images.length}`);
      const imgSet = (x) => [...new Set(x.images.map(p => p.replace(/^(ru|uk)\//, "")))].sort().join("|");
      if (imgSet(en) !== imgSet(a)) fail(`${tag}: image files differ from English`);
      const enHeads = (en.html.match(/<h[1-4]\b/g) || []).length, aHeads = (a.html.match(/<h[1-4]\b/g) || []).length;
      const extraH = (page.extraHeadings && page.extraHeadings[lang]) || 0;
      if (enHeads + extraH !== aHeads) fail(`${tag}: ${aHeads} headings, ${ref} has ${enHeads}${extraH ? ` (+${extraH} allowed)` : ""}`);
    }
    if (lang !== "en") {
      const title = (a.html.match(/<title>([^<]*)<\/title>/) || [])[1] || "";
      if (!/[Ѐ-ӿ]/.test(title)) fail(`${tag}: <title> is not in ${lang}: ${title}`);
      const desc = (a.html.match(/<meta name="description" content="([^"]*)">/) || [])[1] || "";
      if (!/[Ѐ-ӿ]/.test(desc)) fail(`${tag}: meta description is not in ${lang}`);
      const vis = visibleText(a.html);
      for (const r of englishRuns(vis, 6)) fail(`${tag}: untranslated English: "${r}"`);
      const js = scriptStrings(a.inlineScripts);
      for (const r of englishRuns(js, 4)) fail(`${tag}: untranslated English in inline script: "${r}"`);
      a.fragments = englishRuns(vis + "\n" + js, 3);
    }
    results.push(a);
  }
}

/* copied assets under ru/ or uk/ */
for (const lang of ["ru", "uk"]) {
  const walk = (d) => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
  for (const f of walk(path.join(ROOT, lang))) if (!/\.html$/.test(f)) fail(`${path.relative(ROOT, f)}: only .html belongs under ${lang}/ (assets are shared from the root)`);
}

/* sitemap and llms.txt mention every language page */
if (!FILTERED) {
  const sitemap = exists("sitemap.xml") ? read("sitemap.xml") : "";
  const llms = exists("llms.txt") ? read("llms.txt") : "";
  for (const page of PAGES) for (const lang of (page.langs || ALL_LANGS)) {
    const u = langUrl(lang, page.canon);
    if (!sitemap.includes(`<loc>${u}</loc>`)) fail(`sitemap.xml: no <loc> for ${u}`);
    if (!sitemap.includes(`hreflang="${lang}" href="${u}"`)) fail(`sitemap.xml: no xhtml:link hreflang="${lang}" for ${u}`);
    if (lang !== "en" && !llms.includes(u)) fail(`llms.txt: ${u} not listed`);
  }
}

/* ---------- report ---------- */
const byLang = { ru: [], uk: [] };
for (const r of results) if (r.fragments) byLang[r.lang].push(...r.fragments.map(f => `${r.file}: ${f}`));
console.log(`Pages: ${results.filter(r => r.lang === "en").length} en, ${results.filter(r => r.lang === "ru").length} ru, ${results.filter(r => r.lang === "uk").length} uk`);
for (const page of PAGES) {
  const pick = (l) => results.find(x => x.lang === l && x.page === page);
  if (!pick("en") && !pick("ru") && !pick("uk")) continue;
  const n = (l) => !(page.langs || ALL_LANGS).includes(l) ? "n/a" : (x => x ? `${x.ids.size} ids, ${x.anchors.size} anchors, ${x.external.length} ext, ${x.images.length} img` : "missing")(pick(l));
  console.log(`  ${page.file.padEnd(50)} en: ${n("en")} | ru: ${n("ru")} | uk: ${n("uk")}`);
}
for (const lang of ["ru", "uk"]) {
  if (!LANGS.includes(lang)) continue;
  const list = byLang[lang].sort((a, b) => b.split(" ").length - a.split(" ").length).slice(0, VERBOSE ? 60 : 10);
  console.log(`Longest Latin-script fragments left in ${lang} (3+ words, fixed names excluded):`);
  for (const f of list) console.log("   " + f);
  if (!list.length) console.log("   none");
}
if (failures.length) {
  console.log(`\n${failures.length} problem(s):`);
  for (const f of failures) console.log(" - " + f);
  process.exit(1);
}
console.log("\ni18n checks passed");
