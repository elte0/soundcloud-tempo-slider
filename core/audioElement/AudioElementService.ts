import {LoggingService} from "../logging/LoggingService";
import {AudioElementRepository} from "./AudioElementRepository";

export class AudioElementService {
    constructor(
        private repository: AudioElementRepository,
        private loggingService: LoggingService,
        private bpmCaptureEnabled: boolean = true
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
        if (!this.bpmCaptureEnabled) {
            // Without BPM analysis there is nothing to capture: leave SoundCloud's network and MediaSource alone.
            return;
        }
        this.interceptObjectURL();
        this.interceptMediaSource();
        this.interceptFetch();
        this.interceptXHR();
        this.setupSegmentCollection();
    }

    private segmentBuffers: ArrayBuffer[] = [];
    private capturedPlaylistUrls: string[] = [];
    private fullAudioBuffer: ArrayBuffer | null = null;
    private isWaitingForPlaylist = false;
    private playlistUrlMap: Map<string, string> = new Map();
    private activeAudioSrc: string | null = null;
    private lastAttemptedPlaylistUrl: string | null = null;
    private onFullAudioLoadedListeners: ((buffer: ArrayBuffer) => void)[] = [];
    private onDownloadStartListeners: (() => void)[] = [];

    onFullAudioLoaded(callback: (buffer: ArrayBuffer) => void) {
        this.onFullAudioLoadedListeners.push(callback);
    }

    onDownloadStart(callback: () => void) {
        this.onDownloadStartListeners.push(callback);
    }

    private notifyFullAudioLoaded(buffer: ArrayBuffer) {
        this.onFullAudioLoadedListeners.forEach(listener => listener(buffer));
    }

    private notifyDownloadStart() {
        this.onDownloadStartListeners.forEach(listener => listener());
    }

