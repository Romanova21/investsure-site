#!/usr/bin/env node
/* Accessibility spot-check of www.investsure.ca (added with the 30.12.2026 audit).
   Usage: node scripts/a11y_check.mjs [en ru uk] [--shots DIR]
   Serves the repo over http on a fresh high port and, for every page at 1280px and 390px:
     - text contrast: every element with its own visible text is measured against the composited background
       of its ancestors (WCAG 2.x: >= 4.5:1, or >= 3:1 for text >= 24px / bold >= 18.66px); gradients and
       images are skipped and listed; the smallest ratio per page is printed;
     - font size: no visible text below 11px (computed);
     - skip link: the first focusable element is a.skip[href="#main"], <main id="main"> exists, the link becomes visible on focus;
     - heading order: no level is skipped going down (h2 -> h4 fails), exactly one h1;
     - every <img> has width and height attributes.
   --shots DIR writes the home-page hero at 1280 and 390 (fix_main_hero_desktop_<date>.png / fix_main_hero_phone_<date>.png).
   Exit 1 on any failure. */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
const PW_CORE = process.env.PW_CORE || "/home/client/tools/pw/node_modules/playwright-core";
const CHROME = process.env.CHROME || "/home/client/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const { chromium } = require(PW_CORE);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const langs = args.filter(a => /^(en|ru|uk)$/.test(a)); if (!langs.length) langs.push("en", "ru", "uk");
const shotsDir = args.includes("--shots") ? args[args.indexOf("--shots") + 1] : null;
const date = new Date().toISOString().slice(0, 10);
const PORT = 9300 + Math.floor(Math.random() * 200);
const BASE = `http://127.0.0.1:${PORT}/`;
const PAGES = ["index.html", "insurance.html", "calculator.html", "articles.html", "for-brokers.html", "privacy.html",
  "articles/first-time-home-buyer-manitoba-2027.html", "articles/mortgage-renewal-2027.html", "articles/newcomer-mortgage-manitoba.html"];
const failures = [];
const fail = (m) => { failures.push(m); console.log("  FAIL " + m); };

/* runs in the page */
function audit() {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(",").map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const over = (top, bot) => { const a = top.a + bot.a * (1 - top.a); if (!a) return { r: 0, g: 0, b: 0, a: 0 }; return { r: (top.r * top.a + bot.r * bot.a * (1 - top.a)) / a, g: (top.g * top.a + bot.g * bot.a * (1 - top.a)) / a, b: (top.b * top.a + bot.b * bot.a * (1 - top.a)) / a, a }; };
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const lum = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const ratio = (f, b) => { const x = lum(f), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const sel = (el) => { const bits = []; let e = el; for (let i = 0; e && e !== document.body && i < 4; i++, e = e.parentElement) bits.unshift(e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (e.classList.length ? "." + [...e.classList].slice(0, 2).join(".") : "")); return bits.join(">"); };
  const visible = (el) => { const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden") return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const out = { contrast: [], small: [], skipped: [], headings: [], imgs: [] };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
  for (let el = walker.nextNode(); el; el = walker.nextNode()) {
    if (/^(SCRIPT|STYLE|SVG|PATH|NOSCRIPT|TEMPLATE)$/.test(el.tagName) || el.closest("svg")) continue;
    if (el.closest("[hidden]") || el.closest("[aria-hidden='true']")) continue;
    const text = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join("").trim();
    const isInput = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName);
    if (!text && !isInput) continue;
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize), weight = parseInt(cs.fontWeight, 10) || 400;
    if (size < 11) out.small.push({ s: sel(el), size, text: text.slice(0, 30) });
    /* foreground: colour with the element's own opacity chain */
    let fg = parse(cs.color), op = 1, e = el;
    while (e && e !== document.documentElement) { op *= parseFloat(getComputedStyle(e).opacity) || 1; e = e.parentElement; }
    if (op < 0.05) continue; /* not revealed yet (.rv) — handled by forcing .is-in before the audit */
    /* background: composite ancestors from the element up, stop at the first opaque layer */
    let bg = { r: 255, g: 255, b: 255, a: 0 }, layers = [], unknown = false;
    for (e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.backgroundImage && s.backgroundImage !== "none") { unknown = true; break; }
      const c = parse(s.backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
    }
    if (unknown) { out.skipped.push(sel(el)); continue; }
    if (!layers.length || layers[layers.length - 1].a < 1) layers.push({ r: 255, g: 255, b: 255, a: 1 });
    bg = layers.reduceRight((acc, l) => over(l, acc), { r: 255, g: 255, b: 255, a: 1 });
    let f = fg; if (f.a < 1 || op < 1) f = over({ ...f, a: f.a * op }, bg);
    const r = ratio(f, bg);
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    out.contrast.push({ s: sel(el), r: +r.toFixed(2), need: large ? 3 : 4.5, size, text: text.slice(0, 30), fg: cs.color, bg: `rgb(${bg.r | 0},${bg.g | 0},${bg.b | 0})` });
  }
  out.headings = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(h => !h.closest("[hidden]")).map(h => ({ l: +h.tagName[1], t: h.textContent.trim().slice(0, 40) }));
  out.imgs = [...document.querySelectorAll("img")].map(i => ({ src: i.getAttribute("src"), w: i.getAttribute("width"), h: i.getAttribute("height") }));
  const first = document.body.querySelector("a[href],button,input,select,textarea,[tabindex]:not([tabindex='-1'])");
  out.first = first ? first.outerHTML.slice(0, 80) : null;
  out.main = !!document.querySelector("main#main");
  return out;
}

