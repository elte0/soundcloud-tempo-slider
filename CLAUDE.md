# CLAUDE.md

Guidance for Claude (and other contributors) working in this repository.

## What this project is

**SoundCloud Tempo Slider** is a browser extension for Chrome and Firefox that adds a tempo (playback rate) slider to
the SoundCloud web player. It is aimed at **DJs** who want to listen to SoundCloud tracks at different tempos.

Features:
- Tempo slider from 0.1× to 2.0× (step 0.01). Pitch is **not** preserved (`preservesPitch = false`), like a turntable.
- The chosen rate is persisted in `localStorage` (`sc_tempo_playbackRate`) and re-applied on every `play`.
- Automatic BPM detection of the current track (via `realtime-bpm-analyzer`), shown scaled to the current tempo.
- A manual "TAP" button to tap the tempo when detection is unavailable or wrong.
- The "oof" image that bobs up and down with the tempo (a deliberate easter egg, keep it).
- Credits "BY BEN MAREK" in the UI: Ben Marek is the author's artist name. Keep the credits.

Distribution:
- **Chrome Web Store**: a public listing and a separate tester listing. Releases go to the tester listing first.
- **Firefox (addons.mozilla.org)**: not published yet, submission is planned. The README's bilingual build
  instructions exist for Mozilla's source code review; keep them accurate.

## Repository layout

```
core/                       Shared extension logic (TypeScript), runs in the page's MAIN world
  index.ts                  runSoundCloudTempoSlider(): wires all services together (manual DI)
  features.ts               Build-time switches (BPM_ANALYZER_ENABLED: off = no network/MediaSource patching)
  audioElement/             Intercepts <audio> creation, fetch/XHR (HLS playlist capture), MediaSource;
                            downloads full track segments for BPM analysis
  playback/                 PlaybackService: playback rate get/set/persist, play/pause/track-change events
  bpmAnalyzer/              BpmAnalyzerService: decodes the full track and runs analyzeFullBuffer
  bpmTapper/                BpmTapperService + state: tap-tempo calculation (base BPM at 1.0×)
  ui/                       UIService: mounts the slider into SoundCloud's .playControls, wires events
  logging/                  LoggingService: console.log with "[soundcloud-tempo-slider]" prefix
  styles/style.css          Extension CSS (copied to dist as style.css)
  images/oof.png            Static asset (web-accessible resource)
chrome/                     Chrome entry points + Manifest V3
  manifest.json             page.js is a content script with "world": "MAIN"
  content.ts / page.ts
firefox/                    Firefox entry points + Manifest V2
  manifest.json             page.js is a web_accessible_resource injected by content.ts via <script>
  content.ts / page.ts
webpack.config.ts           Builds both targets into dist/chrome and dist/firefox (unminified)
.gitlab-ci.yml              LEGACY: GitLab is no longer used; this pipeline does not run
.github/workflows/          chrome-web-store-release.yml: tag-triggered Chrome Web Store release
.github/scripts/            Release helpers (version check, Chrome Web Store upload/publish)
.idea/                      JetBrains project files (committed)
```

`dist/` and `node_modules/` are git-ignored.

## Architecture in short

- **Two worlds.** The content script (isolated world) only exists to resolve extension asset URLs
  (`runtime.getURL`) and, on Firefox, to inject `page.js`. All real logic runs in the page's main world so it can
  patch SoundCloud's own objects.
- **Handshake.** Page script posts `READY`; content script answers with `INIT` carrying `oofImageURL`
  (content script also sends `INIT` once eagerly). All messages use `window.postMessage` with
  `source: "soundcloud-tempo-slider"`. `UIService.init()` only runs after `INIT`.
- **Monkey-patching.** `AudioElementService.run()` replaces `Document.prototype.createElement`, `window.fetch`,
  `XMLHttpRequest.prototype.open`, `URL.createObjectURL` and `MediaSource.prototype.addSourceBuffer`. Everything
  must run at `document_start`, before SoundCloud creates its player.
- **BPM pipeline.** A captured `playlist.m3u8` URL is fetched, its segments (plus `#EXT-X-MAP` init segment) are
  downloaded and concatenated, then `BpmAnalyzerService` decodes and analyzes the buffer. Track changes are detected
  via `src` setter, `loadstart` and `play`, which reset per-track state.
