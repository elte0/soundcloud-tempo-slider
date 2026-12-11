import {AudioElementService} from "./audioElement/AudioElementService";
import {AudioElementRepository} from "./audioElement/AudioElementRepository";
import {LoggingService} from "./logging/LoggingService";
import {PlaybackService} from "./playback/PlaybackService";
import {UIService} from "./ui/UIService";
import {BpmTapperService} from "./bpmTapper/BpmTapperService";
import {BpmAnalyzerService} from "./bpmAnalyzer/BpmAnalyzerService";
import {BPM_ANALYZER_ENABLED} from "./features";

export function runSoundCloudTempoSlider() {
    /**
     * Initialize
     */

    const loggingService = new LoggingService();
    loggingService.log("initializing")

    const audioElementRepository = new AudioElementRepository();
    const audioElementService = new AudioElementService(audioElementRepository, loggingService, BPM_ANALYZER_ENABLED);

    const playbackService = new PlaybackService(loggingService, audioElementRepository);

    const bpmTapperService = new BpmTapperService(playbackService);
    const bpmAnalyzerService = BPM_ANALYZER_ENABLED
        ? new BpmAnalyzerService(audioElementRepository, loggingService)
        : null;
    const uiService = new UIService(playbackService, loggingService, bpmTapperService, bpmAnalyzerService, audioElementService);

    if (bpmAnalyzerService) {
        audioElementService.onFullAudioLoaded((buffer) => {
            bpmAnalyzerService.analyzeBuffer(buffer);
        });
    } else {
        loggingService.log("BPM analyzer disabled");
    }

    window.addEventListener("message", (event) => {
        if (event.source !== window || event.data?.source !== "soundcloud-tempo-slider") return;
        if (event.data.type === "INIT") {
            const {oofImageURL} = event.data;
            uiService.init(oofImageURL);
        }
    });

    window.postMessage({
        source: "soundcloud-tempo-slider",
        type: "READY"
    }, "*");

    /**
     * Run
     */
    loggingService.log("running")
    audioElementService.run();
}
