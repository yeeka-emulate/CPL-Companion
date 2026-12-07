# CPL Companion V2

Independent roster, training and recruitment planner for CPL Manager. English interface, local browser storage, manual imports; no game-action automation, game credentials or AI service.

**Preproduction:** https://cpl-companion-v2-preprod.bastien-vigouroux.chatgpt.site

**Existing V1:** https://yeeka-emulate.github.io/CPL-Companion/ — unchanged.

## Start

Node 22.12 or later:

```sh
npm ci
npm test
npm run build
npm run dev
```

For browser acceptance and responsive captures:

```sh
npx playwright install chromium
npm run test:browser
```

`CPL_TEST_BASE_URL` targets a deployed build instead of starting local preview. `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` optionally selects an existing Chromium executable.

## Use

Export your V1 JSON, open V2 Settings and import it. Review migration notices, staff/facilities and unknown observations. The original V1 backup remains downloadable. Your data stays in your browser; export a backup to transfer it to another device.

Overview, Roster, Training, Gear, Team Builder and Settings share a daily projection engine. Four workers handle projections, analysis, Gear and replacement scenarios. CPL Dark and white CSM Legacy use the same structure.

## Documentation

- [Audit and V1/V2 parity](docs/audit-and-parity.md)
- [Current CPL rules and assumptions](docs/rules-validation.md)
- [Common Impact Rating](docs/rating.md)
- [Migration validation](docs/migration-validation.md)
- [Preproduction isolation and rebuild](docs/preproduction.md)
- [Acceptance evidence and remaining limits](docs/acceptance.md)

The rating is a Companion estimate, not the official engine or a win probability. Preview talents remain disabled. Unverified mechanics are identified in the rules reference. GitHub Actions checks and archives the V2; it never replaces V1.
