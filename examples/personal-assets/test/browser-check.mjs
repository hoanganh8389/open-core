#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-03 07:38 PM Johnny Chu - Chu Hoàng Anh] DX-P0 — drive a REAL browser (headless Edge / Chrome over the DevTools protocol, no extra dependency) through the user's flow.
/**
 *   node examples/personal-assets/test/browser-check.mjs http://127.0.0.1:8140/ --out <dir>     # mockup
 *   node examples/personal-assets/test/browser-check.mjs http://127.0.0.1:8141/ --out <dir>     # running app (adds: reload ⇒ record still there)
 *   EDGE=<path to msedge / chrome> to override the browser. No browser found ⇒ prints SKIP and exits 0 with "skipped": true (a SKIP is not a PASS).
 *
 * Steps: dashboard shows count + total → list shows rows → search → form rejects a decimal price with the field message → form creates an asset →
 * detail opens → (app mode) page reload still shows it. Screenshots of each step go to --out. Prints one JSON line with every step and its time.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

const { positionals, values: opt } = parseArgs({ allowPositionals: true, options: { out: { type: 'string' }, name: { type: 'string' } } });
const base = (positionals[0] ?? 'http://127.0.0.1:8140/').replace(/\/?$/, '/');
const out = opt.out ?? mkdtempSync(path.join(tmpdir(), 'pa-browser-'));
mkdirSync(out, { recursive: true });
const browser = [process.env.EDGE, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && existsSync(p));
if (!browser) { console.log(JSON.stringify({ skipped: true, reason: 'no Edge / Chrome found (set EDGE=…)' })); process.exit(0); }

const profile = mkdtempSync(path.join(tmpdir(), 'pa-profile-'));
const proc = spawn(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1280,860', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((ok, no) => {
  let buf = ''; const t = setTimeout(() => no(new Error('browser did not start in 20 s')), 20000);
  proc.stderr.on('data', (d) => { buf += d; const m = /DevTools listening on (ws:\/\/\S+)/.exec(buf); if (m) { clearTimeout(t); ok(m[1]); } });
});
const port = new URL(wsUrl).port;
const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((ok) => ws.addEventListener('open', ok, { once: true }));
let nid = 0; const wait = new Map();
ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } });
const send = (method, params = {}) => new Promise((ok, no) => { const id = ++nid; wait.set(id, (d) => (d.error ? no(new Error(`${method}: ${d.error.message}`)) : ok(d.result))); ws.send(JSON.stringify({ id, method, params })); });
const js = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'page error'); return r.result.value; };
const until = async (expr, what, ms = 10000) => { const end = Date.now() + ms; for (;;) { const v = await js(expr).catch(() => null); if (v) return v; if (Date.now() > end) throw new Error(`timeout waiting for ${what}`); await new Promise((r) => setTimeout(r, 100)); } };
const shot = async (name) => { const { data } = await send('Page.captureScreenshot', { format: 'png' }); const f = path.join(out, `${name}.png`); writeFileSync(f, Buffer.from(data, 'base64')); return f; };
const go = (hash) => js(`location.href = ${JSON.stringify(base + hash)}; true`);
// React inputs: set through the native setter, then fire the event React listens to
const fill = (field, value) => js(`(() => { const el = document.getElementById('bz-f-${field}'); if (!el) throw new Error('no field ${field}');
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); return true; })()`);
const click = (text) => js(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === ${JSON.stringify(text)}); if (!b) throw new Error('no button ${text}'); b.click(); return true; })()`);
const text = () => js('document.body.innerText');

const steps = []; const t0 = performance.now();
const step = async (name, fn) => { const s = performance.now(); try { const detail = await fn(); steps.push({ name, ok: true, ms: Math.round(performance.now() - s), ...(detail ? { detail } : {}) }); } catch (e) { steps.push({ name, ok: false, ms: Math.round(performance.now() - s), error: e.message, screenshot: await shot(`fail-${name}`).catch(() => null) }); throw e; } };
const newName = opt.name ?? `Máy lọc không khí ${Date.now().toString(36)}`;
let mode = 'unknown';
try {
  await send('Page.enable'); await send('Runtime.enable');
  await step('open-dashboard', async () => {
    await send('Page.navigate', { url: `${base}#/tong-quan` });
    await until(`document.body.innerText.includes('Tổng giá mua') && /\\d[\\d.]* ₫/.test(document.body.innerText)`, 'dashboard total');
    mode = await js(`document.querySelector('meta[name="pa-mode"]').content`);
    const t = await text(); return { mode, banner: t.split('\n')[0].slice(0, 60), total: /([\d.]+) ₫/.exec(t)?.[1], screenshot: await shot('1-dashboard') };
  });
  await step('list-rows', async () => { await go('#/personal.asset/list'); const n = await until(`document.querySelectorAll('tbody tr').length`, 'list rows'); return { rows: n, screenshot: await shot('2-list') }; });
  await step('search', async () => { await go('#/personal.asset/list?q=xe'); await until(`[...document.querySelectorAll('tbody tr')].length === 1 && document.querySelector('tbody').innerText.includes('Xe máy')`, 'one search hit'); return { q: 'xe', rows: 1 }; });
  await step('form-rejects-decimal-price', async () => {
    await go('#/personal.asset/form'); await until(`!!document.getElementById('bz-f-name')`, 'form');
    await fill('name', 'Thử giá lẻ'); await fill('category', 'other'); await fill('purchased_on', '2026-12-01'); await fill('purchase_price', '1.5');
    await click('Thêm tài sản');
    const msg = await until(`document.querySelector('.bz-invalid .bz-field-error')?.textContent`, 'field error');
    return { message: msg, screenshot: await shot('3-form-error') };
  });
  await step('form-creates-asset', async () => {
    await fill('name', newName); await fill('purchase_price', '3990000');
    await click('Thêm tài sản');
    await until(`!document.getElementById('bz-f-name') && document.body.innerText.includes(${JSON.stringify(newName)})`, 'saved asset visible');
    return { name: newName, hash: await js('location.hash'), screenshot: await shot('4-saved') };
  });
  if (mode === 'app') await step('reload-keeps-record', async () => {
    await go(`#/personal.asset/list?q=${encodeURIComponent(newName)}`); await send('Page.reload', { ignoreCache: true });
    await until(`document.querySelector('tbody')?.innerText.includes(${JSON.stringify(newName)})`, 'record after reload');
    return { screenshot: await shot('5-after-reload') };
  });
  console.log(JSON.stringify({ ok: true, base, mode, browser: path.basename(browser), totalMs: Math.round(performance.now() - t0), steps, out }));
} catch (e) {
  console.log(JSON.stringify({ ok: false, base, mode, error: e.message, steps, out }));
  process.exitCode = 1;
} finally {
  ws.close(); proc.kill();
  await new Promise((r) => setTimeout(r, 300));
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* the browser may still hold files; temp dir */ }
}