- **Services communicate through simple callback lists** (`onXxx(callback)` / `notifyXxx()`), not an event library.
- **UI** is built from an HTML template string parsed with `DOMParser` (not `innerHTML`, for store review /
  sanitization reasons). IDs and classes are prefixed `sc-tempo-`.

### Important constraints

- The full-track download (`window.downloadAudio`) exists **only to feed BPM analysis**. It must never become a
  user-facing feature to download/save audio. Call it with `silent = true`; the non-silent path (file save +
  `alert()`) is a leftover and should not be exposed or extended.
- SoundCloud's DOM and network behaviour (`.playControls`, CSS variables like `--font-special-color`, HLS playlist
  URLs) are external and can change without notice. Prefer defensive code.
- Keep the build **unminified** and the source human-readable (Mozilla review requirement).
- Shared code goes in `core/`. Browser-specific differences (Manifest V3 vs V2, `chrome` vs `browser` API, script
  injection) stay in `chrome/` and `firefox/`. Keep both targets in sync when changing manifests or entry points.

## Commands

```bash
nvm use            # Node v20.5.1 (.nvmrc)
npm install
npm run build      # webpack -> dist/chrome and dist/firefox
```

There is no dev server, linter or test suite. `npm run build` is the only automated check: run it after changes.
The only CI is the tag-triggered release workflow (see Release process).

## Testing

Testing is manual in the browser:
- Chrome: `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome`.
- Firefox: `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `dist/firefox/manifest.json`.

Open soundcloud.com, play a track, and check the slider, rate persistence across reloads/track changes, the BPM
spinner and detected BPM, and the TAP button. Logs appear in the page console with the `[soundcloud-tempo-slider]`
prefix. Automated tests against the real SoundCloud are likely impractical because of bot detection; unit tests for
pure logic (e.g. BPM tapper math) would be possible but none exist yet.

## Workflow and conventions

- **GitHub is the main repository** (issues and pull requests). GitLab is no longer active.
- Branches: `<issue-number>-<short-slug>` (e.g. `5-initialize-tempo-as-1`), merged via pull request.
- No strict commit message convention; use short imperative summaries.
- Code style: TypeScript classes per service (`XxxService`), constructor-injected dependencies, 4-space indent in
  `core/`, double quotes in most files.

## Release process

1. Bump the version in **all five places** in one commit:
   - `package.json`
   - `package-lock.json` (root `version` fields)
   - `chrome/manifest.json`
   - `firefox/manifest.json`
   - the hardcoded credits string in `core/ui/UIService.ts` (`SC TEMPO x.y.z`)
2. Tag the release commit `vX.Y.Z` and push the tag (`git tag v1.2.3 && git push origin v1.2.3`).
3. The tag starts `.github/workflows/chrome-web-store-release.yml`:
   - **build**: `.github/scripts/check-version.mjs` fails the run if any of the five versions differs from the tag,
     then `npm ci`, `npm run build` and zip the contents of `dist/chrome` (kept as the run's artifact).
   - **tester**: uploads the ZIP to the **tester listing** and submits it for publishing.
   - **production**: waits for manual approval on the `chrome-web-store-production` environment, then does the same
     for the **public listing**. Approve only after Google has reviewed the tester version and it works.
   Every submission still goes through Google's review; the workflow only submits it.
4. Firefox is not automated yet: zip `dist/firefox` by hand once it is published.

If the workflow fails after the tester upload, fix the cause and re-run the failed jobs. The store rejects an upload
whose version is not higher than the published one, and an upload while the item is still pending review.

### Chrome Web Store API setup

`.github/scripts/chrome-web-store-publish.mjs` uses the [Chrome Web Store API v2](https://developer.chrome.com/docs/webstore/api)
with a Google Cloud service account (JWT grant, no dependencies). One-time setup:

- Google Cloud project with the **Chrome Web Store API** enabled, and a service account with a JSON key.
- The service account's email added in the Chrome Web Store Developer Dashboard (Account section). Only one
  service account per publisher; both listings must belong to that publisher.
- GitHub repository secrets: `CWS_SERVICE_ACCOUNT_KEY` (the whole JSON key) and `CWS_PUBLISHER_ID`
  (Developer Dashboard, Publisher > Settings).
- GitHub environments: `chrome-web-store-tester` (no rules) and `chrome-web-store-production`
  (required reviewer: the maintainer).

The item IDs (tester `jbegnfgmbedlegimandbmpnkpkeigdjo`, public `ddifepdkefkogfmfngambefaidbdbche`) are not secret
and live in the workflow file.
