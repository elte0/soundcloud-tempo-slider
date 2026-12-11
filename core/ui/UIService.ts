import {LoggingService} from "../logging/LoggingService";
import {PlaybackService} from "../playback/PlaybackService";
import {BpmTapperService} from "../bpmTapper/BpmTapperService";
import {BpmAnalyzerService} from "../bpmAnalyzer/BpmAnalyzerService";

import {AudioElementService} from "../audioElement/AudioElementService";

export class UIService {
    private loadedImages = {
        oofImageURL: ""
    }
    private isAnalyzing = false;
    private isPlaying = false;
    private isPendingAnalysis = false;

    constructor(
        private playbackService: PlaybackService,
        private loggingService: LoggingService,
        private bpmTapperService: BpmTapperService,
        private bpmAnalyzerService: BpmAnalyzerService | null,
        private audioElementService: AudioElementService
    ) {}

    init(oofImageURL: string) {
        this.loadedImages.oofImageURL = oofImageURL;
        this.waitForPlayControlsAndMount();
    }

    private waitForPlayControlsAndMount() {
        this.loggingService.log("waiting for playControls")
        const existing = document.querySelector(".playControls");
        if (existing) {
            this.mountSliderIntoPlayControls(existing as HTMLElement);
            return;
        }

        const mo = new MutationObserver(() => {
            const el = document.querySelector(".playControls");
            if (el) {
                mo.disconnect();
                this.mountSliderIntoPlayControls(el as HTMLElement);
            }
        });

        mo.observe(document.documentElement, {childList: true, subtree: true});
    }

    private mountSliderIntoPlayControls(playControlsEl: HTMLElement) {
        if (!playControlsEl) return;
        if (document.getElementById("sc-tempo-rate-ui")) return;

        const currentRate = this.playbackService.getCurrentRate();
        const clampedInitial = Math.max(0.1, Math.min(2, currentRate));

        playControlsEl.id = "sc-tempo-playcontrols-wrapper";

        const template = this.getTemplate(clampedInitial);
        const parser = new DOMParser();
        const doc = parser.parseFromString(template, "text/html");
        const fragment = document.createDocumentFragment();
        Array.from(doc.body.childNodes).forEach(node => fragment.appendChild(node));
        playControlsEl.insertBefore(fragment, playControlsEl.firstChild);

        this.wireSlider(playControlsEl);
        this.wireBpmTapper(playControlsEl);
        if (this.bpmAnalyzerService) {
            this.wireBpmAnalyzer(playControlsEl, this.bpmAnalyzerService);
        }
        this.wirePlaybackState(playControlsEl);
        this.engageOof();
    }

    private getTemplate(initialRate: number): string {
        return `
    <img
      id="sc-tempo-oof"
      src="${this.loadedImages.oofImageURL}"
      style="transform: translate(-50%, 0%);"
      alt=""
    />
    <section role="contentinfo" class="playControls__inner">
      <div class="playControls__wrapper l-container l-fullwidth">
        <div id="sc-tempo-rate-ui" role="contentinfo" class="playControls__elements">
            <a id="sc-tempo-credits" href="https://soundcloud.com/ben-marek-berlin"> 
                SC TEMPO 0.3.5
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
                value="${initialRate}"
              />
              <span id="sc-tempo-rate-value" style="width: 48px;">${initialRate.toFixed(2)}×</span>
            </div>
            <div id="sc-tempo-tools">
              <button id="sc-tempo-bpm-tapper">TAP</button>
              ${this.bpmAnalyzerService ? this.getTapperHintTemplate() : ""}
            </div>
        </div>
      </div>
    </section>
  `;
    }

    // The hint only makes sense next to automatic BPM detection, so it is left out without the analyzer.
    private getTapperHintTemplate(): string {
        return `
              <span id="sc-tempo-tapper-hint">
                <span id="sc-tempo-tapper-hint-arrow">←</span> 
                <span id="sc-tempo-taper-hint-text">
                  When in doubt,<br/>tap tempo
                </span> 
              </span>
        `;
    }

    private wireSlider(container: HTMLElement) {
        const slider = container.querySelector("#sc-tempo-slider") as HTMLInputElement;
        const valueEl = container.querySelector("#sc-tempo-rate-value") as HTMLElement;
        const bpmTapper = container.querySelector("#sc-tempo-bpm-tapper") as HTMLElement;

        const setRate = (newRate: string) => {
            const r = Number(newRate);
            if (!Number.isFinite(r)) return;

            const rate = Math.max(0.1, Math.min(2, r));
            this.playbackService.setRate(rate);
            valueEl.textContent = rate.toFixed(2) + "×";

            const baseBpm = this.bpmTapperService.getBaseBpm();
            if (baseBpm !== null) {
                bpmTapper.textContent = Math.round(baseBpm * rate) + " BPM";
            }
            this.engageOof();
        }

        slider.addEventListener("input", () => setRate(slider.value), { passive: true });
    }

