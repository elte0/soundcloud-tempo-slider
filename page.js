function log(...messages) {
    console.log("[soundcloud-tempo-slider]", ...messages)
}

const STORAGE_KEY = "tm_sc_playbackRate";

const soundcloudPlayers = new Set();

const loadedImages = {
    oofImageURL: null
}

window.addEventListener("message", (event) => {
    if(event.source !== window || event.data?.source !== "soundcloud-tempo-slider") return;
    if(event.data.type === "INIT") {
        const {oofImageURL} = event.data;
        loadedImages.oofImageURL = oofImageURL;
    }
})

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
        } catch (_) {
        }
    }
}

function oofTranslateY(rate) {
    if (rate < 0.1 || rate > 2) return 0;

    if (rate <= 1) {
        // maps [0.1 → 1] to [0 → π]
        return Math.sin(Math.PI * (rate - 0.1) / 0.9);
    } else {
        // maps [1 → 2] to [π → 0]
        return Math.sin(Math.PI * (2 - rate) / 1);
    }
}


function engageOof() {
    const currentRate = Number(localStorage.getItem(STORAGE_KEY));
    const oof = document.getElementById("tm-sc-oof");
    const translateY = -75 * oofTranslateY(currentRate);

    log(translateY, currentRate)
    oof.style.transform = `translate(-50%, ${translateY}%)`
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
    const oof = document.createElement("img");
    oof.src = loadedImages.oofImageURL;
    oof.style.cssText = `transform: translate(-50%, 0%);`
    oof.id = "tm-sc-oof";

    const playControlsInner = document.createElement("section")
    playControlsInner.role = "contentinfo";
    playControlsInner.className = "playControls__inner";

    playControlsEl.id = "tm-sc-playcontrols-wrapper";
    playControlsEl.append(oof)

    const playControlsWrapper = document.createElement("div");
    playControlsWrapper.className = "playControls__wrapper l-container l-fullwidth";


    const wrap = document.createElement("div");
    wrap.id = "tm-sc-rate-ui";
    wrap.role = "contentinfo";
    wrap.className = "playControls__elements"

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


    function setRate(newRate) {
        const r = Number(newRate);
        if (!Number.isFinite(r)) return;
        const currentRate = Math.max(0.1, Math.min(2, r));
        localStorage.setItem(STORAGE_KEY, String(currentRate));
        value.textContent = currentRate.toFixed(2) + "×";
        applyRateToAllPlayers();
        engageOof()
    }

    slider.addEventListener("input", () => setRate(slider.value), {passive: true});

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

    mo.observe(document.documentElement, {childList: true, subtree: true});
}


log("page.js loaded")
interceptAudioElementCreation(handleAudioElement)
waitForPlayControlsAndMount();