import React, { useCallback, useRef } from 'react';
import { at } from 'obelus';
import { createDualRenderer, createOrthographicCamera } from "../utils/threeUtils";
import { buildAnimateTimeline } from 'obelus-gsap-animator';
import { useThreeContainer } from "../hooks/useThreeContainer";
import { useOrthographicImmediateResize } from "../hooks/useOrthographicResize";
import { render, axis, latex, ring, text, DualScene } from 'obelus-three-render';
import { type Animatable } from "obelus";
import { AnimationController } from "../utils/animation-controller";
import StepTitle from '../components/StepTitle';
import { axisStyle, textStyle, ringStyle, useSyncObelusTheme } from '../theme/obelusTheme';
import { useTheme, useSpeech } from '@alchemist/shared';
import { Container, Box, Typography, Fade } from '@mui/material';
import TimelinePlayer from '../components/TimelinePlayer';
import * as THREE from 'three';
import { useThetaSketchProgress } from '../contexts/ThetaSketchProgressContext';
import { calculateStepTimings } from '../utils/narration';
import { ensureSpeechVoicesReady } from '../utils/speech';
import StepProgressIndicator from '../components/StepProgressIndicator';
import { slideUp } from '@alchemist/shared';
import { useNavigate } from 'react-router-dom';
import { registerCapture } from '../utils/capture';

// Narration for each timeline step
const STEP_NARRATIONS: Record<number, string> = {
    0: "What is order statistics? Let's start with a simple case.",
    1: "If we want to split a line into two equal parts, we can use one node to do it.",
    2: "The expected value of that node is one half.",
    3: "Similarly, if we want to split a line into three equal parts, we will need two nodes.",
    4: "The first node's value is one third.",
    5: "The second node's value is two thirds.",
    6: "We can rewrite the first node's value as 1 over 1 plus 1.",
    7: "Similarly, one-third can be rewritten as 1 over 2 plus 1.",
    8: "And two-thirds can be rewritten as 2 over 2 plus 1.",
    9: "What does this mean? In 1 over 1 plus 1, the total number of nodes is 1.",
    10: "And the index of the node is 1.",
    11: "In 1 over 2 plus 1, the total number of nodes is 2.",
    12: "And the index of the node is 1.",
    13: "In 2 over 2 plus 1, the total number of nodes is also 2.",
    14: "And the index of the node is 2.",
    15: "What does this mean? We can generalize the formula as k over n plus 1, which gives the expected value of the k-th node out of n nodes. This is called order statistics.",
    16: "This can be proven using the Beta distribution. However, the Beta distribution is beyond the scope of this sketch, so we'll skip the proof.",
    17: "On the next page, we'll see how to use order statistics to estimate the total number of nodes, which is called the k-th smallest estimation.",
};

// Calculate step durations and cumulative start times
const { startTimes: STEP_START_TIMES, durations: STEP_DURATIONS } = calculateStepTimings(STEP_NARRATIONS);
const narrationSize = Object.keys(STEP_NARRATIONS).length;

const OrderStatisticsExpression = `\\mathbb{E}[X_{(k)}] = \\frac{k}{n+1}`;
const BetaDistributionExpectedValueExpression = `
\\mathbb{E}[\\text{Beta}(\\alpha, \\beta)] = \\frac{\\alpha}{\\alpha + \\beta}

\\quad \\Rightarrow \\quad
\\mathbb{E}[X_{(k)}] = \\frac{k}{k + (n - k + 1)}

\\quad\\Rightarrow \\quad
\\mathbb{E}[X_{(k)}] = \\frac{k}{n + 1}
`;

const kTh = (k: number, n: string) => `\\frac{${k}}{\\text{${n}}}`;

