// ==UserScript==
// @name         New Userscript
// @namespace    http://tampermonkey.net/
// @version      2025-12-12
// @description  try to take over the world!
// @author       You
// @match        https://soundcloud.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=soundcloud.com
// @grant        none
// @run-at      document-start
// ==/UserScript==

(() => {
    // Exposed for inspection
    window.interceptedAudioElements = [];
    window.soundcloudPlayers = new Set();

    const observed = new WeakSet();

    // Persisted rate (optional but useful)
    const STORAGE_KEY = "tm_sc_playbackRate";
    let currentRate = (() => {
        const v = Number(localStorage.getItem(STORAGE_KEY));
        return Number.isFinite(v) && v >= 0.1 && v <= 2 ? v : 0.8;
    })();

    function enforcePlaybackRate(audio) {
        // Apply now
        audio.playbackRate = currentRate;
        audio.preservesPitch = false;

        // SoundCloud may reset playbackRate; enforce on play too
        audio.addEventListener(
            "play",
            () => {
                audio.playbackRate = currentRate;
                audio.preservesPitch = false;

            },
            { passive: true }
        );
    }

    function applyRateToAllPlayers() {
        for (const a of window.soundcloudPlayers) {
            try {
                a.playbackRate = currentRate;
                a.preservesPitch = false;

            } catch (_) {}
        }
    }

    function registerIfSoundCloudPlayer(audio) {
        if (audio.hasAttribute("msaudiocategory")) {
            if (!window.soundcloudPlayers.has(audio)) {
                window.soundcloudPlayers.add(audio);
                console.log("[userscript] SoundCloud player detected:", audio);
                enforcePlaybackRate(audio);
            } else {
                // already known; still re-apply in case rate changed
                try {
                    audio.playbackRate = currentRate;
                    audio.preservesPitch = false;

                } catch (_) {}
            }
            return true;
        }
        return false;
    }

    function observeAudio(audio) {
        if (!audio || observed.has(audio)) return;
        observed.add(audio);

        // Immediate check
        registerIfSoundCloudPlayer(audio);

        const mo = new MutationObserver((mutations) => {
            for (const m of mutations) {
                if (m.type === "attributes" && m.attributeName === "msaudiocategory") {
                    if (registerIfSoundCloudPlayer(audio)) {
                        mo.disconnect();
                    }
                }
            }
        });

        mo.observe(audio, {
            attributes: true,
            attributeFilter: ["msaudiocategory"],
        });
    }

    // Intercept created <audio>
    const originalCreateElement = Document.prototype.createElement;
    Document.prototype.createElement = function (tagName, ...args) {
        const el = originalCreateElement.call(this, tagName, ...args);

        if (String(tagName).toLowerCase() === "audio") {
            window.interceptedAudioElements.push(el);
            observeAudio(el);
        }

        return el;
    };

    // --- UI: insert slider into .playControls as first child ---

    function mountSliderIntoPlayControls(playControlsEl) {
        if (!playControlsEl) return;
        if (document.getElementById("tm-sc-rate-ui")) return;

        const playControlsInner = document.createElement("section")
        playControlsInner.role = "contentinfo";
        playControlsInner.className = "playControls__inner";

        const playControlsWrapper = document.createElement("div");
        playControlsWrapper.className = "playControls__wrapper l-container l-fullwidth";


        const wrap = document.createElement("div");
        wrap.id = "tm-sc-rate-ui";
        wrap.role = "contentinfo";
        wrap.className = "playControls__elements"
        wrap.style.cssText = [
            "display: flex",
            "justify-content: center",
            "gap: 10px",
        ].join(";");

        const label = document.createElement("span");
        label.textContent = "Tempo";

        const value = document.createElement("span");
        value.textContent = currentRate.toFixed(2) + "×";
        value.style.width = "48px";

        const slider = document.createElement("input");
        slider.type = "range";
        slider.id = "tm-slider";
        slider.min = "0.1";
        slider.max = "2";
        slider.step = "0.01";
        slider.value = String(currentRate);
        slider.style.cssText = [
            "width:240px",
            "height:2px",
            "cursor:pointer",
            "-webkit-appearance: none",
            "background: rgba(var(--primary-rgb),.15)",

        ].join(";");

        const style = document.createElement("style");
        style.textContent = `
  #tm-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 8px;
  height: 24px;
  background: #121212;
  border: 1px solid #ff3300;
  cursor: pointer;
  border-radius: 4px;
  }
`;
        document.head.appendChild(style)


        function setRate(newRate) {
            const r = Number(newRate);
            if (!Number.isFinite(r)) return;
            currentRate = Math.max(0.1, Math.min(2, r));
            localStorage.setItem(STORAGE_KEY, String(currentRate));
            value.textContent = currentRate.toFixed(2) + "×";
            applyRateToAllPlayers();
        }

        slider.addEventListener("input", () => setRate(slider.value), { passive: true });

        wrap.append(label, slider, value);

        // Insert as first child of .playControls
        playControlsWrapper.appendChild(wrap);
        playControlsInner.appendChild(playControlsWrapper);
        playControlsEl.insertBefore(playControlsInner, playControlsEl.firstChild);
    }

    function waitForPlayControlsAndMount() {
        const existing = document.querySelector(".playControls");
        if (existing) {
            mountSliderIntoPlayControls(existing);
            return;
        }

        const mo = new MutationObserver(() => {
            const el = document.querySelector(".playControls");
            if (el) {
                mo.disconnect();
                mountSliderIntoPlayControls(el);
            }
        });

        mo.observe(document.documentElement, { childList: true, subtree: true });
    }

    // Start watching for .playControls as soon as possible
    waitForPlayControlsAndMount();
})();