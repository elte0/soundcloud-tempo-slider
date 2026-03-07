import {BpmTapperState} from "./BpmTapperState";
import {PlaybackService} from "../playback/PlaybackService";

export class BpmTapperService {
    private static readonly TAP_TIMEOUT_MS = 1000;

    private state: BpmTapperState = {
        firstTapAt: null,
        lastTapAt: null,
        numberOfTaps: null,
        currentBpm: null,
        baseBpm: null,
    }

    constructor(private playbackService: PlaybackService) {}

    tap() {
        const now = new Date();
        
        if (this.isNewTapSeries(now)) {
            this.startNewTapSeries(now);
        } else {
            this.updateTapSeries(now);
        }
    }

    private isNewTapSeries(now: Date): boolean {
        return this.state.lastTapAt === null || (now.getTime() - this.state.lastTapAt.getTime()) > BpmTapperService.TAP_TIMEOUT_MS;
    }

    private startNewTapSeries(now: Date) {
        this.state.firstTapAt = now;
        this.state.lastTapAt = now;
        this.state.numberOfTaps = 1;
    }

    private updateTapSeries(now: Date) {
        this.state.lastTapAt = now;
        if (this.state.numberOfTaps !== null) {
            this.state.numberOfTaps++;
            const timeBetweenFirstAndLastTap = now.getTime() - this.state.firstTapAt!.getTime();
            const averageTimeBetweenTaps = timeBetweenFirstAndLastTap / (this.state.numberOfTaps - 1);
            const currentBpm = 60000 / averageTimeBetweenTaps;
            const currentRate = this.playbackService.getCurrentRate();
            const baseBpm = currentBpm / currentRate;
            this.state.currentBpm = currentBpm;
            this.state.baseBpm = baseBpm;
        }
    }

    getCurrentBpm(): number | null {
        return this.state.currentBpm;
    }

    getBaseBpm(): number | null {
        return this.state.baseBpm;
    }

    setBaseBpm(baseBpm: number) {
        this.state.baseBpm = baseBpm;
        const currentRate = this.playbackService.getCurrentRate();
        this.state.currentBpm = baseBpm * currentRate;
    }
}
