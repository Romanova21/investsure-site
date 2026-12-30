#!/usr/bin/env node
/* Headless-browser check of www.investsure.ca in one or more languages (ported from insurance.investsure.ca).
   Usage: node scripts/browser_check.mjs [en ru uk] [--shots DIR] [--date YYYY-MM-DD]
   Needs: playwright-core (env PW_CORE, default /home/client/tools/pw/node_modules/playwright-core)
          and a Chromium binary (env CHROME, default the Playwright headless shell).
   Serves the repo over http (python3 -m http.server) so the pages load like on a host.
   For every page: h1, nav.main, nav.lang, footer.site present; <html lang> right; the switcher marks the
   current language; no console errors, page errors or failed same-origin requests.
   Home page: the quick-calculator card shows a payment for 400 000 / 20 000 / 4.49 and the note is in the page language.
   Calculator page: price 400000, down 20000, rate 4.49 → the monthly payment equals the engine's number
   ($2,185.13 in en-CA format, $2 185,13 in ru-RU / uk-UA), labels in the page language.
   Phone width (390px): the hamburger toggles nav.main.
   --shots DIR writes main_<lang>_<page>_<date>.png screenshots used for the visual review. */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";

const require = createRequire(import.meta.url);
const PW_CORE = process.env.PW_CORE || "/home/client/tools/pw/node_modules/playwright-core";
const CHROME = process.env.CHROME || "/home/client/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const { chromium } = require(PW_CORE);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const langs = args.filter(a => /^(en|ru|uk)$/.test(a));
if (!langs.length) langs.push("en", "ru", "uk");
const shotsDir = args.includes("--shots") ? args[args.indexOf("--shots") + 1] : null;
const date = args.includes("--date") ? args[args.indexOf("--date") + 1] : new Date().toISOString().slice(0, 10);
const PORT = 8765 + Math.floor(Math.random() * 100);
const BASE = `http://127.0.0.1:${PORT}/`;

const PAGES = ["index.html", "insurance.html", "calculator.html", "articles.html", "for-brokers.html", "privacy.html",
  "articles/first-time-home-buyer-manitoba-2027.html", "articles/mortgage-renewal-2027.html", "articles/newcomer-mortgage-manitoba.html",
  "articles/down-payment-without-surprises.html", "articles/bank-said-no-what-next.html"];
const CYR = /[Ѐ-ӿ]/;
const failures = [];
const fail = (m) => { failures.push(m); console.log("  FAIL " + m); };
const digits = (s) => (s || "").replace(/\D/g, "");

function startServer() {
  const srv = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", ROOT], { stdio: "ignore" });
  return new Promise((resolve) => setTimeout(() => resolve(srv), 700));
}