const buildStepSceneObjects = (): Animatable<THREE.Object3D>[] => {

    const scaleYAdjector = -35;
    const scaleNumeratorYAdjector = scaleYAdjector + 15;
    const scaleDenominatorYAdjector = scaleYAdjector - 13;

    const z = 0;
    const height = window.innerHeight / 6;
    const halfWidth = Math.min(window.innerWidth / 4, 600);
    const scale0 = (y: number) => ({ x: -halfWidth, y, z });
    const scale1 = (y: number) => ({ x: halfWidth, y, z });

    function scaleK(dotCount: number, k: number) {
        const startX = 0 - halfWidth;
        const endX = halfWidth;

        const axisWidth = endX - startX;
        const step = axisWidth / (dotCount + 1);
        const x = startX + step * k;
        return x;
    }

    const stepSceneObjects: Animatable<THREE.Object3D>[] = [
        latex("order_statistics_expression", OrderStatisticsExpression, { x: scaleK(1, 1), y: height + height / 2 - window.innerHeight, z }, { ...textStyle, fontSize: "20px" }),

        axis("axis_1", { x: -halfWidth, y: height - window.innerHeight, z }, { x: halfWidth, y: height - window.innerHeight, z }, { ...axisStyle, dotCount: 3 }),
        text("axis_1_start", "0", scale0(height + scaleYAdjector - window.innerHeight), textStyle),
        text("axis_1_end", "1", scale1(height + scaleYAdjector - window.innerHeight), textStyle),
        latex("axis_1_k_1", "\\frac{1}{2}", { x: scaleK(1, 1), y: height + scaleYAdjector - window.innerHeight, z }, textStyle),

        axis("axis_2", { x: -halfWidth, y: 0 - window.innerHeight, z }, { x: halfWidth, y: 0 - window.innerHeight, z }, { ...axisStyle, dotCount: 4 }),
        text("axis_2_start", "0", scale0(0 + scaleYAdjector - window.innerHeight), textStyle),
        text("axis_2_end", "1", scale1(0 + scaleYAdjector - window.innerHeight), textStyle),
        latex("axis_2_k_1", "\\frac{1}{3}", { x: scaleK(2, 1), y: 0 + scaleYAdjector - window.innerHeight, z }, textStyle),
        latex("axis_2_k_2", "\\frac{2}{3}", { x: scaleK(2, 2), y: 0 + scaleYAdjector - window.innerHeight, z }, textStyle),

        // expression
        latex("axis_1_k_1_expression_1", `= ${kTh(1, '1 + 1')}`, { x: scaleK(1, 1) + 50, y: height + scaleYAdjector - window.innerHeight, z }, textStyle),
        latex("axis_2_k_1_expression_1", `= ${kTh(1, '2 + 1')}`, { x: scaleK(2, 1) + 50, y: 0 + scaleYAdjector - window.innerHeight, z }, textStyle),
        latex("axis_2_k_2_expression_1", `= ${kTh(2, '2 + 1')}`, { x: scaleK(2, 2) + 50, y: 0 + scaleYAdjector - window.innerHeight, z }, textStyle),

        // rings
        ring("axis_1_k_1_ring_1", 10, 1.5, { x: scaleK(1, 1) + 43, y: height + scaleDenominatorYAdjector - window.innerHeight, z }, ringStyle),
        latex("axis_1_k_1_ring_1_k", "n = 1", { x: scaleK(1, 1) + 115, y: height + scaleDenominatorYAdjector - window.innerHeight, z }, textStyle),
        ring("axis_1_k_1_ring_2", 10, 1.5, { x: scaleK(1, 1) + 60, y: height + scaleNumeratorYAdjector - window.innerHeight, z }, ringStyle),
        latex("axis_1_k_1_ring_2_k", "k = 1", { x: scaleK(1, 1) + 115, y: height + scaleNumeratorYAdjector - 5 - window.innerHeight, z }, textStyle),

        ring("axis_2_k_1_ring_1", 10, 1, { x: scaleK(2, 1) + 43, y: 0 + scaleDenominatorYAdjector - window.innerHeight, z }, ringStyle),
        latex("axis_2_k_1_ring_1_k", "n = 2", { x: scaleK(2, 1) + 115, y: 0 + scaleDenominatorYAdjector - window.innerHeight, z }, textStyle),
        ring("axis_2_k_1_ring_2", 10, 1, { x: scaleK(2, 1) + 60, y: 0 + scaleNumeratorYAdjector - window.innerHeight, z }, ringStyle),
        latex("axis_2_k_1_ring_2_k", "k = 1", { x: scaleK(2, 1) + 115, y: 0 + scaleNumeratorYAdjector - 5 - window.innerHeight, z }, textStyle),
        ring("axis_2_k_2_ring_1", 10, 1, { x: scaleK(2, 2) + 43, y: 0 + scaleDenominatorYAdjector - window.innerHeight, z }, ringStyle),
        latex("axis_2_k_2_ring_1_k", "n = 2", { x: scaleK(2, 2) + 115, y: 0 + scaleDenominatorYAdjector - window.innerHeight, z }, textStyle),
        ring("axis_2_k_2_ring_2", 10, 1, { x: scaleK(2, 2) + 60, y: 0 + scaleNumeratorYAdjector - window.innerHeight, z }, ringStyle),
        latex("axis_2_k_2_ring_2_k", "k = 2", { x: scaleK(2, 2) + 115, y: 0 + scaleNumeratorYAdjector - 5 - window.innerHeight, z }, textStyle),

        latex("beta_distribution_expected_value_expression", BetaDistributionExpectedValueExpression, { x: scaleK(1, 1), y: 0 - height - window.innerHeight, z }, { ...textStyle })
    ];

    return stepSceneObjects;
};

