# V2 audit and functional parity — 7 December 2026

Scope: the public `yeeka-emulate/CPL-Companion` repository, existing `v2` branch. Starting commit: `76381c7d1b743e483b41c8f30328e00b055ae4dd`. The separate tactical scouting application is outside this work.

## Findings corrected

| Finding | Effect before correction | Delivered behavior |
|---|---|---|
| V1 catalog IDs changed | `aquila`, `ajpad`, `quasar` and their simulated specials could contribute no boosts | Explicit alias mapping preserves the loadout and resolves the item |
| Numeric legacy IDs | Normalization generated new IDs, breaking references | Stable string conversion for players, comparisons, blocks and leaders |
| Import announced before autosave | An immediate reload could return the previous workspace | A successful import waits for the IndexedDB transaction |
| Only a rolling previous backup | Later edits displaced the useful pre-import recovery point | A separate pinned pre-replacement checkpoint survives autosaves |
| Multiple tabs | A stale workspace could overwrite a more recent save | Optimistic conflict detection refuses the stale write; export remains available |
| Unresolved V2 sessions/inventory | Filtering could silently drop invalid references | Invalid V2 imports are rejected before replacement; V1 incompatibilities are reported and archived |
| Seasonal analysis intentions only archived | Useful old allocations were not accessible | Training exposes allocations and player mapping; suggestions use them when no dated plan exists |
| Candidate arrival analysis only stored | Historical intentions had no scheduling action | An explicit action finds compatible sessions in the shared calendar |
| Planner only allowed deletion | Changing a session required rebuilding it | Edit, duration, mouse drag, and touch/keyboard-friendly Move actions validate the complete calendar |
| Projection on the main thread | Long horizons could delay controls | Team/candidate projections, scenario simulation, Gear and analysis optimization run in workers |
| Stale analysis worker | An old result could be applied after changing inputs | The worker is terminated and suggestions invalidated on workspace/horizon changes |
| Rating curves below 90 | Artificial progress appeared on flat Awareness/Aim ranges | Documented plateau handling, attainable-ceiling lookahead and gear-aware training objective |
| Candidate comparison only independent curves | Collective capacity/gear effects were not compared | A dated replacement scenario recomputes the future lineup and shared capacity |
| Incomplete owned Gear inventory | Optimizer could remove already observed equipped standard items | Current-owner retained options and a valid current-team baseline prevent a lower-value collective proposal |
| Incorrect Mintaka | +1 Determination instead of the current +2 | +2 Determination/+2 Movement checked directly in the official shop |
| Shared service-worker cache lookup | Other deployments could influence offline results | Cache names include registration scope; lookups and cleanup stay within the application cache |
| Grey Legacy surfaces / pale charts | Light theme was neither white nor consistently legible | White main/panels, navy chrome, orange accents, darker chart palette |
| Chart constrained to a narrow centered area | Wide screens wasted plotting space | Measured responsive plotting area with readable axis labels and start/target dates |
| Unlocked dependencies and advisories | Rebuilds varied; audit reported known development-tool vulnerabilities | Lockfile, `npm ci`, patched Vite/Vitest and CI audit |

## Functional parity

“Changed” means an intentional behavior supported by the current rules, not a missing implementation.

| Historical function | V2 location | Status / difference |
|---|---|---|
| Team roster, player names and stable IDs | Roster | Preserved; maximum ten enforced for additions |
| Manual skills, limits, age, birthday, XP, leadership, fame | Roster editor | Preserved; incomplete inputs pause that player's projection |
| Hearts and abilities | Roster editor | Preserved; current heart table; original old observations archived |
| Player focus, lineup and leader | Roster / Training | Explicit controls, capacity-aware senior training |
| Overview collective and individual projection | Overview / development outlook | Preserved; unified daily engine and common impact index |
| Skill-by-skill future values / marginal gain | Development outlook | Base/effective/limit breakdown and +1 effective impact |
| Training Planner | Training | Dated sessions, timeline, editing, duration, moving, validation and suggested allocation |
| Older season-only plan | Training seasonal intentions | Retained and actionable; missing player mappings require review rather than invented exact dates |
| Gear selection | Gear | Preserved, including aliases for V1 IDs and simulated special items |
| Owned/special inventory and durability | Gear | Import, creation, item editing, assignment and projected uses |
| Collective Gear optimization | Gear | Bounded beam search across the team; owned instances used once; shop/theoretical modes clearly distinguished |
| Team Builder / transfer candidates | Team Builder | Original name restored; candidate pool and career comparison |
| Recruitment intent / comparison reference / planned use | Candidate editor | Preserved and editable; planned use means starter/bench/watch, never a fabricated tactical role |
| Birthday limit allocations | Candidate editor | Retained and applied on exact birthdays through age twenty |
| Graduation / renewal | Team Builder | Explicit graduation date, individual crossover, dated replacement scenario |
| Post-arrival analysis intentions | Team Builder | Editable weeks and explicit shared-calendar allocation |
| Historical rating coefficients | Settings | Retained, editable and used by the legacy comparator; the common Impact Rating does not change between players |
| Projection horizon | Global selector | Snapshot through 1,050 days; imported custom day values retained |
| Logos, banners, team/community names | Settings / chrome | Preserved; URL and local image upload |
| JSON import/export and local restore | Settings | V1/V2, complete original V1 download, previous save and pre-import checkpoint |
| Theme persistence | Top bar / Settings | CPL Dark and white CSM Legacy; identical functional structure |
| Match assumptions | Training calendar | Explicit matches drive earned XP/leadership points, professional awards entered by the manager and durability |
| Old fixed XP/leadership season growth | Training / Settings | Changed: current documented match gains shown as points; unverified level thresholds are not fabricated |
| Old training/decline constants | Current engine + original archive | Changed: official S17 constants replace outdated values; academy rate remains an explicit estimate |
| Cross-device transfer | JSON backup | Manual export/import remains required; no account, cloud sync, game automation or paid API |

## Architecture and privacy

React/TypeScript/Vite, separate domain/data/UI modules, IndexedDB transactions and four worker entry points. Player editor, development outlook, timeline and scenario controls have their own components. Expensive calculations are cancelled when inputs change. Themes/branding do not trigger the team projection worker.

The deployed bundle contains no author roster. Historical JSON test fixtures preserve actual layouts but use fictional names and remove original branding. No analytics, game credentials, external AI API or runtime server database is required. User-specified image URLs can contact their image host. Regular shop prices are a dated snapshot, not an automatic market feed.

## Remaining limits

- The Impact Rating is an argued Companion index, not validated against game-engine outcomes or a win probability.
- Preview talents remain disabled. Live talent effects and precise XP-level thresholds are not fully documented/modelled.
- Academy daily gains, bonus stacking, shifted exponential decline and cross-season quota attribution remain explicit assumptions; see `rules-validation.md`.
- Random decay is projected as equal expected losses; Performance Review is an expected shared pool, not a prediction of its random recipient.
- The scenario models one replacement at a time and does not execute or persist a multi-season transfer transaction. Candidate intentions/graduation remain saved.
- No automatic purchases, game actions, automatic roster substitution after retirement, or automatic gear replacement is performed.
- Very old incompatible inventory or missing references require review. The complete original V1 object remains recoverable. Four representative historical layouts are tested; this is not proof that every user-created or corrupted backup exists in the sample.
- Physical iPhone/Safari testing is distinct from responsive Chromium viewport testing. The documented screenshots identify the engine used.
