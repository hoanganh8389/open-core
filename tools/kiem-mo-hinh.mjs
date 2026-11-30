#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-30 11:25 PM Johnny Chu - Chu Hoàng Anh] R-PLAT-6 — bộ duyệt MỌI trạng thái tới được (BFS, có giới hạn) cho mô hình ở docs/models/*.model.mjs.
// Cùng ngữ nghĩa với đặc tả TLA+ đặt cạnh mô hình (chạy bằng TLC khi máy có Java); bộ này chạy trong pnpm test, không cần Java, và gọi ĐÚNG các hàm luật
// thật của @bizcity/contracts (decideTransition / decideIncomingChange / decideLocalWrite / decideApply) — mô hình kiểm chính mã đang chạy, không kiểm bản sao.
//   node tools/kiem-mo-hinh.mjs                 duyệt mọi mô hình; vi phạm bất biến ⇒ in vết (chuỗi bước từ trạng thái đầu) và thoát 1
//   node tools/kiem-mo-hinh.mjs --mo-hinh <tên> chỉ một mô hình; --bien-the <tên> chọn biến thể (vd giao thức cũ để tái hiện lỗi)
// Mô hình khai: { name, variants?: { [tên]: opts }, init(opts) ⇒ state[], next(state, opts) ⇒ [{ action, state }], invariants: { [tên]: (state) ⇒ true | chuỗi lý do } }.
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const here = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const MAX = Number(opt('--toi-da') ?? 200_000);
const key = (s) => JSON.stringify(s);

/** Duyệt BFS; trả { states, edges, violation?: { invariant, reason, trace } } */
export async function explore(model, opts = {}) {
  const seen = new Map(); // key ⇒ { parent, action }
  const queue = [];
  for (const s of model.init(opts)) { const k = key(s); if (!seen.has(k)) { seen.set(k, { parent: null, action: 'khởi đầu', state: s }); queue.push(s); } }
  let edges = 0;
  const check = (s) => { for (const [name, inv] of Object.entries(model.invariants)) { const r = inv(s, opts); if (r !== true) return { invariant: name, reason: String(r) }; } return null; };
  const trace = (k) => { const out = []; for (let cur = k; cur; cur = seen.get(cur).parent) out.unshift({ action: seen.get(cur).action, state: seen.get(cur).state }); return out; };
  for (const s0 of queue) { const v = check(s0); if (v) return { states: seen.size, edges, violation: { ...v, trace: trace(key(s0)) } }; }
  for (let i = 0; i < queue.length; i++) {
    if (seen.size > MAX) throw new Error(`${model.name}: quá ${MAX} trạng thái — thu nhỏ giới hạn của mô hình`);
    const s = queue[i];
    for (const { action, state } of model.next(s, opts)) {
      edges++;
      const k = key(state);
      if (seen.has(k)) continue;
      seen.set(k, { parent: key(s), action, state });
      const v = check(state);
      if (v) return { states: seen.size, edges, violation: { ...v, trace: trace(k) } };
      queue.push(state);
    }
  }
  return { states: seen.size, edges };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const dir = path.join(here, 'docs/models');
  const only = opt('--mo-hinh');
  const files = readdirSync(dir).filter((f) => f.endsWith('.model.mjs') && (!only || f.startsWith(only)));
  let bad = 0;
  for (const f of files) {
    const model = (await import(pathToFileURL(path.join(dir, f)).href)).default;
    const variants = opt('--bien-the') ? { [opt('--bien-the')]: model.variants[opt('--bien-the')] } : { mac_dinh: model.variants?.mac_dinh ?? {} };
    for (const [vn, vo] of Object.entries(variants)) {
      const r = await explore(model, vo);
      if (!r.violation) { console.log(`✓ ${model.name} [${vn}]: ${r.states} trạng thái, ${r.edges} bước — mọi bất biến giữ`); continue; }
      bad++;
      console.log(`✗ ${model.name} [${vn}]: vi phạm "${r.violation.invariant}" — ${r.violation.reason}`);
      r.violation.trace.forEach((t, i) => console.log(`   ${String(i).padStart(2)}. ${t.action}  ⇒ ${JSON.stringify(t.state)}`));
    }
  }
  console.log(`kiem-mo-hinh: ${files.length} mô hình — ${bad ? 'KHÔNG ĐẠT' : 'ĐẠT'}`);
  process.exit(bad ? 1 : 0);
}
