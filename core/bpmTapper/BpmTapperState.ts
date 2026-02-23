export interface BpmTapperState {
    firstTapAt: Date | null;
    lastTapAt: Date | null;
    numberOfTaps: number | null;
    currentBpm: number | null;
    baseBpm: number | null;
}
