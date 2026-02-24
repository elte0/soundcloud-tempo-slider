import {LoggingService} from "../logging/LoggingService";
import {AudioElementRepository} from "../audioElement/AudioElementRepository";

export const STORAGE_KEY = "sc_tempo_playbackRate";

export class PlaybackService {
    constructor(
        private loggingService: LoggingService,
        private audioElementsRepository: AudioElementRepository
    ) {
        this.audioElementsRepository.onElementAdded(element => this.addAudioElement(element));
    }

    private addAudioElement(audioElement: HTMLAudioElement) {
        // Do not keep internal state; just enforce behavior on the provided element
        this.enforcePlaybackRateOnAudioElement(audioElement);
    }

    private applyRateToAllPlayers() {
        const elements = this.audioElementsRepository.getAll();
        for (const audioElement of elements) {
            try {
                this.enforcePlaybackRateOnAudioElement(audioElement);
            } catch (_) {
                // Ignore errors (element might be detached or invalid)
            }
        }
    }

    private onPlayListeners: (() => void)[] = [];

    onPlay(callback: () => void) {
        this.onPlayListeners.push(callback);
    }

    private notifyOnPlay() {
        this.onPlayListeners.forEach(listener => listener());
    }

    private enforcePlaybackRateOnAudioElement(audioElement: HTMLAudioElement) {
        const currentRate = this.getCurrentRate();
        this.setPlaybackRateOnAudioElement(audioElement, currentRate);

        const onPlay = () => {
            const latestRate = this.getCurrentRate();
            this.setPlaybackRateOnAudioElement(audioElement, latestRate);
            this.notifyOnPlay();
        };

        audioElement.addEventListener("play", onPlay, {passive: true});
    }

    private setPlaybackRateOnAudioElement(audioElement: HTMLAudioElement, playbackRate: number) {
        audioElement.playbackRate = playbackRate;
        (audioElement as any).preservesPitch = false;
    }

    getCurrentRate(): number {
        const currentRateRaw = Number(localStorage.getItem(STORAGE_KEY));
        return Number.isFinite(currentRateRaw) ? currentRateRaw : 1;
    }

    setRate(rate: number) {
        localStorage.setItem(STORAGE_KEY, String(rate));
        this.applyRateToAllPlayers();
    }
}
