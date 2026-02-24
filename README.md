# SoundCloud Tempo Slider

A browser extension for Chrome and Firefox that adds a tempo/playback rate slider to the SoundCloud player. It allows
for fine-grained control over the playback speed (from 0.1x to 2.0x) and includes a BPM tapper tool.

## Development Setup

### Prerequisites

- [nvm](https://github.com/nvm-sh/nvm) (Node Version Manager)
- [Node.js](https://nodejs.org/) (use the version in `.nvmrc`)
- [npm](https://www.npmjs.com/) (usually comes with Node.js)
- A banger of your choice for testing

### Build Instructions

1. **Clone the repository.**
2. **Set the Node.js version:**
   ```bash
   nvm use
   ```
   If you don't have the version installed, run `nvm install` first.
3. **Install dependencies:**
   ```bash
   npm install
   ```
4. **Build the extension:**
   ```bash
   npm run build
   ```
   This will generate the `dist/` directory containing two subdirectories: `chrome/` and `firefox/`.

### Installation in Browser

#### Chrome / Brave / Edge (Chromium based)

1. Open the extensions management page (`chrome://extensions`).
2. Enable **Developer mode** (toggle in the top right).
3. Click **Load unpacked**.
4. Select the `dist/chrome` folder from this project's directory.

#### Firefox

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Select the `manifest.json` file inside the `dist/firefox` folder.

## Project Structure

- `core/`: Contains the main application logic (TypeScript).
    - `audioElement/`: Intercepts and manages SoundCloud's HTML5 `<audio>` elements.
    - `playback/`: Manages the playback rate and persistence.
    - `ui/`: Handles the UI components, slider, and the 'oof' animation.
    - `bpmTapper/`: Logic for calculating BPM based on user taps.
    - `logging/`: Simple logging service.
    - `images/`: Static assets (e.g., the 'oof' image).
    - `styles/`: CSS styles for the slider UI.
- `chrome/`: Chrome-specific entry points and manifest.
- `firefox/`: Firefox-specific entry points and manifest.
- `dist/`: Compiled and bundled output files ready for browser installation.
- `webpack.config.ts`: Webpack configuration for building both browser targets.
- `tsconfig.json`: TypeScript configuration.

## Components and Functioning of the Core

The extension operates by injecting code into the SoundCloud page's "main world" to interact with internal DOM and
JavaScript objects that are otherwise inaccessible from the isolated world of a standard content script.

### Architecture

1. **Content Scripts (`chrome/content.ts`, `firefox/content.ts`)**:
    - Run in an isolated world.
    - Used primarily to access extension APIs, such as retrieving the URL of extension assets (like `oof.png`).
    - Communicate with the Page Script via `window.postMessage`.

2. **Page Scripts (`chrome/page.ts`, `firefox/page.ts`)**:
    - Run in the "main world" (the same context as SoundCloud's own scripts).
    - Initialize the core logic by calling `runSoundCloudTempoSlider()` from the `core/` directory.

### Core Services

- **`AudioElementService`**: Intercepts `Document.prototype.createElement` to detect when SoundCloud creates new
  `<audio>` elements. It registers these elements in the `AudioElementRepository`.
- **`PlaybackService`**:
    - Enforces the user's selected playback rate on all registered audio elements.
    - Listens for the `play` event on audio elements to re-apply the playback rate (preventing SoundCloud from resetting
      it).
    - Persists the playback rate in `localStorage` under the key `sc_tempo_playbackRate`.
- **`UIService`**:
    - Uses a `MutationObserver` to wait for the SoundCloud player controls (`.playControls`) to appear in the DOM.
    - Injects the slider UI, BPM display, and the 'oof' image.
    - Handles input events from the slider to update the `PlaybackService`.
    - Animates the 'oof' image's vertical position based on a sine wave function of the current playback rate.
- **`BpmTapperService`**:
    - Tracks the timing of clicks on the "TAP" button.
    - Calculates the "base BPM" (BPM at 1.0x speed) and the "current BPM" based on the active playback rate.

### Communication Flow

1. The **Page Script** sends a `READY` message via `window.postMessage`.
2. The **Content Script** receives `READY` and responds with an `INIT` message containing the actual URLs for
   extension-hosted images (like `oof.png`).
3. The **UIService** in the Page Script receives `INIT` and initializes the UI with the correct image paths.
