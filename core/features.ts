/**
 * Build-time feature switches.
 *
 * BPM_ANALYZER_ENABLED: automatic BPM detection of the current track.
 * When false, the extension does not intercept fetch/XHR/MediaSource/URL.createObjectURL,
 * does not download any track segments and does not run realtime-bpm-analyzer.
 * Only the tempo slider and the manual TAP button remain.
 */
export const BPM_ANALYZER_ENABLED = false;
