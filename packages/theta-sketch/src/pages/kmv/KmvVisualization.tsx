import React from 'react';
import gsap from 'gsap';
import { at } from 'obelus';
import { clearScene, createDualRenderer, createOrthographicCamera } from "../../utils/threeUtils";
import { buildAnimateTimeline } from 'obelus-gsap-animator';
import { useThreeContainer } from "../../hooks/useThreeContainer";
import { DualScene, type TimelineSceneThree, render, axis, text, circle, latex, line } from 'obelus-three-render';
import { AnimationController } from "../../utils/animation-controller";
import TimelinePlayer from '../../components/TimelinePlayer';
import { Box, Container, Fade, Typography } from '@mui/material';
import { axisStyle, textStyle, circleStyle, lineStyle, useSyncObelusTheme } from '../../theme/obelusTheme';
import { useThetaSketchProgress } from '../../contexts/ThetaSketchProgressContext';
import { useSpeech } from '@alchemist/shared';
import { slideUp } from '@alchemist/shared';
import { useOrthographicImmediateResize } from '@alchemist/theta-sketch/hooks/useOrthographicResize';
import { ensureSpeechVoicesReady } from '@alchemist/theta-sketch/utils/speech';
import * as THREE from 'three';
import { useNavigate } from 'react-router-dom';
import { registerCapture } from '../../utils/capture';
import StepProgressIndicator from '@alchemist/theta-sketch/components/StepProgressIndicator';

// Scene dimensions, measured from the current window each time the scene is built (not once at import,
// so a window resized after the page module loaded does not leave the scene misplaced).
const measureLayout = () => {
    const axisWidth = window.innerWidth / 2;
    return {
        height: window.innerHeight,
        axisWidth,
        xAlign: -axisWidth / 2,
        axisY: window.innerHeight / 10 - window.innerHeight,
    };
};
type Layout = ReturnType<typeof measureLayout>;

// Build axis elements
const buildAxis = ({ axisWidth, axisY }: Layout) => {
    const start = { x: -axisWidth / 2, y: axisY };
    const end = { x: axisWidth / 2, y: axisY };
    return [
        axis("axis", start, end, { ...axisStyle, dotCount: 2 }),
        text("axis_start", "0", { ...start, y: axisY - 15 }, textStyle),
        text("axis_end", "1", { ...end, y: axisY - 15 }, textStyle),
    ]
};

// Build dashboard elements
//    K = 5
//      θ
// ---- | ----
//     0.5
//   N = 100
// Estimated = (K / θ) - 1
const buildDashboard = (k: number, { height, axisWidth, xAlign, axisY }: Layout) => {
    return [
        text("k_value", `K = ${k}`, { y: height / 10 * 2 - height, x: 0 }, textStyle),
        latex("theta_latex", "\\theta", { x: axisWidth + xAlign, y: axisY + 30 }, textStyle),
        line("theta_line", { x: axisWidth + xAlign, y: axisY + 15 }, { x: axisWidth + xAlign, y: axisY }, 2, lineStyle),
        text("theta_value", "1", { x: axisWidth + xAlign, y: axisY - 15 }, textStyle),
        text("n_value", `N(Expected) = 0`, { y: -height }, textStyle),
        text("estimated", "Estimated = (K / θ) - 1", { y: -height - 30 }, textStyle),
    ]
};

// Animation to display axis and dashboard
const displayAxisAndDashboard = ({ height }: Layout, startTime: number = 0) => {
    const steps = ["axis", "axis_start", "axis_end", "theta_line", "theta_latex", "theta_value", "estimated", "k_value", "n_value"];
    return steps.map((id) => at(startTime).animate(id, { position: { y: `+=${height}` } }, { duration: 1 }));
}

interface TimelineEntry {
    id: string;
    k: number;
    theta: number;
    n: number;
    estimated: number;
    circle: any;
    updatedThetaX: number;
    hash: number;
    // Step at which this dot stops counting (ignored on arrival, or pushed out when theta drops below it); null if it never does.
    invalidAt: number | null;
}

// A dot that no longer counts fades to this opacity.
const INVALID_OPACITY = 0.2;