    private setupSegmentCollection() {
        (window as any).isCollectingSegments = false;
        (window as any).downloadAudio = async (silent: boolean = false, playlistUrl?: string) => {
            const urlToFetch = playlistUrl || this.capturedPlaylistUrls[0];
            if (!urlToFetch) {
                if (!silent) {
                    this.loggingService.log("No playlist URL found. Try playing a track.");
                    alert("No playlist URL found. Please start playing a track first.");
                }
                return null;
            }

            try {
                if (urlToFetch === this.lastAttemptedPlaylistUrl && silent) {
                    this.loggingService.log("BPM download already in progress for this URL. Skipping.");
                    return null;
                }
                this.lastAttemptedPlaylistUrl = urlToFetch;

                this.notifyDownloadStart();
                this.loggingService.log(`Fetching playlist: ${urlToFetch}`);
                const response = await fetch(urlToFetch);
                const text = await response.text();
                
                // Simple M3U8 parsing for segment URLs and init segments
                const lines = text.split('\n');
                const baseUrl = urlToFetch.substring(0, urlToFetch.lastIndexOf('/') + 1);
                const segmentUrls: string[] = [];
                let initSegmentUrl: string | null = null;

                for (let line of lines) {
                    line = line.trim();
                    if (!line) continue;

                    if (line.startsWith('#EXT-X-MAP:URI=')) {
                        // Extract URI from #EXT-X-MAP:URI="init.mp4"
                        const match = line.match(/URI="([^"]+)"/);
                        if (match && match[1]) {
                            const uri = match[1];
                            initSegmentUrl = uri.startsWith('http') ? uri : baseUrl + uri;
                        }
                    } else if (!line.startsWith('#')) {
                        if (line.startsWith('http')) {
                            segmentUrls.push(line);
                        } else {
                            segmentUrls.push(baseUrl + line);
                        }
                    }
                }

                if (segmentUrls.length === 0) {
                    this.loggingService.log("No segments found in playlist.");
                    return null;
                }

                this.loggingService.log(`Downloading ${segmentUrls.length} segments${initSegmentUrl ? ' (including init segment)' : ''}...`);
                const buffers: ArrayBuffer[] = [];
                
                // To keep track of progress for UI if needed
                (window as any).downloadProgress = 0;

                // Download init segment first if it exists
                if (initSegmentUrl) {
                    this.loggingService.log("Downloading initialization segment...");
                    const initRes = await fetch(initSegmentUrl);
                    const initBuf = await initRes.arrayBuffer();
                    buffers.push(initBuf);
                }

                for (let i = 0; i < segmentUrls.length; i++) {
                    const segRes = await fetch(segmentUrls[i]);
                    const segBuf = await segRes.arrayBuffer();
                    buffers.push(segBuf);
                    (window as any).downloadProgress = Math.round(((i + 1) / segmentUrls.length) * 100);
                    if (i % 5 === 0) this.loggingService.log(`Progress: ${(window as any).downloadProgress}%`);
                }

                this.loggingService.log("Merging segments...");
                
                // Concatenate all ArrayBuffers into one
                const totalLength = buffers.reduce((acc, buf) => acc + buf.byteLength, 0);
                const result = new Uint8Array(totalLength);
                let offset = 0;
                for (const buf of buffers) {
                    result.set(new Uint8Array(buf), offset);
                    offset += buf.byteLength;
                }
                
                this.fullAudioBuffer = result.buffer;
                this.notifyFullAudioLoaded(this.fullAudioBuffer);

                if (!silent) {
                    this.loggingService.log("Triggering download...");
                    const blob = new Blob([this.fullAudioBuffer], { type: 'audio/mp4' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'soundcloud_full_audio.m4a';
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                    this.loggingService.log("Download complete.");
                }
                
                (window as any).downloadProgress = null;
                return this.fullAudioBuffer;
            } catch (error) {
                this.loggingService.log("Full download failed:", error);
                if (!silent) {
                    alert("Full download failed. See console for details.");
                }
                (window as any).downloadProgress = null;
                return null;
            }
        };
    }

    private addCapturedPlaylistUrl(url: string) {
        // Only keep the last 5 unique playlist URLs
        if (this.capturedPlaylistUrls[0] === url) return;
        this.capturedPlaylistUrls.unshift(url);
        if (this.capturedPlaylistUrls.length > 5) {
            this.capturedPlaylistUrls.pop();
        }
    }

    private interceptFetch() {
        const originalFetch = window.fetch;
        const self = this;
        window.fetch = function(...args: any[]) {
            const url = typeof args[0] === 'string' ? args[0] : args[0].url;
            if (url.includes("playlist.m3u8")) {
                self.loggingService.log("Captured playlist URL:", url);
                self.addCapturedPlaylistUrl(url);
                (window as any).isCollectingSegments = true;
                
                if (self.isWaitingForPlaylist && url !== self.lastAttemptedPlaylistUrl) {
                    self.loggingService.log("Captured playlist URL while waiting. Triggering download.");
                    self.isWaitingForPlaylist = false;
                    (window as any).downloadAudio(true, url);
                }
            }
            if (url.includes(".mp3") || url.includes(".m4a") || url.includes(".ogg") || url.includes("cf-hls")) {
                self.loggingService.log("Fetch request for audio-related URL:", url);
            }
            return originalFetch.apply(this, args);
        };
    }

    private interceptXHR() {
        const originalOpen = XMLHttpRequest.prototype.open;
        const self = this;
        XMLHttpRequest.prototype.open = function(method: string, url: string | URL, ...args: any[]) {
            const urlString = url.toString();
            if (urlString.includes("playlist.m3u8")) {
                self.loggingService.log("Captured playlist URL via XHR:", urlString);
                self.addCapturedPlaylistUrl(urlString);
                (window as any).isCollectingSegments = true;

                if (self.isWaitingForPlaylist && urlString !== self.lastAttemptedPlaylistUrl) {
                    self.loggingService.log("Captured playlist URL via XHR while waiting. Triggering download.");
                    self.isWaitingForPlaylist = false;
                    (window as any).downloadAudio(true, urlString);
                }
            }
            if (urlString.includes(".mp3") || urlString.includes(".m4a") || urlString.includes(".ogg") || urlString.includes("cf-hls")) {
                self.loggingService.log("XHR request for audio-related URL:", urlString);
            }
            return originalOpen.call(this, method, url, ...args);
        } as any;
    }

    private interceptObjectURL() {
        const originalCreateObjectURL = URL.createObjectURL;
        const self = this;
        URL.createObjectURL = function(obj: any) {
            const url = originalCreateObjectURL.call(this, obj);
            self.loggingService.log("URL.createObjectURL created:", url, "from object:", obj);
            if (obj instanceof MediaSource) {
                self.loggingService.log("Blob URL created from MediaSource. This suggests fragmented loading (HLS/DASH).");
            }
            return url;
        };
    }

    private interceptMediaSource() {
        const originalAddSourceBuffer = MediaSource.prototype.addSourceBuffer;
        const self = this;
        MediaSource.prototype.addSourceBuffer = function(mime: string) {
            const buffer = originalAddSourceBuffer.call(this, mime);
            self.loggingService.log("MediaSource.addSourceBuffer called with mime:", mime);
            
            const originalAppendBuffer = buffer.appendBuffer;
            buffer.appendBuffer = function(data: BufferSource) {
                const actualData = data instanceof ArrayBuffer ? data : (data as any).buffer;
                if (actualData instanceof ArrayBuffer) {
                    self.loggingService.log("SourceBuffer.appendBuffer called with data size:", actualData.byteLength);
                    // Collect segment data. 
                    self.segmentBuffers.push(actualData.slice(0)); 
                    (window as any).isCollectingSegments = true;
                }
                return originalAppendBuffer.call(this, data);
            };
            
            return buffer;
        };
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

    private resetState(newSrc: string | null) {
        const isBlob = newSrc && newSrc.startsWith('blob:');
        const isCleared = !newSrc;

        if (isBlob || isCleared) {
            this.loggingService.log(`Resetting track-specific state for ${isBlob ? 'new blob track' : 'cleared source'}.`);
            this.fullAudioBuffer = null;
            this.segmentBuffers = [];
            this.isWaitingForPlaylist = false;
            // activeAudioSrc will be updated by the caller if needed
        } else {
            this.loggingService.log("Non-blob source detected. Not resetting state yet.");
        }
    }

    private handleAudioElement(audioElement: HTMLAudioElement) {
        this.loggingService.log("found soundcloud player audio element", audioElement);

        if (!this.bpmCaptureEnabled) {
            // Only register the element so the playback rate can be applied; no track tracking or src patching.
            this.addAudioElement(audioElement);
            return;
        }

        audioElement.addEventListener('play', () => {
            const currentSrc = audioElement.src;
            
            // If the src has changed since our last active track, we MUST reset state
            // even if loadstart hasn't fired yet.
            if (currentSrc !== this.activeAudioSrc) {
                this.loggingService.log("Play event detected track change before loadstart. Resetting state.");
                this.resetState(currentSrc);
                this.activeAudioSrc = currentSrc;
            }

            if (!this.fullAudioBuffer) {
                // Find a non-stale playlist URL from our history
                const playlistUrl = this.capturedPlaylistUrls.find(url => url !== this.lastAttemptedPlaylistUrl);
                
                if (playlistUrl) {
                    this.loggingService.log("Track started playing, found non-stale playlist URL. Triggering download.");
                    (window as any).downloadAudio(true, playlistUrl);
                } else {
                    this.loggingService.log("Play detected but no non-stale playlist URL available yet. Waiting...");
                    this.isWaitingForPlaylist = true;
                }
            }
        }, { passive: true });

        const logState = (event: string) => {
            this.loggingService.log(`audio event: ${event}`, {
                src: audioElement.src,
                currentSrc: audioElement.currentSrc,
                readyState: audioElement.readyState,
                networkState: audioElement.networkState,
                autoplay: audioElement.autoplay,
                preload: audioElement.preload,
                crossOrigin: audioElement.crossOrigin
            });
        };

        const events = ["loadstart", "play", "playing", "canplay", "loadedmetadata", "loadeddata", "srcChange"];
        events.forEach(event => {
            audioElement.addEventListener(event, () => {
                logState(event);
                if (event === "loadstart") {
                    const newSrc = audioElement.src;
                    const isNewTrack = !newSrc || !this.activeAudioSrc || (newSrc !== this.activeAudioSrc);

                    if (isNewTrack) {
                        this.loggingService.log("Loadstart detected track change. Resetting state.");
                        this.resetState(newSrc);
                        this.activeAudioSrc = newSrc;
                    } else {
                        this.loggingService.log("Loadstart for current active track. Ignoring reset.");
                    }
                }
            });
        });

        // Intercept src property
        const originalSrc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
        if (originalSrc && originalSrc.set) {
            const self = this;
            Object.defineProperty(audioElement, 'src', {
                get() {
                    return originalSrc.get?.call(this);
                },
                set(value) {
                    self.loggingService.log("audio element src set", value);
                    
                    // Proactively reset if the src is actually changing to a new blob or being cleared
                    if (value !== self.activeAudioSrc) {
                        self.loggingService.log("src set detected track change. Proactively resetting state.");
                        self.resetState(value);
                        // We don't set activeAudioSrc here yet, we wait for play/loadstart 
                        // to be sure it's the track that will actually play.
                    }
                    
                    originalSrc.set?.call(this, value);
                    logState("srcChange");
                },
                configurable: true,
                enumerable: true
            });
        }

        // Monitor attribute changes
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.type === 'attributes' && (mutation.attributeName === 'src' || mutation.attributeName === 'currentSrc')) {
                    this.loggingService.log(`attribute ${mutation.attributeName} changed`, audioElement.getAttribute(mutation.attributeName!));
                    logState("attributeChange");
                }
            });
        });
        observer.observe(audioElement, { attributes: true });

        this.addAudioElement(audioElement);
    }
}