const moveUp = (step: number, id: string) => {
    const time = STEP_START_TIMES[step] ?? step;
    return at(time).animate(id, { position: { y: `+=${window.innerHeight}` } }, { duration: 0.8 });
};

const timelineSteps = [
    moveUp(0 + 1, "axis_1"),
    moveUp(0 + 1, "axis_1_start"),
    moveUp(0 + 1, "axis_1_end"),

    moveUp(1 + 1, "axis_1_k_1"),

    moveUp(2 + 1, "axis_2"),
    moveUp(2 + 1, "axis_2_start"),
    moveUp(2 + 1, "axis_2_end"),

    moveUp(3 + 1, "axis_2_k_1"),
    moveUp(4 + 1, "axis_2_k_2"),

    // expression
    moveUp(5 + 1, "axis_1_k_1_expression_1"),
    moveUp(6 + 1, "axis_2_k_1_expression_1"),
    moveUp(7 + 1, "axis_2_k_2_expression_1"),

    // rings axis_1
    moveUp(8 + 1, "axis_1_k_1_ring_1"),
    moveUp(8 + 1, "axis_1_k_1_ring_1_k"),

    moveUp(9 + 1, "axis_1_k_1_ring_2"),
    moveUp(9 + 1, "axis_1_k_1_ring_2_k"),

    // rings axis_2
    moveUp(10 + 1, "axis_2_k_1_ring_1"),
    moveUp(10 + 1, "axis_2_k_1_ring_1_k"),

    moveUp(11 + 1, "axis_2_k_1_ring_2"),
    moveUp(11 + 1, "axis_2_k_1_ring_2_k"),

    moveUp(12 + 1, "axis_2_k_2_ring_1"),
    moveUp(12 + 1, "axis_2_k_2_ring_1_k"),

    moveUp(13 + 1, "axis_2_k_2_ring_2"),
    moveUp(13 + 1, "axis_2_k_2_ring_2_k"),

    // equations
    moveUp(14 + 1, "order_statistics_expression"),
    moveUp(15 + 1, "beta_distribution_expected_value_expression"),
];

const renderer = createDualRenderer();
const scene = new DualScene();
const camera = createOrthographicCamera();
const animationController = new AnimationController(renderer, scene, camera);

const records = render(buildStepSceneObjects(), scene);
const timelinePlayer = buildAnimateTimeline(
    timelineSteps,
    records,
    animationController.startAnimation,
    animationController.stopAnimation
);

// Ensure the timeline stays alive long enough for step-4 narration to finish
// (otherwise onComplete can fire too early and cancel the utterance).
timelinePlayer.to({}, { duration: STEP_DURATIONS[narrationSize - 1] ?? 1 }, STEP_START_TIMES[narrationSize - 1] ?? narrationSize - 1);

