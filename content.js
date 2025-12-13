
function log(...messages) {
    console.log("[soundcloud-tempo-slider]", ...messages)
}

const STORAGE_KEY = "tm_sc_playbackRate";

const soundcloudPlayers = new Set();


function interceptAudioElementCreation(onAudioElementCreated) {
    const originalCreateElement = Document.prototype.createElement;
    log("intercepting createElement")
    Document.prototype.createElement = function (tagName, ...args) {
        const element = originalCreateElement.call(this, tagName, ...args);
        if (String(tagName).toLowerCase() === "audio") {
            onAudioElementCreated(element);
        }
        return element;
    };
}

function handleAudioElement(audioElement) {
    const mutationObserver = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
            if (mutation.type === "attributes" && mutation.attributeName === "msaudiocategory") {
                log("found soundcloud player audio element", audioElement)
                enforcePlaybackRateOnAudioElement(audioElement)
                soundcloudPlayers.add(audioElement)
                mutationObserver.disconnect();
            }
        }
    })

    mutationObserver.observe(audioElement, {
        attributes: true,
        attributeFilter: ["msaudiocategory"]
    })
}

function applyRateToAllPlayers() {
    for (const audioElement of soundcloudPlayers) {
        try {
            enforcePlaybackRateOnAudioElement(audioElement)
        } catch (_) {}
    }
}

function enforcePlaybackRateOnAudioElement(audioElement) {
    const currentRate = Number(localStorage.getItem(STORAGE_KEY));
    setPlaybackRateOnAudioElement(audioElement, currentRate)
    audioElement.addEventListener(
        "play",
        () => {
            setPlaybackRateOnAudioElement(audioElement, currentRate)
        },
        {passive: true})
}

function setPlaybackRateOnAudioElement(audioElement, playbackRate) {
    audioElement.playbackRate = playbackRate;
    audioElement.preservesPitch = false;
}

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

    const currentRate = Number(localStorage.getItem(STORAGE_KEY));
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
        const currentRate = Math.max(0.1, Math.min(2, r));
        localStorage.setItem(STORAGE_KEY, String(currentRate));
        value.textContent = currentRate.toFixed(2) + "×";
        applyRateToAllPlayers();
    }

    slider.addEventListener("input", () => setRate(slider.value), { passive: true });

    wrap.append(label, slider, value);

    playControlsWrapper.appendChild(wrap);
    playControlsInner.appendChild(playControlsWrapper);
    playControlsEl.insertBefore(playControlsInner, playControlsEl.firstChild);
}

function waitForPlayControlsAndMount() {
    log("waiting for playControls")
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



log("content.js loaded")
interceptAudioElementCreation(handleAudioElement)
waitForPlayControlsAndMount();