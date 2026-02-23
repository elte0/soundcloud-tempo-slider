import {AudioElementService} from "./audioElement/AudioElementService";

export  function runSoundCloudTempoSlider() {
    /**
     * Initialize
     */

    const onSoundCloudPlayerAudioElementFound = (audioElement: HTMLAudioElement) => {
        // Log something
    }
    const audioElementService = new AudioElementService(onSoundCloudPlayerAudioElementFound);

    /**
     * Run
     */

    audioElementService.run();
}
