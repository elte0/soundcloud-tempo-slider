import {LoggingService} from "../logging/LoggingService";
import {PlaybackService} from "../playback/PlaybackService";
import {BpmTapperService} from "../bpmTapper/BpmTapperService";

export class UIService {
    private loadedImages = {
        oofImageURL: ""
    }

    constructor(
        private playbackService: PlaybackService,
        private loggingService: LoggingService,
        private bpmTapperService: BpmTapperService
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
        playControlsEl.insertAdjacentHTML("afterbegin", this.getTemplate(clampedInitial));

        this.wireSlider(playControlsEl);
        this.wireBpmTapper(playControlsEl);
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
                value="${initialRate}"
              />
              <span id="sc-tempo-rate-value" style="width: 48px;">${initialRate.toFixed(2)}×</span>
              <button id="sc-tempo-bpm-tapper">TAP</button>
            </div>
        </div>
      </div>
    </section>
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
