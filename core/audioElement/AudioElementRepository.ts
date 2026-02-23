export type AudioElementCallback = (element: HTMLAudioElement) => void;

export class AudioElementRepository {
    private audioElements: HTMLAudioElement[] = [];
    private listeners: AudioElementCallback[] = [];

    add(element: HTMLAudioElement) {
        this.audioElements.push(element);
        this.notifyListeners(element);
    }

    getAll(): HTMLAudioElement[] {
        return this.audioElements;
    }

    onElementAdded(callback: AudioElementCallback) {
        this.listeners.push(callback);
    }

    private notifyListeners(element: HTMLAudioElement) {
        this.listeners.forEach(listener => listener(element));
    }
}
