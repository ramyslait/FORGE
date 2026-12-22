# FORGE

FORGE is a local training PWA for recording machine-specific sets and reviewing deterministic training recommendations. Personal records live in IndexedDB on the device. Export a JSON backup before clearing Safari data, changing devices, or reinstalling the app.

## First setup

Use **Import private inventory** during profile creation to load a FORGE inventory file from your device. The public app ships with the generic exercise and equipment library. Imported inventory, historical ranges, and future workout records are stored locally. A JSON backup can also restore an existing profile from the setup screen.

## Local build

Run `npm ci`, `npm test`, and `npm run build` with Node.js 22. The static build is in `dist/`. Run `npm run preview` to serve the production service worker and manifest at `http://localhost:4173/`.

Run `npx playwright test` to exercise the production build using installed Microsoft Edge. For Playwright Chromium, run `npx playwright install chromium` and set `FORGE_BROWSER=chromium`. When building with a project path, set `FORGE_BASE` and use the same value for `FORGE_TEST_BASE` so the browser suite runs under that path.

## GitHub Pages

Set the repository’s Pages build source to GitHub Actions. The workflow tests the app and uploads `dist/` on pushes to `main`. It uses the Pages base path to keep the manifest and service worker within the project directory.

On a physical iPhone, load the Pages URL in Safari, add it to the Home Screen, and open it from the icon. Confirm the installation banner is gone. Record a set, lock and unlock the phone during rest, then use airplane mode to relaunch and resume the workout. Verify the photo capture picker, Files export and restore, and update prompt using a second deployment. Keep these device checks pending until they have actually run.
