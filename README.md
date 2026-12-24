# FORGE

FORGE is a local training PWA for recording machine-specific sets and reviewing deterministic training recommendations. Personal records live in IndexedDB on the device. Export a JSON backup before clearing Safari data, changing devices, or reinstalling the app.

## First setup

Use **Import private inventory** during profile creation to load a FORGE inventory file from your device. The public app ships with the generic exercise and equipment library. Imported inventory, historical ranges, and future workout records are stored locally. A JSON backup can also restore an existing profile from the setup screen.

## Built-in training library

Equipment templates distinguish pin-selected weight stacks, plate-loaded machines, cable stations, free weights, and bodyweight setups. Browse them by target muscle in Program → Inventory. Built-in equipment is available as a template when creating a confirmed setup for a specific gym. In Edit program, replacements use the same primary muscle groups. Use Add exercise for a new slot. Program previews use confirmed gym equipment and offer compatible built-in exercises with separate load histories. Use Select gym equipment to add several templates at once, or change the selected equipment for a specific plan under Program.

Catalog references include the [StrengthLog exercise directory](https://www.strengthlog.com/exercise-directory/), [cable crunch](https://www.strengthlog.com/cable-crunch/), [plank](https://www.strengthlog.com/plank/), [Hammer Strength equipment catalog](https://www.lifefitness.com/en-us/brands/hammer-strength), [Iso-Lateral manuals](https://resources.lifefitness.com/hub/life-fitness/en-US/1000419-0001-xd_32ce9968be620066-6b5ac64-1817a3e5ec1--7f3d.ditamap?onepage=true), and [Technogym plate-loaded equipment](https://www.technogym.com/en-US/category/plate-loaded/).

## Training splits and daily choice

Under **Program → Plan**, choose a split and preview the sessions. The split list groups options by minimum training days per week. The schedule link opens your training preferences. FORGE adapts the day structure to your equipment, experience, and priorities. PHUL and PHAT use shorter rep ranges and longer rests on the first two eligible strength movements for intermediate and advanced lifters.

**Home** and **Workout** recommend a session. Use **Choose another workout** to preview and select any other session in the current plan. The next recommendation favors today's scheduled session, then the least recently completed rotation session. A fixed session completed early counts for the current Monday–Sunday week.

Split references include [common training splits](https://www.strengthlog.com/training-frequency/), [body-part pairings](https://cdn.muscleandstrength.com/articles/the-ultimate-muscle-building-split-reference-guide.html), [Torso/Limbs](https://www.chrisadamspersonaltraining.com/torso/limbs-split), [Arnold](https://barbend.com/arnold-schwarzenegger-workout-split/), [Upper/Lower with PPL](https://www.strengthlog.com/strengthlogs-5-day-workout-split/), [PHUL](https://www.muscleandstrength.com/workouts/phul-workout), and [PHAT](https://barbend.com/phat-training/).

## Local build

Run `npm ci`, `npm test`, and `npm run build` with Node.js 22. The static build is in `dist/`. Run `npm run preview` to serve the production service worker and manifest at `http://localhost:4173/`.

Run `npx playwright test` to exercise the production build using installed Microsoft Edge. For Playwright Chromium, run `npx playwright install chromium` and set `FORGE_BROWSER=chromium`. When building with a project path, set `FORGE_BASE` and use the same value for `FORGE_TEST_BASE` so the browser suite runs under that path.

## GitHub Pages

Set the repository’s Pages build source to GitHub Actions. The workflow tests the app and uploads `dist/` on pushes to `main`. It uses the Pages base path to keep the manifest and service worker within the project directory.

On a physical iPhone, load the Pages URL in Safari, add it to the Home Screen, and open it from the icon. Confirm the installation banner is gone. Record a set, lock and unlock the phone during rest, then use airplane mode to relaunch and resume the workout. Verify the photo capture picker, Files export and restore, and update prompt using a second deployment. Keep these device checks pending until they have actually run.
