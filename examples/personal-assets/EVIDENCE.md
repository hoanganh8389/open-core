<!-- [2026-12-03 08:20 PM Johnny Chu - Chu Hoàng Anh] DX-P0 — measured evidence of the first run (numbers as measured, not targets) -->
# Evidence: first run, 2026-12-03

Branch `feat/dx-p0-first-app` on top of `main` f6e9aff (packages 0.7.4).

Machine: Windows 11 Pro, 64 GB RAM, Node v24.15.0, PostgreSQL 16 in Docker (`oc-test-pg`), headless Microsoft Edge.

Every figure is **one run**. They are not medians and not P95.

## Journey

| Step | Measured | Notes |
|---|---|---|
| `pnpm install --frozen-lockfile && pnpm run build` (new worktree) | 41.8 s | one-off |
| `run.mjs preview` to "MOCKUP ready" (no database) | 2.8 s | |
| Browser check on the mockup (6 steps) | 1.7 s | dashboard 7 assets / 123.140.000 ₫, list 7 rows, search, decimal price refused, save, detail |
| Human review and approval of the mockup | not counted | approved in chat by Johnny Chu - Chu Hoàng Anh, 12:56:26 UTC, hash `f20df8a7d1e2` |
| Approval to running app: `run.mjs dev --create-db` on a **new** database | 28.5 s | 10.6 s creating the database, then core + app migrations, workspace and 7 demo assets; ready = database, schema, rls all `pass` |
| Wall clock, approval recorded → URL printed | 46 s | includes the time to launch the command |
| Browser check on the running app (7 steps, cold page) | 8.9 s | adds reload-keeps-record |
| Process restart (same database) | 2.4 s | data kept, nothing re-seeded (8 rows, total 127.130.000 = 123.140.000 + 3.990.000 created in the browser) |
| Follow-up change, start to running app | 190 s wall | code, migration 9102, scope revision 2, mockup, **second approval**, restart; this includes the time the question waited for the answer, which was not measured separately |
| Restart applying 9102 | 3.2 s | 8 rows and total unchanged; `warranty_until` empty on old rows |
| Browser check on revision 2 | 1.8 s | all 7 steps pass; dashboard shows "Sắp hết bảo hành: Điện thoại 20/12/2026" |

Against the spec's *proposed* SLOs, for this one sample:

| SLO | Target | Result |
|---|---|---|
| First mockup | ≤ 2 min | met |
| Approval → first working app | ≤ 5 min | met |
| Incremental change | ≤ 3 min | met, with the human wait included |

One run on one machine is not a benchmark. A tokens / model cost comparison (build from scratch vs reuse) was **not** measured.

## Tests

| Command | Result |
|---|---|
| `node --test examples/personal-assets/test/*.test.mjs` (real PostgreSQL, role `oc_app`) | 6 pass, 0 fail, 0 skipped (27.7 s) |
| `node --test packages/platform/test/entity-sum.test.mjs` | 2 pass |

`pnpm test` (full repo gate): see the PR description for the run on the final commit.

<!-- [2026-12-03 08:38 PM Johnny Chu - Chu Hoàng Anh] DX-P1 — evidence of the module drop-in -->
## P1: module drop-in, same day

The owner decided three things on 2026-12-03:

- keep the module gate in `runAction`;
- fix the core so module entities run on `mod_<key>` under the module role;
- check core compatibility at load.

| Step | Result |
|---|---|
| `modules discover` / `install --dry-run` (no database) | sample `insurance` valid; plan: install 1.0.0, migration `0001_policies.sql`, 9 actions |
| `modules install insurance --by "Johnny Chu - Chu Hoàng Anh"` (approved in chat) | one entry in `modules.lock.json` with the code hash |
| Restart of the dev app (existing database, 9 assets) | 2.9–6.4 s; readiness `modules: { insurance: "loaded" }`; "Bảo hiểm" in the menu; a policy created; list served from `mod_insurance.policies` |
| `modules disable insurance` on the running app | REST returns `MODULE_DISABLED`; the menu shows only "Tài sản"; `modules enable` brings back the same record |
| Browser check on the module-enabled app (7 steps) | pass, 1.7 s |

Tests on real PostgreSQL (role `oc_app`):