// Build timeline entries from hash values
const buildTimelineEntries = (size: number, k: number, { axisWidth, xAlign, axisY }: Layout): TimelineEntry[] => {
    const radius = 3;

    // Build hash values and shuffle them randomly
    const buildHashValues = (size: number): number[] => {
        const set = new Set<number>();
        while (set.size < size) {
            const hash: number = Math.random();
            set.add(hash);
        }
        const shuffledArray = Array.from(set).sort(() => Math.random() - 0.5);
        return shuffledArray;
    }

    const hashValues = buildHashValues(size);

    let previousThetaX = axisWidth + xAlign;
    const entries: TimelineEntry[] = hashValues.map((hash, index) => {
        const x = hash * axisWidth + xAlign;
        const id = "circle_" + index;
        // Each dot gets its own material so it can fade on its own.
        const dotMaterial = circleStyle.clone();
        dotMaterial.transparent = true;
        const newCircle = circle(id, radius, { x, y: axisY }, dotMaterial);
        const sortedHashes = hashValues.slice(0, index + 1).sort((a, b) => a - b);
        const n: number = index + 1;
        const theta: number = k > n ? 1 : sortedHashes[k - 1];
        const estimated: number = k > n ? n : (k / theta) - 1;

        const thetaX = theta * axisWidth + xAlign;
        const updatedThetaX = thetaX - previousThetaX;
        previousThetaX = thetaX;

        return { id, k, theta, n, estimated, updatedThetaX, circle: newCircle, hash, invalidAt: null as number | null };
    });

    // A dot counts while its hash is at most the current theta; once theta drops below it, it no longer counts.
    entries.forEach((step, j) => {
        for (let i = 0; i <= j; i++) {
            if (entries[i].invalidAt === null && entries[i].hash > step.theta) {
                entries[i].invalidAt = j;
            }
        }
    });
    return entries;
}

// Build GSAP timeline from entries
const buildTimeline = (entries: TimelineEntry[], { height }: Layout, startOffset: number = 0) => {
    const timeline: any[] = [];

    entries.forEach((entry, index) => {
        const { id, k, theta, n, estimated, updatedThetaX, invalidAt } = entry;
        const t = startOffset + index + 2; // Timeline position with offset
        timeline.push(
            at(t).animate(id, { position: { y: `+=${height}` } }, { duration: 1 })
        );
        timeline.push(
            at(t).animate("n_value", { element: { textContent: `N(Expected) = ${n}` } }, { duration: 0 })
        );
        timeline.push(
            at(t).animate("estimated", { element: { textContent: `Estimated = (K / θ) - 1 = (${k} / ${theta.toFixed(2)}) - 1 = ${estimated.toFixed(2)}` } }, { duration: 0 })
        );
        timeline.push(
            at(t).animate("theta_line", { position: { x: `+=${updatedThetaX}` } }, { duration: 1 })
        );
        timeline.push(
            at(t).animate("theta_latex", { position: { x: `+=${updatedThetaX}` } }, { duration: 1 })
        );
        timeline.push(
            at(t).animate("theta_value", { element: { textContent: `${theta.toFixed(2)}` } }, { duration: 0 })
        );
        timeline.push(
            at(t).animate("theta_value", { position: { x: `+=${updatedThetaX}` } }, { duration: 1 })
        );
        if (invalidAt !== null) {
            // Ignored dots fade once they have landed; pushed-out dots fade as theta moves past them.
            const fadeTime = startOffset + invalidAt + 2 + (invalidAt === index ? 1 : 0);
            timeline.push(
                at(fadeTime).animate(id, { material: { opacity: INVALID_OPACITY } }, { duration: 0.5 })
            );
        }
    });

    return timeline;
}

// Module-level Three.js instances
const renderer = createDualRenderer();
const camera = createOrthographicCamera();
const scene = new DualScene();
const animationController = new AnimationController(renderer, scene, camera);

// Intro narration (explains what this page shows); it plays while the animation runs.
// Includes the implementation rules from KmvIntroCard (but as audio only).
const buildIntroNarration = (k: number) => `Let's run KMV on a stream.
Each dot is an item, hashed into a value between 0 and 1 and placed on the number line.
KMV keeps only the K smallest hash values. Here, K is ${k}.
Theta is the K-th smallest value, shown by the vertical line.

The rules are simple. If the sketch is not full, add the new value.
If it is full, compare the new value to theta. If it is smaller, add it and remove the largest stored value. If it is larger, ignore it.
Values that are ignored or removed fade out.

As more items arrive, the estimate is K divided by theta, minus 1.

Now, enjoy watching the sketch update on the number line.
`;

