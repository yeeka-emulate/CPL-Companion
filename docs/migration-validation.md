# Migration validation

## Supported flow

1. Export JSON from the existing V1.
2. Import in V2 Settings using a file or complete JSON text.
3. V2 validates the backup before replacement, pins the existing workspace and commits the new workspace transactionally before showing success.
4. Review the migration notices. Resolve missing player mappings or unclassified items explicitly.
5. The complete original V1 object remains available through **Download original V1 backup** and is included in V2 exports.

The V1 website and its localStorage are not changed. The new preproduction origin cannot read V1's browser storage. Same-origin local recovery is available where that data actually exists; exporting a JSON file is the normal transfer between the two deployed origins.

## Real historical layouts

`tests/fixtures/v1-0.json` through `v1-3.json` were extracted from the JSON defaults of these actual files on the original main branch:

- `cpl_team_planner_v1_0_0_rc1.html`
- `CPL_Companion_v1_1_RC13.html`
- `CPL_Companion_v1_1_RC14_6_17_GearRecommendationSmartEngine.html`
- `index.html`

The extraction script is `scripts/extract-v1-fixtures.mjs`. It preserves structures, replaces names/IDs consistently, creates fictional clipboard text and removes original branding and cached recommendation prose. Reproduction requires the historical `origin/main` ref. CI uses the checked-in anonymized fixtures rather than depending on a shallow checkout's old files.

Assertions cover stable IDs, skill/limit preservation, candidate limit plans, exact structural equality of the original archive, and a V2 JSON round trip. Additional fixtures cover numeric IDs, renamed Gear and simulation IDs, recommendation-only inventory, missing values and duplicate/orphan references.

## Validation cases

| Case | Expected outcome |
|---|---|
| Existing dated V1 sessions | Player links and dates retained |
| Season-only plans | Allocations retained, displayed and used when no dated plan exists; dates are not invented during migration |
| Missing old player IDs | Visible notice and mapping control; original values retained |
| Numeric legacy IDs | Stable conversion across all references |
| `aquila`, `ajpad`, `quasar` and simulated specials | Explicit catalog alias conversion |
| Old Platinum/Platinium +8% table | Mapped to current Diamond only when the old table confirms the meaning |
| Unknown professional points | Left unknown; match counts are not silently treated as points |
| Incomplete clipboard update | Existing manual heart, abilities, limits, focus, training eligibility, references and Gear survive |
| Invalid future schema | Reject import without changing the existing workspace |
| Duplicate identities | Reject import |
| Unresolved V2 references | Reject import before replacement |
| Unclassifiable old entries | Report incompatibility and preserve the original V1 object |
| V2 export/import | Players, candidates, inventory, plans and original archive retained |
| Reload immediately after completed import | Imported data survives |
| Edits after replacement | Pinned pre-import checkpoint remains available |
| Two browser tabs | Stale writes are refused rather than silently overwriting the newer save |
| Storage failure | Visible error; automatic replacement does not proceed on failed writes |
| Download original V1 after V2 edits | Original object remains structurally identical |
| Same-origin local V1 recovery | Existing V1 localStorage entry remains byte-for-byte unchanged |

## Return to V1

Use the downloaded original V1 file, not a V2-schema export. It is the same JSON object originally imported. V2-only edits cannot be reverse-translated into all old formats; returning to the original V1 backup intentionally returns to its original state. The original V1 site is never overwritten by this release.

## Boundaries

A complete original archive makes ambiguous data recoverable; it does not mean every obsolete field can be applied safely to current rules. In particular old training constants, undated stale player allocations and unknown inventory categories require the notices described above. No automatic date advancement is performed on imported observations. An imported roster larger than ten is preserved with a warning instead of truncation.