async function checkPage(browser, lang, rel) {
  const url = BASE + (lang === "en" ? "" : lang + "/") + rel;
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("console", m => { if (m.type() === "error") errors.push("console: " + m.text()); });
  page.on("pageerror", e => errors.push("pageerror: " + e.message));
  page.on("requestfailed", r => { if (r.url().startsWith(BASE)) errors.push("requestfailed: " + r.url()); });
  page.on("response", r => { if (r.url().startsWith(BASE) && r.status() >= 400) errors.push("http " + r.status() + ": " + r.url()); });
  const resp = await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(400);
  const tag = `${lang}/${rel}`;
  if (!resp || resp.status() !== 200) fail(`${tag}: status ${resp && resp.status()}`);
  const htmlLang = await page.getAttribute("html", "lang");
  if (htmlLang !== lang) fail(`${tag}: <html lang> is ${htmlLang}`);
  for (const sel of ["h1", "nav.main", "nav.lang", "footer.site"]) {
    if (!(await page.$(sel))) fail(`${tag}: missing ${sel}`);
  }
  const cur = await page.$eval("nav.lang a[aria-current]", a => a.textContent.trim()).catch(() => null);
  if (!cur || cur.toLowerCase() !== lang) fail(`${tag}: language switcher marks ${cur}, expected ${lang.toUpperCase()}`);
  const h1 = (await page.textContent("h1")) || "";
  if (lang !== "en" && !CYR.test(h1)) fail(`${tag}: h1 not in ${lang}: ${h1}`);
  if (lang === "en" && CYR.test(h1)) fail(`${tag}: h1 unexpectedly Cyrillic`);
  // header must not overflow horizontally
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (over > 0) fail(`${tag}: page is ${over}px wider than the viewport (horizontal overflow)`);
  const navWrapped = await page.evaluate(() => {
    const as = [...document.querySelectorAll("nav.main a")]; if (as.length < 2 || getComputedStyle(as[0].parentElement).display === "none") return false;
    const tops = new Set(as.map(a => Math.round(a.getBoundingClientRect().top))); return tops.size > 1 && getComputedStyle(as[0].parentElement).flexDirection === "row";
  });
  if (navWrapped) fail(`${tag}: desktop menu wraps onto two lines at 1280px`);
  const headerH = await page.$eval("header.site .wrap", w => w.getBoundingClientRect().height);
  if (headerH > 110) fail(`${tag}: header is ${Math.round(headerH)}px tall at 1280px (logo, menu, switcher and button no longer fit on one row)`);

  let result = {};
  if (rel === "index.html") {
    await page.fill("#qcPrice", "400000"); await page.fill("#qcDown", "20000"); await page.fill("#qcRate", "4.49");
    await page.dispatchEvent("#qcRate", "input");
    await page.waitForTimeout(200);
    const pay = await page.textContent("#qcPay"), note = await page.textContent("#qcNote");
    if (digits(pay) !== "2185") fail(`${tag}: quick card shows "${pay}", expected 2185 in locale format`);
    if (lang !== "en" && !CYR.test(note)) fail(`${tag}: quick card note not in ${lang}: ${note}`);
    const expectedPay = await page.evaluate(() => "$" + Math.round(window.InvestsureCalc.compute({ price: 400000, down: 20000, rate: 4.49, amortization: 25, term: 5, frequency: "monthly", province: "MB" }).payment).toLocaleString(window.I18N.locale));
    if (pay.trim() !== expectedPay) fail(`${tag}: quick card "${pay}" differs from engine "${expectedPay}"`);
    result.quick = pay.trim() + " · " + note.trim();
    // roster rendered and in the page language
    const cards = await page.$$eval("#roster .card", cs => cs.length);
    if (cards < 5) fail(`${tag}: roster has ${cards} cards`);
    const cardLink = await page.$eval("#roster .card .card-link", a => a.textContent.trim()).catch(() => "");
    if (lang !== "en" && !CYR.test(cardLink)) fail(`${tag}: roster card link not in ${lang}: ${cardLink}`);
    const chip = await page.$eval("#filters .chip", b => b.textContent.trim()).catch(() => "");
    if (lang !== "en" && !CYR.test(chip)) fail(`${tag}: filter chip not in ${lang}: ${chip}`);
  }
  if (rel === "calculator.html") {
    await page.fill("#price", "400000"); await page.fill("#down", "20000"); await page.fill("#rate", "4.49");
    await page.dispatchEvent("#rate", "input");
    await page.waitForTimeout(200);
    const pay = await page.textContent("#payment");
    if (digits(pay) !== "218513") fail(`${tag}: payment shows "${pay}", expected 2,185.13 in locale format`);
    const expected = await page.evaluate(() => window.InvestsureCalc.money(window.InvestsureCalc.compute({ price: 400000, down: 20000, rate: 4.49, amortization: 25, term: 5, frequency: "monthly", province: "MB" }).payment));
    if (pay.trim() !== expected) fail(`${tag}: payment "${pay}" differs from engine "${expected}"`);
    const label = await page.textContent("#payLabel"), sub = await page.textContent("#paySub"), notes = await page.textContent("#notes"), total = await page.$eval("#closingTable tr.total td", td => td.textContent);
    for (const [k, v] of [["payLabel", label], ["paySub", sub], ["notes", notes], ["closing total", total]]) if (lang !== "en" && !CYR.test(v)) fail(`${tag}: ${k} not in ${lang}: ${v}`);
    if (lang === "en" && (CYR.test(label) || CYR.test(sub) || CYR.test(notes))) fail(`${tag}: English calculator shows Cyrillic`);
    await page.selectOption("#freq", "biweeklyAccel"); await page.waitForTimeout(100);
    const label2 = await page.textContent("#payLabel");
    if (lang !== "en" && !CYR.test(label2)) fail(`${tag}: accelerated label not in ${lang}: ${label2}`);
    await page.selectOption("#freq", "monthly");
    result.calc = pay.trim() + " · " + label.trim() + " · " + sub.trim();
  }
  for (const e of errors) fail(`${tag}: ${e}`);
  if (shotsDir) {
    const name = rel.replace(/\.html$/, "").replace(/[\/-]/g, "").replace("index", "index");
    const map = { "index.html": [1280, 1400], "calculator.html": [1280, 1200], "for-brokers.html": [1280, 1400] };
    if (map[rel]) {
      await page.setViewportSize({ width: map[rel][0], height: map[rel][1] });
      await page.evaluate(() => { document.querySelectorAll(".rv, #flow").forEach(n => n.classList.add("is-in")); });
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(shotsDir, `main_${lang}_${name}_${date}.png`), clip: { x: 0, y: 0, width: map[rel][0], height: map[rel][1] } });
    }
  }
  await page.close();

  // phone: hamburger toggles the menu
  if (rel === "index.html" || rel === "calculator.html") {
    const ph = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await ph.goto(url, { waitUntil: "load" });
    await ph.waitForTimeout(300);
    const overPh = await ph.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overPh > 0) fail(`${tag}: phone page is ${overPh}px wider than the viewport`);
    const visibleBtn = await ph.$eval("#menuBtn", b => getComputedStyle(b).display !== "none");
    if (!visibleBtn) fail(`${tag}: hamburger hidden at 390px`);
    const before = await ph.$eval("#mainNav", n => getComputedStyle(n).display);
    await ph.click("#menuBtn"); await ph.waitForTimeout(150);
    const after = await ph.$eval("#mainNav", n => getComputedStyle(n).display + "|" + n.classList.contains("is-open"));
    if (before !== "none" || !after.startsWith("flex|true")) fail(`${tag}: hamburger toggle before=${before} after=${after}`);
    if (shotsDir && rel === "index.html") {
      await ph.click("#menuBtn"); await ph.waitForTimeout(150);
      await ph.setViewportSize({ width: 390, height: 1200 });
      await ph.evaluate(() => { document.querySelectorAll(".rv, #flow").forEach(n => n.classList.add("is-in")); });
      await ph.waitForTimeout(300);
      await ph.screenshot({ path: path.join(shotsDir, `main_${lang}_index_phone_${date}.png`), clip: { x: 0, y: 0, width: 390, height: 1200 } });
    }
    await ph.close();
  }
  return result;
}

const srv = await startServer();
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
try {
  for (const lang of langs) {
    console.log(`== ${lang}`);
    for (const rel of PAGES) {
      const r = await checkPage(browser, lang, rel);
      const extra = r.quick ? `  quick: ${r.quick}` : r.calc ? `  calc: ${r.calc}` : "";
      console.log(`  ok ${lang}/${rel}${extra}`);
    }
  }
} finally {
  await browser.close();
  srv.kill();
}
if (failures.length) { console.log(`\n${failures.length} browser problem(s)`); process.exit(1); }
console.log("\nbrowser checks passed");
