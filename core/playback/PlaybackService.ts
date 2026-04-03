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
    private onPlaybackStateChangeListeners: ((isPlaying: boolean) => void)[] = [];

    onPlay(callback: () => void) {
        this.onPlayListeners.push(callback);
    }

    onPlaybackStateChange(callback: (isPlaying: boolean) => void) {
        this.onPlaybackStateChangeListeners.push(callback);
    }

    onTrackChange(callback: () => void) {
        this.onTrackChangeListeners.push(callback);
    }

    private onTrackChangeListeners: (() => void)[] = [];

    private notifyOnPlay() {
        this.onPlayListeners.forEach(listener => listener());
    }

    private notifyPlaybackStateChange(isPlaying: boolean) {
        this.onPlaybackStateChangeListeners.forEach(listener => listener(isPlaying));
    }

    private notifyTrackChange() {
        this.onTrackChangeListeners.forEach(listener => listener());
    }

    private enforcePlaybackRateOnAudioElement(audioElement: HTMLAudioElement) {
        const currentRate = this.getCurrentRate();
        this.setPlaybackRateOnAudioElement(audioElement, currentRate);

        const onPlay = () => {
            const latestRate = this.getCurrentRate();
            this.setPlaybackRateOnAudioElement(audioElement, latestRate);
            this.notifyOnPlay();
            this.notifyPlaybackStateChange(true);
        };

        const onPause = () => {
            this.notifyPlaybackStateChange(false);
        };

        audioElement.addEventListener("play", onPlay, {passive: true});
        audioElement.addEventListener("pause", onPause, {passive: true});
        audioElement.addEventListener("ended", onPause, {passive: true});
        audioElement.addEventListener("loadstart", () => this.notifyTrackChange(), {passive: true});
    }

    isAnyPlaying(): boolean {
        const elements = this.audioElementsRepository.getAll();
        return elements.some(el => !el.paused && !el.ended);
    }

    private setPlaybackRateOnAudioElement(audioElement: HTMLAudioElement, playbackRate: number) {
        audioElement.playbackRate = playbackRate;
        (audioElement as any).preservesPitch = false;
    }

    getCurrentRate(): number {
        const storedValue = localStorage.getItem(STORAGE_KEY);
        if (storedValue === null) {
            return 1;
        }

        const currentRateRaw = Number(storedValue);
        return (Number.isFinite(currentRateRaw) && currentRateRaw > 0) ? currentRateRaw : 1;
    }

    setRate(rate: number) {
        localStorage.setItem(STORAGE_KEY, String(rate));
        this.applyRateToAllPlayers();
    }
}
