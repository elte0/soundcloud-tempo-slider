import {AudioElementState} from "./AudioElementState";

export class AudioElementService {
    constructor(private onSoundCloudPlayerAudioElementFound: (audioElement: HTMLAudioElement) => void){
        this.onSoundCloudPlayerAudioElementFound = onSoundCloudPlayerAudioElementFound;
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
        // Immediately register and notify for any created HTMLAudioElement
        this.addAudioElement(audioElement);
        this.onSoundCloudPlayerAudioElementFound(audioElement);
    }
}