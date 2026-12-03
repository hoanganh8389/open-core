<!-- [2026-12-03 10:32 PM Johnny Chu - Chu Hoàng Anh] DX-P1B — First Module guide: drop a folder in, discover, install, restart, enable / disable, upgrade -->
# First module: drop a folder into a running app

**For:** developers who finished [First app](FIRST-APP.md).

**You get:** a module, "Bảo hiểm tài sản" (insurance policies), added to the personal-assets app. It keeps its own tables and can be switched off per workspace without losing data.

## The folder

```text
examples/personal-assets/modules/insurance/
  bizcity.module.json        manifest (bizcity_module@1): id, key, version, actions, data schema
  module.mjs                 export default (sdk) => defineModule({ … }); imports nothing from the core
  migrations/0001_*.sql      tables in the module's own schema mod_<key>, with tenant_id + RLS
```

The loader hands `module.mjs` the public SDK (`defineEntity`, `field`, `defineScreen`, `defineModule`, `defineAction`, `z`, `Errors`). The folder therefore works wherever it is dropped, and it can only reach what it is given.

## Discover → install → restart

```bash
node examples/personal-assets/run.mjs modules discover                          # reads files only — module code never runs here
node examples/personal-assets/run.mjs modules install insurance --dry-run       # the plan: install / upgrade, migrations, actions, code hash
node examples/personal-assets/run.mjs modules install insurance --by "<name>"   # records who installed which version and which code
node examples/personal-assets/run.mjs dev                                       # restart: the module appears in the menu
```

`discover` refuses these with a reason, and the app is not touched:

- a broken manifest;
- a key or action that collides with the app or another module;
- a downgrade;
- a missing dependency or a dependency cycle;
- a folder outside `modules/`, or symlinks;
- a bundled `node_modules`, or install scripts;
- badly named migrations.

Destructive SQL is flagged for review.

On start, only modules listed in `modules.lock.json` are loaded, and only if their code hash still matches. A module whose code changed after install is skipped, and the app keeps running. Its tables live in `mod_insurance`; the app's own role cannot read them directly.

## Switch it off and on

```bash
node examples/personal-assets/run.mjs modules disable insurance --note "<reason>"
node examples/personal-assets/run.mjs modules enable insurance --note "<reason>"
```

This applies per workspace. While the module is disabled:

- its web API, MCP and in-process calls answer `MODULE_DISABLED`;
- its menu entry and screens disappear;
- its data stays.

## Upgrade

Bump `version` in the manifest, then add a new migration file. Don't edit an applied one; keep changes additive. Run `discover` (it says "upgrade from x"), then `install`, then restart. The core records `install → upgrade` in the module registry and keeps every row.

## Known limits

- **Core compatibility.** `requires.core` lives in the code and is checked when the module loads, after install; the manifest standard has no core range.
- **Generated actions.** The manifest lists every action, including the ones the core generates for an entity. When the core adds one (it happened with `import-template`), the module must list it and be installed again.
- **References.** A module entity cannot reference app records (`field.ref`) yet.
