# Acceptance evidence — 7 December 2026

## Build and local acceptance

| Check | Result |
|---|---|
| TypeScript and production build | Passed |
| Domain / integration / historical migration tests | 63 passed |
| Browser functional, persistence and responsive cases | 26 passed |
| Real responsive captures | 60: six screens × two themes × five viewports |
| Browser runtime exceptions | None in the six-screen visual suite |
| HTTP errors for app resources | None in the six-screen visual suite |
| Offline PWA reload | Passed with retained roster data |
| Unrelated service-worker cache retained | Passed |
| Optimistic save conflict across tabs | Passed; stale write refused |
| Storage initialization failure | Passed; autosave disabled and export accessible |
| Unchanged V1 source opens an original historical backup | Passed in isolated compatibility check |
| V1 original archive after a V2 edit | Structurally identical JSON |
| Same-origin local V1 recovery | Original localStorage entry unchanged |
| Dependency audit after updates | Zero known vulnerabilities reported |

Reproduce the production-build suite with `npm ci`, `npm test`, `npm run build`, `npx playwright install chromium` and `npm run test:browser`. The optional `CPL_VERIFY_V1=1` check opens an original anonymized backup in the unchanged V1 source from `origin/main`, in an isolated browser context with no existing user data.

The executor could not fetch the public GitHub Pages V1 URL directly (`ERR_EMPTY_RESPONSE`). The isolated compatibility check therefore serves the unchanged `origin/main:index.html` locally. This does not alter V1 or the user’s browser data.

## Functional scenarios

The acceptance fixture is `tests/fixtures/fictional-team.json`: six seniors (including veterans and a reserve), three prospects, special inventory, one-use/low-use equipment, cross-season analysis and match entries. The application starts with an empty user workspace; the fixture is not embedded as a real team.

The suite covers V1 migration, V2 export/reimport, invalid-schema rejection without replacement, partial CPL clipboard updates with retained manual values, player editing, calendar editing and overlap refusal, saved session persistence, exclusive owned-item allocation, a dated team replacement, theme persistence, offline refresh, pre-import recovery, local V1 recovery and multi-tab conflicts.

Domain cases cover birthday/season boundaries, retirement, capped skills, curve plateaus and monotonicity, boost-aware focus, young players waiting to graduate, invalid graduation, professional-point uncertainty, XP/leadership gains, Gear consumption exceptions, shared Performance Review, original IDs, historical catalog aliases and all four real historical layouts.

## Visual inspection

Screens: Overview, Roster, Training, Gear, Team Builder and Settings.

| Viewport | Dimensions |
|---|---|
| Desktop | 1920 × 1080 |
| Laptop | 1366 × 768 |
| Tablet | 768 × 1024 |
| Smartphone | 360 × 800 |
| iPhone format | 390 × 844 |

Both themes were captured at every size. Full-page screenshots were inspected, including table clipping/scroll containers, form labels, controls, navigation, empty states and long pages. The white theme uses white surfaces, navy chrome and a darker chart palette. Mobile tables deliberately scroll horizontally; the page itself does not overflow. Timeline sessions support a Move action for touch/keyboard in addition to mouse dragging.

Corrections from inspection: responsive graph width, dated horizontal axis, legible light-theme curves, mobile input size preventing iOS focus zoom, compact panel spacing and persistent usable navigation. Responsive emulation is Chromium; these results are not a physical iPhone/Safari certification.

Representative actual captures:

| CPL Dark desktop | CSM Legacy desktop |
|---|---|
| ![CPL Dark desktop](screenshots/cpl-desktop.png) | ![CSM Legacy desktop](screenshots/legacy-desktop.png) |

| CPL Dark iPhone format | CSM Legacy iPhone format |
|---|---|
| ![CPL Dark mobile](screenshots/cpl-iphone.png) | ![CSM Legacy mobile](screenshots/legacy-iphone.png) |

The complete set is generated under `qa-captures/` and uploaded by GitHub Actions together with the production build and test output.

## Measured performance

Representative Linux executor measurements using the fictional team, not physical-device guarantees:

| Calculation | Approximate duration |
|---|---:|
| Current team snapshot | 4–5 ms |
| Thirty-season team projection | 0.6–0.7 s |
| Theoretical special-Gear search | 0.6–0.7 s |
| Suggested 35-day analysis plan | 1.0–1.2 s |
| Navigation to visible heading across responsive runs | Median around 55 ms; observed range roughly 37–204 ms |

Calculation timings are saved in `qa-captures/calculations.json`; per-screen navigation measurements accompany each screenshot set. Navigation timings include automation round trips. Heavy calculations run in workers, keeping these computation times off the interface thread. Expired workers and stale suggestions are cancelled when inputs change.

## Deployment and limits

Preproduction: https://cpl-companion-v2-preprod.bastien-vigouroux.chatgpt.site

This origin is separate from the public V1. V1 `main`, its Pages source and its live files are not changed. The host contains the compiled V2 rather than a second prototype. See `preproduction.md` for isolation and republishing details.

Outstanding limits are listed in `audit-and-parity.md` and `rules-validation.md`. In particular: unknown live-talent/XP thresholds, exact academy rates, conditional match context and random events are not invented. The Impact Rating is an internally tested proxy, not an empirically validated official performance probability. Ambiguous very old backups can require mapping/review, while the complete original file is retained.

## Hosted verification record

The full automated suite passed against the compiled build locally and in GitHub Actions. A direct run from the executor against the hosted domain returned `ERR_EMPTY_RESPONSE` before page load; those attempts are not counted as passed tests. The hosted application was instead opened and exercised in a separate cloud browser, with fictional data, after the connected browser stalled on a confirmation dialog. Hosted inspection included import and persistence, all six screens and both desktop themes. Responsive evidence comes from the identical production build in Chromium at the five listed viewport sizes.

Hosted inspection additionally exposed an incomplete-inventory Gear regression: standard items already equipped but absent from the imported inventory could be removed by a recommendation. The corrected search retains current-owner observations, excludes unowned theoretical specials in owned mode and keeps a valid current-team baseline if bounded search would reduce its value. Three regression cases protect these boundaries.