const srv = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", ROOT], { stdio: "ignore" });
await new Promise(r => setTimeout(r, 700));
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
try {
  for (const lang of langs) {
    console.log(`== ${lang}`);
    for (const rel of PAGES) {
      const url = BASE + (lang === "en" ? "" : lang + "/") + rel;
      const tag = `${lang}/${rel}`;
      let worst = 99, worstWhat = "", smallest = 99, smallWhat = "";
      for (const width of [1280, 390]) {
        const page = await browser.newPage({ viewport: { width, height: width > 600 ? 900 : 844 } });
        await page.goto(url, { waitUntil: "load" });
        /* freeze reveal/entrance animations so colours are measured in their final state */
        await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
        await page.evaluate(() => { document.querySelectorAll(".rv, #flow").forEach(n => n.classList.add("is-in")); });
        await page.waitForTimeout(250);
        const a = await page.evaluate(audit);
        for (const c of a.contrast) {
          if (c.r < worst) { worst = c.r; worstWhat = `${c.s} "${c.text}" ${c.fg} on ${c.bg} @${width}`; }
          if (c.r < c.need) fail(`${tag} @${width}: contrast ${c.r}:1 < ${c.need} — ${c.s} "${c.text}" ${c.fg} on ${c.bg} (${c.size}px)`);
        }
        for (const s of a.small) { fail(`${tag} @${width}: ${s.size}px text — ${s.s} "${s.text}"`); }
        const smallAll = a.contrast.map(c => c.size); const mn = Math.min(...smallAll);
        if (mn < smallest) { smallest = mn; smallWhat = a.contrast.find(c => c.size === mn).s + " @" + width; }
        if (width === 1280) {
          if (!a.main) fail(`${tag}: no <main id="main">`);
          if (!a.first || !/class="skip"/.test(a.first) || !/href="#main"/.test(a.first)) fail(`${tag}: first focusable is not the skip link: ${a.first}`);
          const h1s = a.headings.filter(h => h.l === 1).length; if (h1s !== 1) fail(`${tag}: ${h1s} visible h1`);
          let prev = 0; for (const h of a.headings) { if (h.l > prev + 1 && prev) fail(`${tag}: heading skips h${prev} -> h${h.l} at "${h.t}"`); prev = h.l; }
          for (const i of a.imgs) if (!i.w || !i.h) fail(`${tag}: <img src="${i.src}"> without width/height`);
          if (a.skipped.length) console.log(`  note ${tag}: ${a.skipped.length} text node(s) over gradients skipped: ${[...new Set(a.skipped)].slice(0, 4).join(", ")}`);
          /* skip link becomes visible on focus */
          await page.keyboard.press("Tab");
          const vis = await page.evaluate(() => { const a = document.activeElement; if (!a || !a.classList.contains("skip")) return "focus on " + (a && a.outerHTML.slice(0, 60)); const r = a.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.width > 40 ? "ok" : `rect ${r.left},${r.top},${r.width}`; });
          if (vis !== "ok") fail(`${tag}: skip link on Tab: ${vis}`);
          /* and it moves focus/scroll to main */
          await page.keyboard.press("Enter"); await page.waitForTimeout(100);
          const target = await page.evaluate(() => location.hash);
          if (target !== "#main") fail(`${tag}: skip link went to ${target}`);
        }
        await page.close();
        if (shotsDir && rel === "index.html" && lang === "en") {
          /* a fresh load with the real animations: wait for the headline to rise, then shoot the hero */
          const shot = await browser.newPage({ viewport: { width, height: width > 600 ? 1000 : 1500 } });
          await shot.goto(url, { waitUntil: "load" });
          await shot.waitForTimeout(1600);
          const box = await (await shot.$(".hero")).boundingBox();
          const h = Math.min(Math.ceil(box.y + box.height + (width > 600 ? 60 : 40)), width > 600 ? 1000 : 1500);
          await shot.screenshot({ path: path.join(shotsDir, `fix_main_hero_${width > 600 ? "desktop" : "phone"}_${date}.png`), clip: { x: 0, y: 0, width, height: h } });
          /* the quick-calc labels must not overlap each other */
          const overlap = await shot.evaluate(() => { const ls = [...document.querySelectorAll(".qc-form label > span")].map(s => s.getBoundingClientRect()); for (let i = 1; i < ls.length; i++) if (ls[i - 1].right > ls[i].left + 0.5 && ls[i - 1].top < ls[i].bottom && ls[i - 1].bottom > ls[i].top) return `${Math.round(ls[i - 1].right)} > ${Math.round(ls[i].left)}`; return "ok"; });
          if (overlap !== "ok") fail(`${tag} @${width}: quick-calc labels overlap (${overlap})`);
          const h1 = await shot.evaluate(() => { const el = document.querySelector("h1 .rise > i"); if (!el) return "ok"; const r = el.getBoundingClientRect(), p = el.parentElement.getBoundingClientRect(); return r.bottom <= p.bottom + 1 ? "ok" : "headline still hidden"; });
          if (h1 !== "ok") fail(`${tag} @${width}: ${h1}`);
          await shot.close();
        }
      }
      console.log(`  ${tag}: min contrast ${worst}:1 (${worstWhat}); smallest text ${smallest}px (${smallWhat})`);
    }
  }
} finally {
  await browser.close();
  srv.kill();
}
if (failures.length) { console.log(`\n${failures.length} a11y problem(s)`); process.exit(1); }
console.log("\na11y checks passed");
