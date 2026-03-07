# SoundCloud Tempo Slider

A browser extension for Chrome and Firefox that adds a tempo/playback rate slider to the SoundCloud player. It allows
for fine-grained control over the playback speed (from 0.1x to 2.0x) and includes a BPM tapper tool.

## Entwicklung und Anweisungen zur Mozilla-Einreichung / Development and Mozilla Submission Instructions

Dieser Abschnitt enthält alle notwendigen Informationen zum Erstellen der Erweiterung und zur Überprüfung ihres Quellcodes, wie es in den Richtlinien für die Mozilla-Add-on-Einreichung gefordert wird. / This section contains all necessary information for building the extension and reviewing its source code, as required by the Mozilla Add-on submission guidelines.

### Betriebssystem und Anforderungen der Build-Umgebung / OS and Build Environment Requirements

- **Betriebssystem / OS:** macOS, Linux, or Windows (via WSL or PowerShell).
- **Node.js:** v20.5.1 (as specified in `.nvmrc`).
- **npm:** v9.x or higher (included with Node.js v20.5.1).

### Voraussetzungen / Prerequisites

1.  **Node Version Manager (nvm):** Recommended to ensure the correct Node.js version is used. [nvm GitHub](https://github.com/nvm-sh/nvm).
2.  **Node.js & npm:** Installation via nvm:
    ```bash
    nvm install 20.5.1
    nvm use 20.5.1
    ```

### Schritt-für-Schritt-Bauanleitung zur Erstellung einer exakten Kopie / Step-by-Step Build Instructions to Create an Exact Copy

Befolgen Sie diese Schritte, um die Erweiterung aus dem Quellcode zu erstellen: / Follow these steps to build the extension from source:

1.  **Quellcode extrahieren/klonen / Extract/Clone Source:** Ensure you have the full source tree, including `core/`, `chrome/`, `firefox/`, `package.json`, `tsconfig.json`, and `webpack.config.ts`.
2.  **Abhängigkeiten installieren / Install Dependencies:** Run the following command in the project root:
    ```bash
    npm install
    ```
3.  **Erweiterung erstellen / Build the Extension:** Run the build script:
    ```bash
    npm run build
    ```
    Dieses Skript verwendet `webpack`, um TypeScript-Dateien in JavaScript zu transpilieren und sie für Chrome- und Firefox-Targets zu bündeln. / This script uses `webpack` to transpile TypeScript files into JavaScript and bundle them for Chrome and Firefox targets.
4.  **Überprüfung / Verification:** The resulting build is located in the `dist/` directory:
    - `dist/firefox/`: The build intended for Mozilla Firefox.
    - `dist/chrome/`: The build intended for Google Chrome.

**Hinweis zum Quellcode / Note on Source Code:** Alle Quelldateien (außer externen Bibliotheken in `node_modules`) werden in ihrer ursprünglichen, menschenlesbaren Form bereitgestellt. Kein Teil des Quellcodes ist vor dem Build-Prozess minifiziert oder anderweitig maschinengeneriert. / All source files (except external libraries in `node_modules`) are provided in their original, human-readable form. No part of the source code is minified or otherwise machine-generated prior to the build process.

## Installation im Browser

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
