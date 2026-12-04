// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-04 07:40 PM Johnny Chu - Chu Hoàng Anh] DX-P1A-6 — drop-in modules of minimal-app (đặc tả DX/AX §5.4 mục 6): the same lifecycle as personal-assets — lock + code hash + SDK handed to the module; core does install / gate.
/**
 * Lifecycle (spec §5.1: drop-in is a developer experience, not permission for unknown code to run):
 *   1. drop a folder into modules/<key>/                         nothing runs
 *   2. run.mjs modules discover                                  reads bizcity.module.json + files only (inspectModuleDir), never imports
 *   3. run.mjs modules install <key> --by "<name>" [--dry-run]   writes ONE entry into modules.lock.json: id, key, version, code hash, who, when
 *   4. restart (run.mjs dev)                                     loadLockedModules: hash re-checked BEFORE import; mismatch / failure ⇒ that module skipped, app runs
 * Only folders listed in the lock are ever imported, only from modules/, only with the recorded hash. Production loads no dev loader: this file is
 * part of the sample app, not of the core.
 */
import { existsSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { core } from './core.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DROP_DIR = process.env.MN_MODULES_DIR ? path.resolve(process.env.MN_MODULES_DIR) : path.join(here, 'modules'); // tests: a temporary drop folder
export const LOCK_FILE = process.env.MN_MODULES_LOCK ?? path.join(here, 'modules.lock.json');
const P = (f) => core(f);

export const readLock = () => (existsSync(LOCK_FILE) ? JSON.parse(readFileSync(LOCK_FILE, 'utf8')) : { modules: [] });
export const writeLock = (lock) => writeFileSync(LOCK_FILE, `${JSON.stringify({ ...lock, modules: [...lock.modules].sort((a, b) => a.key.localeCompare(b.key)) }, null, 2)}\n`);
export const dropFolders = () => (existsSync(DROP_DIR) ? readdirSync(DROP_DIR, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.')).map((e) => path.join(DROP_DIR, e.name)) : []);
const inside = (dir) => { const r = realpathSync(dir), root = realpathSync(DROP_DIR); return r.startsWith(root + path.sep); };

/** Context for inspectModuleDir: installed = the lock; taken = actions of the app + of OTHER locked modules (read from their manifests, no import). */
export async function discoveryContext(appActionIds, exceptKey) {
  const lock = readLock();
  const others = lock.modules.filter((m) => m.key !== exceptKey);
  const manifestOf = (m) => { try { return JSON.parse(readFileSync(path.join(DROP_DIR, m.dir, 'bizcity.module.json'), 'utf8')); } catch { return {}; } };
  return {
    root: DROP_DIR,
    installed: lock.modules.map(({ id, key, version }) => ({ id, key, version })),
    takenActions: [...appActionIds, ...others.flatMap((m) => manifestOf(m).actions ?? [])],
    takenPermissions: others.flatMap((m) => (manifestOf(m).permissions ?? []).map((p) => p.key)),
  };
}

/** Load the locked modules. Returns the modules that loaded (LifecycleModule: definition + dir) and the ones skipped, with the reason. */
export async function loadLockedModules({ log = () => {} } = {}) {
  const { hashModuleDir } = await import(P('platform/dist/core/module-registry.js'));
  // the public SDK handed to each module (`export default (sdk) => defineModule(…)`): modules import nothing from the core, so a folder works wherever it is dropped
  const { defineEntity, field } = await import(P('platform/dist/entity/entity.js'));
  const { defineScreen } = await import(P('platform/dist/entity/screen.js'));
  const { defineModule, defineAction, z, Errors } = await import(P('module-sdk/dist/index.js'));
  const sdk = Object.freeze({ defineEntity, field, defineScreen, defineModule, defineAction, z, Errors });
  const loaded = []; const skipped = [];
  for (const e of readLock().modules) {
    const dir = path.join(DROP_DIR, e.dir); // lock: folder name inside the drop folder
    const skip = (reason) => { skipped.push({ key: e.key, reason }); log(`module ${e.key}: SKIPPED — ${reason}`); };
    if (!existsSync(dir)) { skip(`folder ${e.dir} is gone — put it back or remove the lock entry`); continue; }
    if (!inside(dir)) { skip(`folder ${e.dir} resolves outside modules/`); continue; }
    const hash = hashModuleDir(dir);
    if (hash !== e.hash) { skip(`code changed since install (hash ${hash.slice(7, 19)} ≠ ${e.hash.slice(7, 19)}) — review it, then run "modules install ${e.key}" again`); continue; }
    try {
      const entry = (await import(pathToFileURL(path.join(dir, 'module.mjs')).href)).default;
      if (typeof entry !== 'function') { skip('module.mjs must export default (sdk) => defineModule({ … })'); continue; }
      const def = entry(sdk);
      if (def?.manifest?.key !== e.key || def.manifest.version !== e.version) { skip(`module.mjs declares ${def?.manifest?.key}@${def?.manifest?.version}, lock says ${e.key}@${e.version}`); continue; }
      loaded.push({ ...def, dir, lock: e });
      log(`module ${e.key}@${e.version}: loaded`);
    } catch (err) { skip(`load failed: ${err.message}`); }
  }
  return { loaded, skipped };
}