| File | Result |
|---|---|
| `modules.test.mjs` | 5 / 5 |
| `module-upgrade.test.mjs` | 1 / 1 |
| `platform/test/module-gate.test.mjs` | 2 / 2 |
| `web.test.mjs` | 1 / 1 |

The symlink case of DX-AT-11 did not run on this machine (Windows without developer mode); the test logs that instead of passing it.

Found along the way, recorded in `docs/LOI-DA-GAP.md` as L-141 … L-145. Since the i18n merge, the sample-app page on `main` loads **blank**: the web-shell whitelist rejects `i18n-core.js`. That is fixed here too.

<!-- [2026-12-03 10:32 PM Johnny Chu - Chu Hoàng Anh] DX-P1 — L-143 -->
After the next merge of `main`, the core generates one more entity action (`import-template`), so the sample module stopped loading (L-143). The app skipped the module with the reason and kept running. The sample is now **1.0.1**, but the committed `modules.lock.json` still records 1.0.0. `modules discover` shows "upgrade from 1.0.0", and the module stays skipped until a person reviews and runs `modules install insurance --by "<name>"`.

<!-- [2026-12-04 10:20 AM Johnny Chu - Chu Hoàng Anh] MOD-1.7 — chủ chốt 2026-12-04 -->
On 2026-12-04 the owner decided three things:

- **Module 1.0.1:** approved, and re-installed under the owner's name (lock: 1.0.0 → 1.0.1, code hash 85a95d1c7dec).
- **Generated actions (item 3):** they count as declared (`bizcity_module@1` 1.7.0-draft, bizcity-platform #58). The same day `main` added `import-start`, and the 1.0.1 manifest, which doesn't list it, still loads. Core compatibility stays checked at load; capabilities wait for P2.
- **Disabled-module message (item 4):** a disabled module's screen now says "Phân hệ … đang tắt" instead of "no permission".

The merge of `main` also brought bulk import. Its duplicate check and insert now run under the module role too, with a test importing into `mod_insurance`.

Follow-ups, not done:

- Module entities can't have `field.ref` yet.
- No template drop-in.
- No second app using the module framework (§5.4 item 6).

<!-- [2026-12-03 10:47 PM Johnny Chu - Chu Hoàng Anh] DX-P1B -->
## P1-B: from a clean clone, following the README only

Exit gate (spec §10): someone else runs it from a clean clone, following the README, without touching the framework. Run on 2026-12-03, branch `feat/dx-p1b-doctor`, same machine, a new database:

| Step (README order) | Result | Time |
|---|---|---|
| `git clone` | ok | 0.8 s |
| `pnpm install --frozen-lockfile` | ok (warm pnpm store) | 6.3 s |
| `pnpm run build` | ok | 26.4 s |
| `cp .env.example .env` + set `DATABASE_URL` | the only edit | — |
| `run.mjs doctor` | exit 0: 8 pass · 2 warn (database missing ⇒ `--create-db`; module folder 1.0.1 vs lock 1.0.0) · 2 skip | 2.6 s |
| `run.mjs preview` | ready | 3.4 s |
| browser check on the mockup | 5 / 5 steps | 1.1 s |
| `run.mjs dev --create-db` | database created, migrations, 7 demo assets, ready (database · schema · rls pass) | 3.6 s |
| browser check on the running app | 6 / 6 steps, including reload | 1.3 s |
| `git status` of the clone | clean: framework untouched | — |

Machine time is 45 s, excluding reading and the approval, which this branch already carries. The first clean-clone run found one real problem: an exported but **empty** `DATABASE_URL` hid the value in `.env`. Empty variables no longer count as set.

Also measured:

- `dev --watch` restarts and is ready again **4.4 s** after a save, with data kept and nothing re-seeded.
- Three restarts in a row leave 1–2 database connections; they drop to 0 when idle, so there is no leak. On Windows, Node's watch mode kills the old process outright, without the graceful shutdown handler. Committed data is safe, but an in-flight request is dropped.
- Code hashes are the same in the clone and in the worktree: `.gitattributes` forces LF, so `core.autocrlf` does not change them.

## Not done in this slice

- No generic CLI. `run.mjs` is this sample's runner; `@bizcity/cli` (S005-ML-3) should absorb it.
- No template or module drop-in (spec P1).
- No production profile (backup, restore, deploy, upgrade rehearsal).
- Login is a dev key.
- The browser check is not in `pnpm test`, because it needs Edge or Chrome on the machine.