function OrderStatisticsPageContent() {
    const { completeStep, isStepCompleted } = useThetaSketchProgress();
    const [currentNarration, setCurrentNarration] = React.useState<string>('');
    const { mode } = useTheme();
    const { getCurrentVoice } = useSpeech({ rate: 1.0 });
    const navigate = useNavigate();
    const lastSpokenStepRef = useRef<number>(-1);
    const speechRequestIdRef = useRef<number>(0);
    const playbackVoiceRef = useRef<SpeechSynthesisVoice | null>(null);

    const cleanupPlayback = useCallback(() => {
        speechRequestIdRef.current += 1;
        timelinePlayer.pause();
        animationController.stopAnimation();
        speechSynthesis.cancel();
        setCurrentNarration('');
    }, []);

    // Sync Three.js materials with the current global theme
    useSyncObelusTheme();

    const { containerRef } = useThreeContainer(renderer);

    // Speak narration for a step
    const speakStep = useCallback((stepIndex: number) => {
        const narration = STEP_NARRATIONS[stepIndex];
        if (narration && stepIndex !== lastSpokenStepRef.current) {
            lastSpokenStepRef.current = stepIndex;
            setCurrentNarration(narration);

            const requestId = ++speechRequestIdRef.current;
            void (async () => {
                // Lock one voice per playback session.
                if (!playbackVoiceRef.current) {
                    await ensureSpeechVoicesReady();
                    if (requestId !== speechRequestIdRef.current) return;
                    playbackVoiceRef.current = getCurrentVoice();
                }

                if (requestId !== speechRequestIdRef.current) return;
                speechSynthesis.cancel();
                const utterance = new SpeechSynthesisUtterance(narration);
                utterance.rate = 1.0;
                if (playbackVoiceRef.current) {
                    utterance.voice = playbackVoiceRef.current;
                }
                utterance.onend = () => {
                    if (requestId === speechRequestIdRef.current) {
                        setCurrentNarration('');
                    }
                };
                utterance.onerror = () => {
                    if (requestId === speechRequestIdRef.current) {
                        setCurrentNarration('');
                    }
                };
                speechSynthesis.speak(utterance);
            })();
        }
    }, [getCurrentVoice]);

    // Add callbacks to timeline for each step
    React.useEffect(() => {
        if (!timelinePlayer) return;

        // Add callbacks for steps >= 1.
        // Step 0 is triggered explicitly from onStart/onRestart to avoid restart race conditions.
        Object.keys(STEP_NARRATIONS).forEach((stepKey) => {
            const stepIndex = parseInt(stepKey);
            if (stepIndex === 0) return;
            const startTime = STEP_START_TIMES[stepIndex] ?? stepIndex;
            timelinePlayer.call(() => speakStep(stepIndex), [], startTime);
        });

        return () => {
            speechSynthesis.cancel();
        };
    }, [speakStep]);

    // Video capture (apps/video): expose the timeline so the scene can be rendered frame by frame.
    React.useEffect(
        () =>
            registerCapture(timelinePlayer, animationController.renderAnimationOnce, {
                narration: STEP_NARRATIONS,
                narrationStarts: STEP_START_TIMES,
            }),
        []
    );

    // Redraw the scene when component mounts to ensure visibility
    React.useEffect(() => {
        animationController.renderAnimationOnce();
    }, []);

    // Re-render the scene when mode changes to apply new colors
    React.useEffect(() => {
        animationController.renderAnimationOnce();
    }, [mode]);

    // Keep scene centered on window resize (camera + renderer only; no object position changes)
    useOrthographicImmediateResize(renderer, camera as THREE.OrthographicCamera, {
        onResize: () => animationController.renderAnimationOnce(),
    });

    React.useEffect(() => {
        return () => {
            cleanupPlayback();
        };
    }, [cleanupPlayback]);

    return (
        <>
            <StepTitle title="Order Statistics" />
            <StepProgressIndicator
                currentStepId={1}
                onBeforeNavigate={() => {
                    cleanupPlayback();
                }}
            />

            {/* Subtitle Display */}
            <Fade in={!!currentNarration}>
                <Box
                    data-capture-hide
                    sx={{
                        position: 'fixed',
                        bottom: window.innerHeight / 20 + 120,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        maxWidth: '80%',
                        zIndex: 1001,
                        textAlign: 'center',
                    }}
                >
                    <Typography
                        variant="body1"
                        sx={{
                            color: 'text.primary',
                            px: 3,
                            py: 1.5,
                        }}
                    >
                        {currentNarration}
                    </Typography>
                </Box>
            </Fade>

            <Container
                data-capture-hide
                maxWidth="md"
                sx={{
                    position: 'fixed',
                    bottom: window.innerHeight / 20,
                    left: 0,
                    right: 0,
                    zIndex: 1000,
                    animation: `${slideUp} 1s ease-out 0.25s both`,
                }}
            >
                <TimelinePlayer
                    timeline={timelinePlayer}
                    showNextButton={true}
                    onNext={() => {
                        cleanupPlayback();
                        navigate('/sketches/theta/kse');
                    }}
                    nextButtonTooltip="Go to K-th Smallest Estimation"
                    enableNextButton={isStepCompleted(1)}
                    onStart={() => {
                        animationController.startAnimation();
                        speechSynthesis.resume();
                        if ((timelinePlayer?.progress?.() ?? 0) === 0) {
                            lastSpokenStepRef.current = -1;
                            speakStep(0);
                        }
                    }}
                    onPause={() => {
                        animationController.stopAnimation();
                        speechSynthesis.pause();
                    }}
                    onRestart={() => {
                        cleanupPlayback();
                        playbackVoiceRef.current = null;
                        lastSpokenStepRef.current = -1;
                        timelinePlayer.restart();
                        animationController.startAnimation();
                        speechSynthesis.resume();
                        speakStep(0);
                    }}
                    onComplete={() => {
                        animationController.stopAnimation();
                        completeStep(1);
                    }}
                />
            </Container>

            <div data-capture-stage ref={containerRef} style={{ width: '100vw', height: '100vh' }} />
        </>
    );
}

export default OrderStatisticsPageContent
