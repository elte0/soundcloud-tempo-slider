import { 
    analyzeFullBuffer
} from '../../node_modules/realtime-bpm-analyzer/dist/dist/index';
import {AudioElementRepository} from "../audioElement/AudioElementRepository";
import {LoggingService} from "../logging/LoggingService";

export class BpmAnalyzerService {
    private audioContext: AudioContext | null = null;
    private bpmStableCallback: ((bpm: number) => void) | null = null;

    constructor(
        private repository: AudioElementRepository,
        private loggingService: LoggingService
    ) {
        // We don't need to listen for handleNewAudioElement anymore since we'll use the full buffer
    }

    async analyzeBuffer(arrayBuffer: ArrayBuffer) {
        this.loggingService.log("BpmAnalyzerService: analyzing full buffer");
        try {
            if (!this.audioContext) {
                this.audioContext = new AudioContext();
            }

            // Decode the audio data
            const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer.slice(0));
            
            // Analyze the full buffer
            const tempos = await analyzeFullBuffer(audioBuffer);
            
            if (tempos && tempos.length > 0) {
                const topBpm = tempos[0].tempo;
                this.loggingService.log(`BpmAnalyzerService: analysis complete. BPM: ${topBpm}`);
                if (this.bpmStableCallback) {
                    this.bpmStableCallback(topBpm);
                }
            } else {
                this.loggingService.log("BpmAnalyzerService: no BPM candidates found in full buffer");
            }
        } catch (error) {
            this.loggingService.log("BpmAnalyzerService: failed to analyze full buffer", error);
        }
    }

    onBpmUpdate(callback: (bpm: number) => void) {
        // No-op for compatibility with UIService if needed, 
        // or we can remove it if we update UIService
    }

    onBpmStable(callback: (bpm: number) => void) {
        this.bpmStableCallback = callback;
    }
}