// When the intro narration starts on the timeline (seconds).
const INTRO_START = 0.5;

interface KmvVisualizationProps {
    k: number;
    streamSize: number;
    onBuildComplete?: () => void;
}

export default function KmvVisualization({
    k,
    streamSize,
    onBuildComplete,
}: KmvVisualizationProps) {
    const { completeStep } = useThetaSketchProgress();
    const { getCurrentVoice } = useSpeech({ rate: 1.0 });
    const navigate = useNavigate();
    // Sync Three.js materials with the current global theme
    useSyncObelusTheme();

    const [timeline, setTimeline] = React.useState<any>(null);
    const [currentSubtitle, setCurrentSubtitle] = React.useState<string>('');
    const hasBuiltRef = React.useRef(false);
    const speechRequestIdRef = React.useRef(0);
    const playbackVoiceRef = React.useRef<SpeechSynthesisVoice | null>(null);

    const { containerRef } = useThreeContainer(renderer);

    // Subtitle progress tracking for the intro narration (best-effort timing).
    const subtitleIntervalRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
    const narrationStartTimeRef = React.useRef<number>(0);
    const narrationEstimatedDurationMsRef = React.useRef<number>(0);
    const narrationPauseStartedAtRef = React.useRef<number | null>(null);
    const sentenceDataRef = React.useRef<Array<{ text: string; start: number; end: number }> | null>(null);
    const sentenceRangesRef = React.useRef<Array<{ text: string; startIndex: number; endIndex: number }> | null>(null);
    const isNarratingRef = React.useRef(false);
    const boundaryDrivenRef = React.useRef(false);
    const boundaryEverFiredRef = React.useRef(false);

    const stopSubtitleTracking = React.useCallback(() => {
        if (subtitleIntervalRef.current) {
            clearInterval(subtitleIntervalRef.current);
            subtitleIntervalRef.current = null;
        }
    }, []);

    const startSubtitleTracking = React.useCallback(() => {
        stopSubtitleTracking();
        subtitleIntervalRef.current = setInterval(() => {
            if (!isNarratingRef.current) return;
            const duration = narrationEstimatedDurationMsRef.current;
            if (!duration) return;
            const elapsed = Date.now() - narrationStartTimeRef.current;
            const progress = Math.min(Math.max(elapsed / duration, 0), 1) * 100;
            const data = sentenceDataRef.current;
            if (!data || data.length === 0) return;

            const sentence = data.find((s) => progress >= s.start && progress < s.end) ?? data[data.length - 1];
            if (sentence?.text) setCurrentSubtitle(sentence.text);
        }, 100);
    }, [stopSubtitleTracking]);

    const pauseSubtitleTracking = React.useCallback(() => {
        if (!isNarratingRef.current) return;
        if (boundaryDrivenRef.current) return;
        narrationPauseStartedAtRef.current = Date.now();
        stopSubtitleTracking();
    }, [stopSubtitleTracking]);

    const resumeSubtitleTracking = React.useCallback(() => {
        if (!isNarratingRef.current) return;
        if (boundaryDrivenRef.current) return;
        const pausedAt = narrationPauseStartedAtRef.current;
        if (pausedAt) {
            narrationStartTimeRef.current += Date.now() - pausedAt;
            narrationPauseStartedAtRef.current = null;
        }
        startSubtitleTracking();
    }, [startSubtitleTracking]);

    const cleanupPlayback = React.useCallback(() => {
        speechRequestIdRef.current += 1;
        timeline?.pause();
        animationController.stopAnimation();
        speechSynthesis.cancel();
        isNarratingRef.current = false;
        stopSubtitleTracking();
        setCurrentSubtitle('');
    }, [timeline, stopSubtitleTracking]);

    // Speak the intro narration
    const speakIntro = React.useCallback((text: string) => {
        if (!text) return;
        const requestId = ++speechRequestIdRef.current;
        void (async () => {
            if (!playbackVoiceRef.current) {
                await ensureSpeechVoicesReady();
                if (requestId !== speechRequestIdRef.current) return;
                playbackVoiceRef.current = getCurrentVoice();
            }
            if (requestId !== speechRequestIdRef.current) return;

            speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = 1.0;
            if (playbackVoiceRef.current) {
                utterance.voice = playbackVoiceRef.current;
            }

            boundaryDrivenRef.current = false;
            boundaryEverFiredRef.current = false;

            // Prepare sentence ranges for boundary-aligned subtitles.
            // We keep indices into the original text so `event.charIndex` maps correctly.
            const sentenceRegex = /[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g;
            const matches = Array.from(text.matchAll(sentenceRegex));
            const ranges = (matches.length > 0 ? matches : [{ 0: text, index: 0 } as any]).map((m: any) => {
                const raw = String(m[0] ?? '');
                const startIndex = Number(m.index ?? 0);
                const endIndex = startIndex + raw.length;
                const display = raw.replace(/\s+/g, ' ').trim();
                return { text: display, startIndex, endIndex };
            }).filter((s) => s.text.length > 0);
            sentenceRangesRef.current = ranges;

            // Fallback sentence list for time-based tracking (same display text).
            const sentenceList = ranges.length > 0 ? ranges.map((r) => r.text) : [text.replace(/\s+/g, ' ').trim()];
            const totalWords = text.split(/\s+/).filter(Boolean).length || 1;

            let cumulative = 0;
            const data = sentenceList.map((s) => {
                const wc = s.split(/\s+/).filter(Boolean).length || 1;
                const weight = wc / totalWords;
                const start = cumulative;
                cumulative += weight * 100;
                return { text: s, start, end: cumulative };
            });
            sentenceDataRef.current = data;

            // Estimate duration: conservative speaking speed so we don't jump early.
            const wordsPerSecond = 2.0 * utterance.rate; // ~120 wpm at rate=1
            const estimatedMs = (totalWords / wordsPerSecond) * 1000;
            narrationEstimatedDurationMsRef.current = Math.max(estimatedMs, 800);
            narrationStartTimeRef.current = Date.now();
            narrationPauseStartedAtRef.current = null;
            isNarratingRef.current = true;

            // Start at the first sentence.
            setCurrentSubtitle(data[0]?.text ?? '');
            startSubtitleTracking();

            // Prefer boundary-driven subtitle updates when available.
            utterance.onboundary = (event: SpeechSynthesisEvent) => {
                const charIndex = (event as any).charIndex as number | undefined;
                if (typeof charIndex !== 'number') return;
                boundaryEverFiredRef.current = true;
                boundaryDrivenRef.current = true;

                const rs = sentenceRangesRef.current;
                if (!rs || rs.length === 0) return;
                const current = rs.find((r) => charIndex >= r.startIndex && charIndex < r.endIndex) ?? rs[rs.length - 1];
                if (current?.text) setCurrentSubtitle(current.text);

                // Once boundaries are firing, stop the time-based tracker to avoid jitter.
                stopSubtitleTracking();
            };

            utterance.onend = () => {
                if (requestId !== speechRequestIdRef.current) return;
                isNarratingRef.current = false;
                stopSubtitleTracking();
                setCurrentSubtitle('');
            };
            utterance.onerror = () => {
                if (requestId !== speechRequestIdRef.current) return;
                isNarratingRef.current = false;
                stopSubtitleTracking();
                setCurrentSubtitle('');
            };

            speechSynthesis.speak(utterance);
        })();
    }, [getCurrentVoice, startSubtitleTracking, stopSubtitleTracking]);

    // Cleanup on unmount: stop animation + cancel any ongoing speech.
    // (Avoid setState in cleanup to prevent updates on unmounted component.)
    React.useEffect(() => {
        return () => {
            speechRequestIdRef.current += 1;
            animationController.stopAnimation();
            speechSynthesis.cancel();
            isNarratingRef.current = false;
            stopSubtitleTracking();
        };
    }, [stopSubtitleTracking]);

    // Build timeline when component mounts
    React.useEffect(() => {
        if (!hasBuiltRef.current) {
            hasBuiltRef.current = true;
            buildAndSetTimeline();
        }
    }, [k, streamSize]);

    // Video capture (apps/video): expose the timeline once it is built. The video must also last as long as
    // the spoken intro, which can be longer than the animation.
    React.useEffect(() => {
        if (!timeline) return;
        const speechSeconds = window.__narrationDurations?.[0] ?? 0;
        return registerCapture(
            {
                duration: () => Math.max(timeline.duration(), INTRO_START + speechSeconds),
                pause: () => timeline.pause(),
                time: (t: number, suppressEvents?: boolean) => timeline.time(t, suppressEvents),
            },
            animationController.renderAnimationOnce,
            { narration: { 0: buildIntroNarration(k) }, narrationStarts: { 0: INTRO_START } },
        );
    }, [timeline, k]);

    useOrthographicImmediateResize(renderer, camera as THREE.OrthographicCamera, {
        onResize: () => animationController.renderAnimationOnce(),
    });

    const buildAndSetTimeline = () => {
        animationController.stopAnimation();
        gsap.globalTimeline.clear();
        clearScene(scene);
        animationController.renderAnimationOnce();

        const introNarration = buildIntroNarration(k);
        const animationStartTime = 0;

        const layout = measureLayout();
        const entries = buildTimelineEntries(streamSize, k, layout);

        const stepScene: TimelineSceneThree = {
            objects: [
                ...buildDashboard(k, layout),
                ...buildAxis(layout),
                ...entries.map(entry => entry.circle),
            ],
            timeline: [
                ...displayAxisAndDashboard(layout, animationStartTime),
                ...buildTimeline(entries, layout, animationStartTime),
            ],
        }

        const record = render(stepScene.objects, scene as any);
        const newTimeline = buildAnimateTimeline(
            stepScene.timeline,
            record,
            animationController.startAnimation,
            animationController.stopAnimation
        );

        // Brief introduction about this page - starts at the beginning
        newTimeline.call(() => {
            speakIntro(introNarration);
        }, [], INTRO_START);

        setTimeline(newTimeline);
        onBuildComplete?.();
    }

    return (
        <>
            <StepProgressIndicator
                currentStepId={3}
                onBeforeNavigate={() => {
                    cleanupPlayback();
                }}
            />
            {/* Subtitle display for current narration */}
            <Fade in={!!currentSubtitle}>
                <Box
                    data-capture-hide
                    sx={{
                        position: 'fixed',
                        bottom: window.innerHeight / 20 + 120,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: 'min(900px, calc(100vw - 32px))',
                        zIndex: 10,
                        textAlign: 'center',
                        pointerEvents: 'none',
                    }}
                >
                    <Typography
                        variant="body1"
                        sx={{
                            color: 'text.primary',
                            px: 3,
                            py: 1.5,
                            lineHeight: 1.6,
                        }}
                    >
                        {currentSubtitle}
                    </Typography>
                </Box>
            </Fade>

            {/* Timeline Player */}
            {timeline && (
                <Container
                    data-capture-hide
                    maxWidth="sm"
                    sx={{
                        position: 'fixed',
                        bottom: window.innerHeight / 20,
                        left: 0,
                        right: 0,
                        zIndex: 10,
                        animation: `${slideUp} 1s ease-out 0.25s both`,
                    }}
                >
                    <TimelinePlayer
                        timeline={timeline}
                        showNextButton={true}
                        showMuteButton={false}
                        onNext={() => {
                            cleanupPlayback();
                            navigate('/sketches/theta/kmv-set-operations/intro');
                        }}
                        nextButtonTooltip="Go to KMV Set Operations"
                        enableNextButton={true}
                        onStart={() => {
                            animationController.startAnimation();
                            speechSynthesis.resume();
                            resumeSubtitleTracking();
                        }}
                        onPause={() => {
                            animationController.stopAnimation();
                            speechSynthesis.pause();
                            pauseSubtitleTracking();
                        }}
                        onRestart={() => {
                            cleanupPlayback();
                            playbackVoiceRef.current = null;
                            timeline.restart();
                            animationController.startAnimation();
                            speechSynthesis.resume();
                        }}
                        onComplete={() => {
                            animationController.stopAnimation();
                            speechSynthesis.cancel();
                            isNarratingRef.current = false;
                            stopSubtitleTracking();
                            setCurrentSubtitle('');
                            completeStep(3);
                        }}
                    />
                </Container>
            )}

            {/* Three.js Canvas Container */}
            <div data-capture-stage ref={containerRef} style={{ width: '100vw', height: '100vh' }} />
        </>
    );
}

// Export rebuild function for use in parent component
export { animationController };
