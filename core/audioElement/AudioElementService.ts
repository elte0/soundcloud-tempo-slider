import {AudioElementState} from "./AudioElementState";
import {LoggingService} from "../logging/LoggingService";

export class AudioElementService {
    constructor(
        private onSoundCloudPlayerAudioElementFound: (audioElement: HTMLAudioElement) => void,
        private loggingService: LoggingService
    ){
        this.onSoundCloudPlayerAudioElementFound = onSoundCloudPlayerAudioElementFound;
        this.loggingService = loggingService;
    }

    private state = new AudioElementState()

    /**
     * State
     */
    private addAudioElement(audioElement: HTMLAudioElement) {
        this.state.audioElements.push(audioElement);
    }

    getAudioElements(): HTMLAudioElement[] {
        return this.state.audioElements;
    }

    run() {
        this.loggingService.log("intercepting createElement")
        Document.prototype.createElement = this.createCreateElementInterceptor(this.handleAudioElement.bind(this));
    }

    private createCreateElementInterceptor(audioElementHandler: (audioElement: HTMLAudioElement) => void): typeof Document.prototype.createElement {
        const originalCreateElement = Document.prototype.createElement;
        return function (tagName: string, ...args: any[]) {
            const createdElement = originalCreateElement.call(this, tagName, ...args);
            if (createdElement instanceof HTMLAudioElement) {
                audioElementHandler(createdElement)
            }
            return createdElement;
        }
    }

    private handleAudioElement(audioElement: HTMLAudioElement) {
        this.addAudioElement(audioElement);
        this.onSoundCloudPlayerAudioElementFound(audioElement);
    }
}