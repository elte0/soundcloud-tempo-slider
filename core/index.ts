import {AudioElementService} from "./audioElement/AudioElementService";
import {LoggingService} from "./logging/LoggingService";
import {PlaybackService} from "./playback/PlaybackService";
import {UIService} from "./ui/UIService";
import {BpmTapperService} from "./bpmTapper/BpmTapperService";

export function runSoundCloudTempoSlider() {
    /**
     * Initialize
     */

    const loggingService = new LoggingService();
    loggingService.log("initializing")

    // Declare playbackService variable to be assigned after AudioElementService is created
    let playbackService: PlaybackService;

    const onSoundCloudPlayerAudioElementFound = (audioElement: HTMLAudioElement) => {
        loggingService.log("found soundcloud player audio element", audioElement);
        playbackService.addAudioElement(audioElement);
    }
    const audioElementService = new AudioElementService(onSoundCloudPlayerAudioElementFound, loggingService);

    // Now that AudioElementService exists, create PlaybackService with it as provider
    playbackService = new PlaybackService(loggingService, audioElementService);

    const bpmTapperService = new BpmTapperService(playbackService);
    const uiService = new UIService(playbackService, loggingService, bpmTapperService);

    window.addEventListener("message", (event) => {
        if (event.source !== window || event.data?.source !== "soundcloud-tempo-slider") return;
        if (event.data.type === "INIT") {
            const {oofImageURL} = event.data;
            uiService.init(oofImageURL);
        }
    });

    /**
     * Run
     */
    loggingService.log("running")
    audioElementService.run();
}
