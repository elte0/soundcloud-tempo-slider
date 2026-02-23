import {LoggingService} from "../logging/LoggingService";
import {AudioElementRepository} from "./AudioElementRepository";

export class AudioElementService {
    constructor(
        private repository: AudioElementRepository,
        private loggingService: LoggingService
    ){
        this.repository = repository;
        this.loggingService = loggingService;
    }

    /**
     * State
     */
    private addAudioElement(audioElement: HTMLAudioElement) {
        this.repository.add(audioElement);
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
        this.loggingService.log("found soundcloud player audio element", audioElement);
        this.addAudioElement(audioElement);
    }
}