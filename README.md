# CPL Companion V2

Independent local-first roster planner for CPL Manager. No automated game actions, account credentials or AI service. All data stays in the browser unless the user exports a backup.

## Run
Node 22: npm install; npm test; npm run build; npm run dev. Build output is dist. GitHub Actions V2 checks builds an artifact, not a production deployment.

## Core
- Overview, player editing, lineup and leadership, training / analysis / match calendar, nonlinear common impact, inventory / gear recommendations, candidate comparisons, backup migration.
- Import a V1 export in Settings; the original V1 payload is preserved in the backup. Legacy local storage recovery is same-origin only.
- S17 rules and limitations: docs/rules-validation.md. Rating is a Companion proxy, not a game engine score. Preview talents are not active.
- Current build is a release candidate pending browser, migration and rule validation. Do not deploy over the V1 without acceptance.

## UI and migration
Two themes: CPL Dark and CSM Legacy. Synthetic player roles removed; same impact model for every player. V1 original archive can be downloaded from Settings. Import preserves team branding, candidate intentions, existing dated analysis blocks, item identifiers, and historical rating weights. Old season-only plans, unknown inventory entries, professional points and unavailable staff settings are surfaced as migration warnings. The original source remains untouched.
