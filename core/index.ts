import {AudioElementService} from "./audioElement/AudioElementService";
import {LoggingService} from "./logging/LoggingService";

export  function runSoundCloudTempoSlider() {
    /**
     * Initialize
     */

    const loggingService = new LoggingService();
    loggingService.log("initializing")

    const onSoundCloudPlayerAudioElementFound = (audioElement: HTMLAudioElement) => {
        loggingService.log("found soundcloud player audio element", audioElement);
    }
    const audioElementService = new AudioElementService(onSoundCloudPlayerAudioElementFound, loggingService);

    /**
     * Run
     */
    loggingService.log("running")
    audioElementService.run();
}
