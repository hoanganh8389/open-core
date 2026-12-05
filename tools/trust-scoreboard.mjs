#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-04 06:46 PM Johnny Chu - Chu Hoàng Anh] TE-1 đợt 5 — Trust Foundation Scoreboard MÁY SINH (đặc tả Trust Engine §11): thước đo docs/trust/trust-rubric.json,
//   bằng chứng do MÁY CHẠY (test thật / máy kiểm thật), không phải chuỗi chữ khai tay như docs/scoreboard/*.
/**
 * Luật tính (§11.3, §11.4):
 *   điểm (bảo thủ) = trọng số PASS / trọng số áp dụng × 100 — UNKNOWN · BLOCKED · SKIPPED · FAIL không có điểm; WARN chỉ có điểm khi phép kiểm khai `warnCounts`;
 *   N/A bỏ khỏi mẫu số CHỈ khi có lý do, và vẫn công bố số lượng / trọng số;
 *   độ phủ = trọng số có kết quả hợp lệ (PASS · FAIL · WARN) / trọng số áp dụng;
 *   blocker = phép kiểm BẮT BUỘC không PASS (kể cả bị bỏ qua / chưa chạy / chưa có bằng chứng / bằng chứng cũ);
 *   "tạm" (provisional) khi độ phủ < 90 % hoặc còn blocker — không cấp chứng nhận;
 *   mỗi phạm vi (core, app:…) tính RIÊNG — điểm của lõi không dùng để bảo đảm cho app.
 * Trụ cột không có phép kiểm nào trong một phạm vi ⇒ một phép kiểm ảo UNKNOWN bắt buộc mang cả trọng số trụ cột (không im lặng bỏ).
 * Bằng chứng cũ: tệp bằng chứng (test / máy kiểm) đổi sau lần đo (sha256 khác) ⇒ UNKNOWN "bằng chứng cũ".
 *
 *   node tools/trust-scoreboard.mjs --run      chạy bằng chứng (cần pnpm -r build + TEST_DATABASE_URL), ghi trust-evidence.json + TRUST-SCOREBOARD.md
 *   node tools/trust-scoreboard.mjs            dựng lại TRUST-SCOREBOARD.md từ bằng chứng đã lưu
 *   node tools/trust-scoreboard.mjs --check    thước đo hợp lệ + bản .md khớp bản dựng lại (không sửa tay) — thoát 1 nếu sai
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUBRIC = 'docs/trust/trust-rubric.json';
const EVIDENCE = 'docs/trust/trust-evidence.json';
const OUT = 'docs/trust/TRUST-SCOREBOARD.md';
export const STATUSES = ['PASS', 'FAIL', 'WARN', 'NOT_APPLICABLE', 'UNKNOWN', 'BLOCKED', 'SKIPPED'];
export const PROVISIONAL_COVERAGE = 90;

/** TAP của `node --test --test-reporter=tap`: chỉ ca cấp đầu (không thụt lề). */
export function parseTap(text) {
  const out = [];
  for (const line of String(text).split(/\r?\n/)) {
    const m = /^(not ok|ok) \d+ - (.*?)(?: # (SKIP|TODO)\b.*)?$/.exec(line);
    if (!m) continue;
    out.push({ name: m[2], status: m[1] === 'not ok' ? 'fail' : m[3] === 'SKIP' ? 'skip' : m[3] === 'TODO' ? 'todo' : 'pass' });
  }
  return out;
}

export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

/**
 * Trạng thái của một phép kiểm từ bằng chứng đã lưu. `current(file)` = sha256 hiện tại của tệp (null nếu không có).
 * Trả { status, reason, tests? }.
 */
export function checkResult(check, evidence, current) {
  const r = rawResult(check, evidence, current);
  // [2026-12-05 02:10 PM Johnny Chu - Chu Hoàng Anh] TE-1 đợt 8 — chính sách T04 (chủ duyệt 2026-12-05): thay đổi phá vỡ ĐÃ CÔNG BỐ mà app chưa nâng = NỢ NÂNG CẤP có hạn chót.
  //   FAIL + `debt` khai trên phép kiểm + lỗi đúng hình đã biết (`require`: chuỗi phải có; `cap`: số lỗi không vượt) + ngày đo ≤ `until` ⇒ WARN
  //   (không điểm, không blocker). Quá hạn, hoặc lỗi khác hình (có lỗi MỚI ngoài nợ đã chấp nhận) ⇒ vẫn FAIL. Ngày so là ngày đo trong bằng chứng (dựng lại tất định).
  const d = check.debt;
  if (r.status !== 'FAIL' || !d) return r;
  const at = String(evidence?.at ?? '').slice(0, 10);
  const shape = (d.require ?? []).every((x) => r.reason.includes(x)) && (!d.cap || Number(new RegExp(d.cap.re).exec(r.reason)?.[1] ?? Infinity) <= d.cap.max);
  if (!shape) return { ...r, reason: `${r.reason} — lỗi KHÁC hình nợ đã chấp nhận (${d.why}) ⇒ không miễn` };
  if (!at || at > d.until) return { ...r, reason: `nợ nâng cấp QUÁ HẠN ${d.until} (${d.why}) — ${r.reason}` };
  return { status: 'WARN', reason: `nợ nâng cấp đã chấp nhận tới ${d.until} (${d.why}) — ${r.reason}`, debt: true };
}

function rawResult(check, evidence, current) {
  const ev = check.evidence;
  if (ev.kind === 'na') return ev.why ? { status: 'NOT_APPLICABLE', reason: ev.why } : { status: 'UNKNOWN', reason: 'N/A không có lý do — không được bỏ khỏi mẫu số' };
  if (ev.kind === 'missing') return { status: 'UNKNOWN', reason: `chưa có bằng chứng: ${ev.why ?? 'chưa khai'}` };
  if (ev.kind === 'tool') {
    const got = evidence?.tools?.[ev.cmd.join(' ')];
    if (!got) return { status: 'UNKNOWN', reason: 'chưa chạy' };
    // [2026-12-04 09:05 PM Johnny Chu - Chu Hoàng Anh] TE-1 đợt 6 — máy kiểm cần điều kiện ngoài (repo app thật) mà lúc đo không có ⇒ SKIPPED (không điểm, blocker), không bao giờ PASS
    if (got.skipped) return { status: 'SKIPPED', reason: `chưa chạy được: ${got.skipped}` };
    const refs = got.refs ? ` · ${Object.entries(got.refs).map(([k, v]) => `${k}@${String(v).slice(0, 10)}`).join(' · ')}` : '';
    const file = ev.cmd[1];
    if (file && got.sha && current(file) !== got.sha) return { status: 'UNKNOWN', reason: `bằng chứng cũ: ${file} đã đổi sau lần đo` };
    // [2026-12-05 02:25 PM Johnny Chu - Chu Hoàng Anh] TE-1 đợt 8 — L-162: thoát 0 mà công cụ tự báo KHÔNG ĐẠT ⇒ FAIL (không bao giờ PASS giả)
    if (got.exit === 0 && got.says === 'KHÔNG ĐẠT') return { status: 'FAIL', reason: `mã thoát 0 nhưng công cụ tự báo KHÔNG ĐẠT${refs}${got.tail ? ` — ${got.tail}` : ''}` };
    return got.exit === 0 ? { status: 'PASS', reason: `mã thoát 0${refs}` } : { status: 'FAIL', reason: `mã thoát ${got.exit}${refs}${got.tail ? ` — ${got.tail}` : ''}` };
  }
  if (ev.kind !== 'test') return { status: 'UNKNOWN', reason: `loại bằng chứng lạ: ${ev.kind}` };
  const got = evidence?.files?.[ev.file];
  if (!got) return { status: 'UNKNOWN', reason: 'chưa chạy' };
  if (current(ev.file) !== got.sha) return { status: 'UNKNOWN', reason: 'bằng chứng cũ: tệp test đã đổi sau lần đo' };
  const all = got.tests ?? [];
  if (!all.length) return { status: 'BLOCKED', reason: got.exit === 0 ? 'tệp không có ca test nào' : `tệp hỏng khi nạp (mã thoát ${got.exit})` };
  let picked = all;
  if (ev.names?.length) {
    picked = all.filter((t) => ev.names.some((n) => t.name.startsWith(n)));
    const lost = ev.names.filter((n) => !all.some((t) => t.name.startsWith(n)));
    if (lost.length) return { status: 'BLOCKED', reason: `không thấy ca: ${lost.join(' · ')}` };
  }
  const n = (s) => picked.filter((t) => t.status === s).length;
  const tests = `${picked.length} ca: ${n('pass')} qua · ${n('fail')} trượt · ${n('skip') + n('todo')} bỏ qua`;
  if (n('fail')) return { status: 'FAIL', reason: tests, tests: picked.length };
  if (n('skip') || n('todo')) return { status: 'SKIPPED', reason: `${tests} — ca bỏ qua không tính là PASS`, tests: picked.length };
  return { status: 'PASS', reason: tests, tests: picked.length };
}

/** Kiểm thước đo; trả danh sách lỗi. */
export function validateRubric(r, exists = (f) => existsSync(path.join(ROOT, f))) {
  const bad = [];
  if (!r.version) bad.push('thiếu version');
  const ids = new Set(r.pillars.map((p) => p.id));
  const total = r.pillars.reduce((s, p) => s + p.weight, 0);
  if (total !== 100) bad.push(`tổng trọng số trụ cột ${total} ≠ 100`);
  const seen = new Set();
  for (const c of r.checks) {
    if (seen.has(c.id)) bad.push(`${c.id}: mã trùng`); seen.add(c.id);
    if (!ids.has(c.pillar)) bad.push(`${c.id}: trụ cột lạ ${c.pillar}`);
    // [2026-12-05 02:10 PM Johnny Chu - Chu Hoàng Anh] TE-1 đợt 8 — nợ nâng cấp phải có lý do + hạn chót (YYYY-MM-DD); cap là regex có nhóm số
    if (c.debt && (!c.debt.why || !/^\d{4}-\d{2}-\d{2}$/.test(c.debt.until ?? ''))) bad.push(`${c.id}: debt phải có why + until (YYYY-MM-DD)`);
    if (c.debt?.cap && (!String(c.debt.cap.re ?? '').includes('(\\d+)') || !(c.debt.cap.max >= 0))) bad.push(`${c.id}: debt.cap cần re có nhóm số (\\d+) + max`);
    if (!(c.weight > 0)) bad.push(`${c.id}: trọng số phải > 0`);
    if (!/^(core|app:[a-z0-9-]+)$/.test(c.scope ?? '')) bad.push(`${c.id}: phạm vi lạ ${c.scope}`);
    if (typeof c.mandatory !== 'boolean') bad.push(`${c.id}: thiếu mandatory`);
    const ev = c.evidence ?? {};
    if (ev.kind === 'test' && !exists(ev.file)) bad.push(`${c.id}: không có tệp test ${ev.file}`);
    if (ev.kind === 'tool' && (!Array.isArray(ev.cmd) || !exists(ev.cmd[1] ?? ''))) bad.push(`${c.id}: lệnh máy kiểm không có tệp`);
    if (ev.kind === 'missing' && !ev.why) bad.push(`${c.id}: 'missing' phải nói vì sao`);
    // [2026-12-04 09:05 PM Johnny Chu - Chu Hoàng Anh] TE-1 đợt 6 — requires.env là tên biến (chữ hoa); refs trỏ biến đã khai
    const envs = ev.requires?.env ?? [];
    if (envs.some((v) => !/^[A-Z][A-Z0-9_]*$/.test(v))) bad.push(`${c.id}: requires.env phải là tên biến môi trường chữ hoa`);
    for (const r of ev.requires?.refs ?? []) if (!Array.isArray(r) || !envs.includes(r[1])) bad.push(`${c.id}: requires.refs ${JSON.stringify(r)} phải trỏ biến trong requires.env`);
    for (const m of (ev.cmd ?? []).join(' ').matchAll(/\$\{([A-Z0-9_]+)\}/g)) if (!envs.includes(m[1])) bad.push(`${c.id}: lệnh dùng \${${m[1]}} chưa khai ở requires.env`);
    if (!['test', 'tool', 'missing', 'na'].includes(ev.kind)) bad.push(`${c.id}: loại bằng chứng lạ ${ev.kind}`);
  }
  return bad;
}

/** Điểm của một phạm vi. `results[checkId]` = { status, reason }. */
export function scoreScope(r, scope, results) {
  const pillars = r.pillars.map((p) => {
    let checks = r.checks.filter((c) => c.pillar === p.id && c.scope === scope).map((c) => ({ ...c, ...results[c.id] }));
    if (!checks.length) checks = [{ id: `${p.id}.(${scope})`, pillar: p.id, scope, mandatory: true, weight: 1, what: 'chưa có phép kiểm nào cho phạm vi này', status: 'UNKNOWN', reason: 'trụ cột chưa có phép kiểm', virtual: true }];
    const appl = checks.filter((c) => c.status !== 'NOT_APPLICABLE');
    const sum = (xs) => xs.reduce((s, c) => s + c.weight, 0);
    const applW = sum(appl);
    const passW = sum(appl.filter((c) => c.status === 'PASS' || (c.status === 'WARN' && c.warnCounts)));
    const covW = sum(appl.filter((c) => ['PASS', 'FAIL', 'WARN'].includes(c.status)));
    return { ...p, checks, applicable: applW > 0, share: applW ? { pass: passW / applW, cov: covW / applW } : null, na: checks.length - appl.length };
  });
  const live = pillars.filter((p) => p.applicable);
  const den = live.reduce((s, p) => s + p.weight, 0);
  const score = den ? (live.reduce((s, p) => s + p.weight * p.share.pass, 0) / den) * 100 : 0;
  const coverage = den ? (live.reduce((s, p) => s + p.weight * p.share.cov, 0) / den) * 100 : 0;
  // [2026-12-05 02:10 PM Johnny Chu - Chu Hoàng Anh] TE-1 đợt 8 — WARN do nợ nâng cấp còn hạn (đã chấp nhận) không phải blocker; WARN khác vẫn là blocker
  const blockers = pillars.flatMap((p) => p.checks.filter((c) => c.mandatory && c.status !== 'PASS' && c.status !== 'NOT_APPLICABLE' && !(c.status === 'WARN' && c.debt)));
  const debts = pillars.flatMap((p) => p.checks.filter((c) => c.status === 'WARN' && c.debt));
  const naChecks = pillars.flatMap((p) => p.checks.filter((c) => c.status === 'NOT_APPLICABLE'));
  return { scope, pillars, score, coverage, blockers, debts, naChecks, excludedWeight: 100 - den, provisional: coverage < PROVISIONAL_COVERAGE || blockers.length > 0 };
}

const r1 = (x) => (Math.round(x * 10) / 10).toFixed(1); // kiem-tien: bỏ qua — điểm phần trăm, không phải tiền

/** Markdown (người đọc). Dựng tất định từ thước đo + bằng chứng. */
export function render(r, evidence, current) {
  const results = Object.fromEntries(r.checks.map((c) => [c.id, checkResult(c, evidence, current)]));
  const scopes = [...new Set(r.checks.map((c) => c.scope))];
  const L = [
    '# Trust Foundation Scoreboard — bản máy sinh',
    '',
    '<!-- SINH TỰ ĐỘNG bởi tools/trust-scoreboard.mjs — không sửa tay; sửa thước đo ở docs/trust/trust-rubric.json rồi chạy lại -->',
    '',
    `Thước đo **${r.version}** (trọng số chờ ADR duyệt). Bằng chứng: ${evidence ? `commit \`${evidence.commit.slice(0, 10)}\`${evidence.dirty ? ' (cây làm việc có thay đổi chưa commit lúc đo)' : ''} · node ${evidence.node} · CSDL thử ${evidence.db ? 'có' : '**không**'} · đo lúc ${evidence.at}` : '**chưa đo** — chạy `node tools/trust-scoreboard.mjs --run`'}.`,
    '',
    'Điểm bảo thủ: chỉ PASS có điểm; bỏ qua / chưa chạy / chưa có bằng chứng / bằng chứng cũ không bao giờ thành PASS. Mỗi phạm vi tính riêng.',
    '',
  ];
  for (const scope of scopes) {
    const s = scoreScope(r, scope, results);
    L.push(`## Phạm vi \`${scope}\``, '');
    L.push(`**Điểm ${r1(s.score)} / 100 · độ phủ ${r1(s.coverage)} % · blocker ${s.blockers.length}${s.provisional ? ' · TẠM (provisional) — không cấp chứng nhận' : ''}**${s.naChecks.length ? ` · N/A ${s.naChecks.length} phép kiểm` : ''}${s.excludedWeight ? ` · ${s.excludedWeight} điểm trụ cột N/A bỏ khỏi mẫu số` : ''}`, '');
    L.push('| Trụ cột | Trọng số | Điểm | Độ phủ | Phép kiểm |', '|---|---:|---:|---:|---|');
    for (const p of s.pillars) {
      const ck = p.checks.map((c) => `${c.status === 'PASS' ? '✓' : c.status === 'NOT_APPLICABLE' ? '–' : c.status === 'WARN' ? '⚠' : '✗'} \`${c.id}\` ${c.status}`).join('<br>');
      L.push(`| ${p.id} ${p.name} | ${p.weight} | ${p.applicable ? r1(p.weight * p.share.pass) : 'N/A'} | ${p.applicable ? `${r1(p.share.cov * 100)} %` : '—'} | ${ck} |`);
    }
    L.push('', `### Blocker (${s.blockers.length})`, '');
    if (!s.blockers.length) L.push('Không có.');
    for (const c of s.blockers) L.push(`- \`${c.id}\` **${c.status}** — ${c.what}: ${c.reason}`);
    // [2026-12-05 02:10 PM Johnny Chu - Chu Hoàng Anh] TE-1 đợt 8 — nợ nâng cấp đã chấp nhận luôn hiện riêng (WARN không bị giấu), kèm hạn chót
    if (s.debts.length) { L.push('', `### Nợ nâng cấp đã chấp nhận (${s.debts.length}) — không điểm, không blocker tới hạn chót`, ''); for (const c of s.debts) L.push(`- \`${c.id}\` **WARN** — ${c.what}: ${c.reason}`); }
    L.push('');
  }
  L.push('## Chi tiết bằng chứng', '', '| Phép kiểm | Phạm vi | Bắt buộc | Trọng số | Trạng thái | Bằng chứng | Ghi chú |', '|---|---|---|---:|---|---|---|');
  for (const c of r.checks) {
    const ev = c.evidence;
    const src = ev.kind === 'test' ? `\`${ev.file}\`${ev.names ? ` (${ev.names.length} ca)` : ''}` : ev.kind === 'tool' ? `\`${ev.cmd.join(' ')}\`` : ev.kind;
    L.push(`| \`${c.id}\` ${c.what} | ${c.scope} | ${c.mandatory ? 'có' : 'không'} | ${c.weight} | ${results[c.id].status} | ${src} | ${results[c.id].reason.replace(/\|/g, '/')} |`);
  }
  L.push('', '## Thay đổi thước đo', '', ...r.changelog.map((x) => `- ${x.version} (${x.date}): ${x.change}`), '');
  return L.join('\n');
}

