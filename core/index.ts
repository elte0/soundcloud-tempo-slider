import {AudioElementService} from "./audioElement/AudioElementService";
import {AudioElementRepository} from "./audioElement/AudioElementRepository";
import {LoggingService} from "./logging/LoggingService";
import {PlaybackService} from "./playback/PlaybackService";
import {UIService} from "./ui/UIService";
import {BpmTapperService} from "./bpmTapper/BpmTapperService";
import {BpmAnalyzerService} from "./bpmAnalyzer/BpmAnalyzerService";

export function runSoundCloudTempoSlider() {
    /**
     * Initialize
     */

    const loggingService = new LoggingService();
    loggingService.log("initializing")

    const audioElementRepository = new AudioElementRepository();
    const audioElementService = new AudioElementService(audioElementRepository, loggingService);

    const playbackService = new PlaybackService(loggingService, audioElementRepository);

    const bpmTapperService = new BpmTapperService(playbackService);
    const bpmAnalyzerService = new BpmAnalyzerService(audioElementRepository, loggingService);
    const uiService = new UIService(playbackService, loggingService, bpmTapperService, bpmAnalyzerService, audioElementService);

    audioElementService.onFullAudioLoaded((buffer) => {
        bpmAnalyzerService.analyzeBuffer(buffer);
    });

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
