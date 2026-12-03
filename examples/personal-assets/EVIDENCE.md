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

## Not done in this slice

- No generic CLI. `run.mjs` is this sample's runner; `@bizcity/cli` (S005-ML-3) should absorb it.
- No template or module drop-in (spec P1).
- No production profile (backup, restore, deploy, upgrade rehearsal).
- Login is a dev key.
- The browser check is not in `pnpm test`, because it needs Edge or Chrome on the machine.
