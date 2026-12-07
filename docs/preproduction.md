# Isolated preproduction

URL: https://cpl-companion-v2-preprod.bastien-vigouroux.chatgpt.site

The application is the compiled `v2` branch of the existing GitHub repository. The separate hosting repository contains the deployment manifest and compiled output, not a second application implementation. Hosting is static; there is no runtime paid API or application database server.

## Why a separate origin

The historical V1 service worker deletes all caches except its own and handles navigation broadly under its scope. Putting a preview below the existing V1 path could mix navigation fallbacks and cache ownership. The separate domain isolates localStorage/IndexedDB, service workers, assets, caches and PWA installation from V1 without editing the public application.

V2 also scopes its IndexedDB name to the deployment path, names caches using the full registration scope, and only searches/deletes its own cache. It never writes V1 localStorage keys. This protects future same-origin path deployments as well, but cannot repair the old V1 service worker without a separate approved V1 change.

## Rebuild and publish

The authoritative source stays in GitHub `v2`:

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

Publish the exact `dist/` output to the existing isolated static host and retain its source revision. Do not copy the Vite development entry point to GitHub Pages. On another static host the relative Vite base, manifest paths and service-worker scope support a dedicated directory or root.

GitHub Actions runs the checks and archives the production build and QA evidence. It does not replace V1 or change the Pages source branch. Publication of a future V1 replacement remains a separate decision.

## QA

A successful deployment status is followed by a real browser visit. The deployed URL must render the V2, load its workers and assets, support import/persistence and work in both themes. Browser tests can target that hosted build directly with `CPL_TEST_BASE_URL`.

No team or prospect data is embedded in the production bundle. The fictional test team is only a development fixture used for acceptance tests and screenshots.
