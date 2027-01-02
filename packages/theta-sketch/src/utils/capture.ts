// Capture hook for apps/video (Playwright).
//
// Scene pages call `registerCapture` after they build their GSAP timeline. When the page is opened
// with `?capture=1`, the video tool drives the scene frame by frame through `window.__capture`
// instead of pressing Play, so output does not depend on real time.

export interface CaptureApi {
    /** Total timeline length in seconds. */
    duration: number;
    /** Jump to time `t` (seconds) and draw exactly one frame. */
    seek: (t: number) => void;
    /** Narration text per step, so the video tool can synthesize audio. */
    narration?: Record<number, string>;
    /** Start time (seconds) of each narration step on the timeline. */
    narrationStarts?: Record<number, number>;
}

declare global {
    interface Window {
        __capture?: CaptureApi;
        /** Set by apps/video before the page loads: real spoken length (seconds) per narration step. */
        __narrationDurations?: Record<number, number>;
    }
}

interface CaptureTimeline {
    duration: () => number;
    pause: () => unknown;
    time: (t: number, suppressEvents?: boolean) => unknown;
}

export function isCaptureMode(): boolean {
    return new URLSearchParams(window.location.search).has('capture');
}

/** A query parameter, but only in capture mode (so it never changes how the normal web page behaves). */
export function captureParam(name: string): string | null {
    return isCaptureMode() ? new URLSearchParams(window.location.search).get(name) : null;
}

/** Exposes `window.__capture` in capture mode. Returns a cleanup function for useEffect. */
export function registerCapture(
    timeline: CaptureTimeline,
    renderOnce: () => void,
    narration?: Pick<CaptureApi, 'narration' | 'narrationStarts'>,
): () => void {
    if (!isCaptureMode()) return () => {};

    const api: CaptureApi = {
        duration: timeline.duration(),
        ...narration,
        seek: (t) => {
            timeline.pause();
            timeline.time(t, true); // suppress callbacks: no React state updates or speech while seeking
            // CSS keyframe animations (background orbs and particles) run on the real-time clock,
            // so pin them to the same moment. Transitions are left alone.
            for (const animation of document.getAnimations()) {
                if (animation instanceof CSSAnimation) {
                    animation.pause();
                    animation.currentTime = t * 1000;
                }
            }
            renderOnce();
        },
    };
    window.__capture = api;

    return () => {
        if (window.__capture === api) delete window.__capture;
    };
}
