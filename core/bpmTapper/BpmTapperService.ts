import {BpmTapperState} from "./BpmTapperState";
import {PlaybackService} from "../playback/PlaybackService";

export class BpmTapperService {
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
        const isNewTapSeries = this.state.lastTapAt === null || (now.getTime() - this.state.lastTapAt.getTime()) > 1000;
        
        if (isNewTapSeries) {
            this.state.firstTapAt = now;
            this.state.lastTapAt = now;
            this.state.numberOfTaps = 1;
        } else {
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
    }

    getCurrentBpm(): number | null {
        return this.state.currentBpm;
    }

    getBaseBpm(): number | null {
        return this.state.baseBpm;
    }
}