    private wireBpmTapper(container: HTMLElement) {
        const bpmTapper = container.querySelector("#sc-tempo-bpm-tapper") as HTMLElement;
        bpmTapper.addEventListener("click", () => {
            this.bpmTapperService.tap();
            const currentBpm = this.bpmTapperService.getCurrentBpm();
            if (currentBpm !== null) {
                bpmTapper.textContent = Math.round(currentBpm) + " BPM";
            }
        });
    }

    private wireBpmAnalyzer(container: HTMLElement, bpmAnalyzerService: BpmAnalyzerService) {
        const bpmTapper = container.querySelector("#sc-tempo-bpm-tapper") as HTMLButtonElement;
        const spinnerSvg = `
            <svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" style="vertical-align: middle; display: inline-block;" class="sc-tempo-spinner">
              <g>
                <circle cx="3" cy="12" r="2" fill="currentColor"/>
                <circle cx="21" cy="12" r="2" fill="currentColor"/>
                <circle cx="12" cy="21" r="2" fill="currentColor"/>
                <circle cx="12" cy="3" r="2" fill="currentColor"/>
                <circle cx="5.64" cy="5.64" r="2" fill="currentColor"/>
                <circle cx="18.36" cy="18.36" r="2" fill="currentColor"/>
                <circle cx="5.64" cy="18.36" r="2" fill="currentColor"/>
                <circle cx="18.36" cy="5.64" r="2" fill="currentColor"/>
              </g>
            </svg>
        `;

        const setSpinner = () => {
            const parser = new DOMParser();
            const doc = parser.parseFromString(spinnerSvg, "text/html");
            bpmTapper.textContent = "";
            Array.from(doc.body.childNodes).forEach(node => bpmTapper.appendChild(node));
        };

        bpmAnalyzerService.onBpmAnalysisStart(() => {
            this.isAnalyzing = true;
            this.isPendingAnalysis = false;
            this.updateButtonState(bpmTapper);
            setSpinner();
        });

        this.audioElementService.onDownloadStart(() => {
            this.isAnalyzing = true;
            this.isPendingAnalysis = false;
            this.updateButtonState(bpmTapper);
            setSpinner();
        });

        bpmAnalyzerService.onBpmStable((bpm) => {
            this.isAnalyzing = false;
            this.updateButtonState(bpmTapper);
            const roundedBpm = Math.round(bpm);
            
            // Update the tapper service
            this.bpmTapperService.setBaseBpm(roundedBpm);

            // Update the tapper button
            const currentRate = this.playbackService.getCurrentRate();
            bpmTapper.textContent = `${Math.round(roundedBpm * currentRate)} BPM`;
        });
    }

    private wirePlaybackState(container: HTMLElement) {
        const bpmTapper = container.querySelector("#sc-tempo-bpm-tapper") as HTMLButtonElement;
        
        // Initial state
        this.isPlaying = this.playbackService.isAnyPlaying();
        this.isAnalyzing = this.bpmAnalyzerService?.isAnalyzing() ?? false;
        this.updateButtonState(bpmTapper);

        this.playbackService.onPlaybackStateChange((isPlaying) => {
            this.isPlaying = isPlaying;
            this.updateButtonState(bpmTapper);
        });

        if (this.bpmAnalyzerService) {
            // Keep TAP disabled until the analysis of the new track has started.
            this.playbackService.onTrackChange(() => {
                this.isPendingAnalysis = true;
                this.updateButtonState(bpmTapper);
            });
        }
    }

    private updateButtonState(bpmTapper: HTMLButtonElement) {
        bpmTapper.disabled = !this.isPlaying || this.isAnalyzing || this.isPendingAnalysis;
    }

    private engageOof() {
        const currentRate = this.playbackService.getCurrentRate();
        const oof = document.getElementById("sc-tempo-oof");
        if (oof) {
            const translateY = -75 * this.oofTranslateY(currentRate);
            this.loggingService.log(translateY, currentRate)
            oof.style.transform = `translate(-50%, ${translateY}%)`
        }
    }

    private oofTranslateY(rate: number): number {
        if (rate < 0.1 || rate > 2) return 0;

        if (rate <= 1) {
            // maps [0.1 → 1] to [0 → π]
            return Math.sin(Math.PI * (rate - 0.1) / 0.9);
        } else {
            // maps [1 → 2] to [π → 0]
            return Math.sin(Math.PI * (2 - rate) / 1);
        }
    }
}