// ── CLI ───────────────────────────────────────────────────────────────────────
const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const rubric = JSON.parse(readFileSync(path.join(ROOT, RUBRIC), 'utf8'));
  const bad = validateRubric(rubric);
  if (bad.length) { for (const b of bad) console.log(`✗ ${b}`); console.log('KẾT LUẬN: KHÔNG ĐẠT (thước đo sai)'); process.exit(1); }
  const current = (f) => (existsSync(path.join(ROOT, f)) ? sha256(readFileSync(path.join(ROOT, f))) : null);
  let evidence = existsSync(path.join(ROOT, EVIDENCE)) ? JSON.parse(readFileSync(path.join(ROOT, EVIDENCE), 'utf8')) : null;
  if (process.argv.includes('--run')) {
    const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
    // [2026-12-05 02:36 PM Johnny Chu - Chu Hoàng Anh] TE-1 đợt 8 — "cây làm việc có thay đổi" không tính hai tệp ĐẦU RA của chính công cụ (bản .md + bằng chứng lần trước)
    const dirty = git('status', '--porcelain').split(/\r?\n/).filter((l) => l.trim() && !/(^|\s)docs\/trust\/(TRUST-SCOREBOARD\.md|trust-evidence\.json)$/.test(l.trim())).length > 0;
    evidence = { rubric: rubric.version, commit: git('rev-parse', 'HEAD'), dirty, node: process.version, db: !!process.env.TEST_DATABASE_URL, at: new Date().toISOString(), files: {}, tools: {} };
    const files = [...new Set(rubric.checks.filter((c) => c.evidence.kind === 'test').map((c) => c.evidence.file))];
    for (const f of files) {
      const t0 = Date.now();
      const r = spawnSync(process.execPath, ['--test', '--test-concurrency=1', '--test-reporter=tap', f], { cwd: ROOT, encoding: 'utf8', env: process.env, timeout: 600_000, maxBuffer: 64 * 1024 * 1024 });
      const tests = parseTap(r.stdout);
      evidence.files[f] = { sha: current(f), exit: r.status ?? -1, ms: Date.now() - t0, tests };
      console.log(`  ${r.status === 0 ? '✓' : '✗'} ${f} — ${tests.length} ca, ${tests.filter((x) => x.status === 'pass').length} qua (${Math.round((Date.now() - t0) / 1000)} s)`);
    }
    for (const c of rubric.checks.filter((x) => x.evidence.kind === 'tool')) {
      const key = c.evidence.cmd.join(' ');
      if (evidence.tools[key]) continue;
      // [2026-12-04 09:05 PM Johnny Chu - Chu Hoàng Anh] TE-1 đợt 6 — `requires.env`: biến môi trường bắt buộc (đường dẫn repo app thật trên máy đo); thiếu ⇒ ghi skipped.
      //   Lệnh dùng ${BIẾN}; khoá bằng chứng là lệnh CHƯA thay (không ghi đường dẫn máy vào tệp commit); `refs` = commit của repo app (nguồn gốc kết quả).
      const need = c.evidence.requires?.env ?? [];
      const lack = need.filter((v) => !process.env[v]);
      if (lack.length) { evidence.tools[key] = { sha: current(c.evidence.cmd[1]), skipped: `thiếu biến môi trường ${lack.join(', ')}` }; console.log(`  – ${key} (bỏ qua: thiếu ${lack.join(', ')})`); continue; }
      const cmd = c.evidence.cmd.map((x) => x.replace(/\$\{([A-Z0-9_]+)\}/g, (_m, v) => process.env[v] ?? ''));
      const refs = Object.fromEntries((c.evidence.requires?.refs ?? []).map(([name, v, ref]) => [name, spawnSync('git', ['-C', process.env[v], 'rev-parse', ref ?? 'HEAD'], { encoding: 'utf8' }).stdout.trim() || '?']));
      const r = spawnSync(cmd[0] === 'node' ? process.execPath : cmd[0], cmd.slice(1), { cwd: ROOT, encoding: 'utf8', env: process.env, timeout: c.evidence.timeoutMs ?? 600_000, maxBuffer: 256 * 1024 * 1024 });
      // [2026-12-04 09:10 PM Johnny Chu - Chu Hoàng Anh] TE-1 đợt 6 — tóm tắt lỗi: ưu tiên dòng tổng kết (khớp tên / khớp kiểu / trôi nền / KẾT LUẬN), không lấy ba dòng lỗi ngẫu nhiên; bỏ đường dẫn máy
      const lines = String(r.stdout || r.stderr || '').trim().split(/\r?\n/).map((l) => l.trim());
      const sum = lines.filter((l) => /^(── |khớp |trôi |KẾT LUẬN|kiem-[a-z-]+[: ]|app-tren-ban-phat-hanh: )/.test(l));
      // [2026-12-05 02:25 PM Johnny Chu - Chu Hoàng Anh] TE-1 đợt 8 — PASS GIẢ (L-162): ma-tran-app không --strict thoát 0 dù in "KẾT LUẬN: KHÔNG ĐẠT" (42 lỗi kiểu) ⇒ bảng điểm tính PASS.
      //   Ghi `says` = công cụ TỰ báo KHÔNG ĐẠT; checkResult coi thoát 0 + says là FAIL. Tóm tắt giữ cả khi thoát 0 nếu công cụ tự báo không đạt.
      const says = lines.some((l) => /KẾT LUẬN:\s*KHÔNG ĐẠT|—\s*KHÔNG ĐẠT\s*$/.test(l));
      const tail = r.status === 0 && !says ? undefined : (sum.length ? sum : lines.filter((l) => /✗|lỗi|LỖI/.test(l)).slice(-3)).join(' / ').replace(/\([^)]*[A-Za-z]:[\\/][^)]*\)/g, '').replace(/[A-Za-z]:[\\/][^\s]*/g, '<đường dẫn>').slice(0, 400);
      evidence.tools[key] = { sha: current(c.evidence.cmd[1]), exit: r.status ?? -1, ...(says ? { says: 'KHÔNG ĐẠT' } : {}), ...(Object.keys(refs).length ? { refs } : {}), ...(tail ? { tail } : {}) };
      console.log(`  ${r.status === 0 ? '✓' : '✗'} ${key}`);
    }
    writeFileSync(path.join(ROOT, EVIDENCE), JSON.stringify(evidence, null, 2) + '\n');
  }
  const md = render(rubric, evidence, current);
  if (process.argv.includes('--check')) {
    const have = existsSync(path.join(ROOT, OUT)) ? readFileSync(path.join(ROOT, OUT), 'utf8') : '';
    if (have !== md) { console.log(`✗ ${OUT} khác bản dựng lại từ bằng chứng (sửa tay, hoặc test / thước đo đổi sau lần đo) — chạy: node tools/trust-scoreboard.mjs${evidence ? '' : ' --run'}`); console.log('KẾT LUẬN: KHÔNG ĐẠT'); process.exit(1); }
    console.log(`trust-scoreboard: thước đo ${rubric.version} · ${rubric.checks.length} phép kiểm — ĐẠT`);
    process.exit(0);
  }
  writeFileSync(path.join(ROOT, OUT), md);
  const results = Object.fromEntries(rubric.checks.map((c) => [c.id, checkResult(c, evidence, current)]));
  for (const scope of [...new Set(rubric.checks.map((c) => c.scope))]) {
    const s = scoreScope(rubric, scope, results);
    console.log(`${scope}: điểm ${r1(s.score)} / 100 · độ phủ ${r1(s.coverage)} % · blocker ${s.blockers.length}${s.provisional ? ' · TẠM' : ''}`);
  }
}
