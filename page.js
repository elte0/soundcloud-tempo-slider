function log(...messages) {
    console.log("[soundcloud-tempo-slider]", ...messages)
}

const STORAGE_KEY = "sc_tempo_playbackRate";

const soundcloudPlayers = new Set();

const loadedImages = {
    oofImageURL: null
}

const bpmTapperState = {
    firstTapAt: null,
    lastTapAt: null,
    numberOfTaps: null,
    currentBpm: null,
    baseBpm: null,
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
    const oof = document.getElementById("sc-tempo-oof");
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
    if (document.getElementById("sc-tempo-rate-ui")) return;

    const currentRateRaw = Number(localStorage.getItem(STORAGE_KEY));
    const initialRate = Number.isFinite(currentRateRaw) ? currentRateRaw : 1;
    const clampedInitial = Math.max(0.1, Math.min(2, initialRate));

    playControlsEl.id = "sc-tempo-playcontrols-wrapper";

    // 1) Build UI with a template string
    const html = `
    <img
      id="sc-tempo-oof"
      src="${loadedImages.oofImageURL}"
      style="transform: translate(-50%, 0%);"
      alt=""
    />
    <section role="contentinfo" class="playControls__inner">
      <div class="playControls__wrapper l-container l-fullwidth">
        <div id="sc-tempo-rate-ui" role="contentinfo" class="playControls__elements">
            <a id="sc-tempo-credits" href="https://soundcloud.com/ben-marek-berlin"> 
                SC TEMPO 0.3
                <br/>
                BY BEN MAREK
            </a>
            <div id="sc-tempo-rate-control">
              <span>Tempo</span>
              <input
                type="range"
                id="sc-tempo-slider"
                min="0.1"
                max="2"
                step="0.01"
                value="${clampedInitial}"
              />
              <span id="sc-tempo-rate-value" style="width: 48px;">${clampedInitial.toFixed(2)}×</span>
              <button id="sc-tempo-bpm-tapper">TAP</button>
            </div>
        </div>
      </div>
    </section>
  `;

    // Insert at the top (equivalent intent to insertBefore(playControlsInner, firstChild))
    playControlsEl.insertAdjacentHTML("afterbegin", html);

    // 2) Wire events
    const slider = playControlsEl.querySelector("#sc-tempo-slider");
    const valueEl = playControlsEl.querySelector("#sc-tempo-rate-value");
    const bpmTapper = playControlsEl.querySelector("#sc-tempo-bpm-tapper");

    function setRate(newRate) {
        const r = Number(newRate);
        if (!Number.isFinite(r)) return;

        const rate = Math.max(0.1, Math.min(2, r));
        localStorage.setItem(STORAGE_KEY, String(rate));
        valueEl.textContent = rate.toFixed(2) + "×";
        bpmTapper.textContent = Number(bpmTapperState.baseBpm * rate).toFixed(0) + " BPM";
        applyRateToAllPlayers();
        engageOof();
    }

    slider.addEventListener("input", () => setRate(slider.value), { passive: true });

    // 3) Wire BPM tapper
    bpmTapper.addEventListener("click", () => {
        const now = new Date();
        const isNewTapSeries = bpmTapperState.lastTapAt === null || now - bpmTapperState.lastTapAt > 1000;
        if (isNewTapSeries) {
            bpmTapperState.firstTapAt = now;
            bpmTapperState.lastTapAt = now;
            bpmTapperState.numberOfTaps = 1;
        } else {
            bpmTapperState.lastTapAt = now;
            bpmTapperState.numberOfTaps++;
            const timeBetweenFirstAndLastTap = now - bpmTapperState.firstTapAt;
            const averageTimeBetweenTaps = timeBetweenFirstAndLastTap / (bpmTapperState.numberOfTaps - 1);
            const currentBpm = 60000 / averageTimeBetweenTaps;
            const currentRate = Number(localStorage.getItem(STORAGE_KEY));
            const baseBpm = currentBpm / currentRate;
            bpmTapperState.currentBpm = currentBpm;
            bpmTapperState.baseBpm = baseBpm;
        }
        bpmTapper.textContent = bpmTapperState.currentBpm.toFixed(0) + " BPM";
    })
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