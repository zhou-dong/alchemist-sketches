import React from 'react';
import { type TimelineSceneThree, render } from 'obelus-three-render';
import { useSyncObelusTheme } from '@alchemist/theta-sketch/theme/obelusTheme';
import { useDualThreeStage } from '@alchemist/theta-sketch/hooks/useDualThreeStage';
import { buildAnimateTimeline } from 'obelus-gsap-animator';
import { useSetOperationsDemoData } from './SetOperationsDemoShared';
import { useOrthographicImmediateResize } from '@alchemist/theta-sketch/hooks/useOrthographicResize';
import * as THREE from 'three';
import { at } from 'obelus';
import { Box, Container, Fade, Typography } from '@mui/material';
import { slideUp } from '@alchemist/shared';
import TimelinePlayer from '@alchemist/theta-sketch/components/TimelinePlayer';
import { clearScene, disposeDualSceneResources } from '@alchemist/theta-sketch/utils/threeUtils';
import { calculateStepTimings } from '@alchemist/theta-sketch/utils/narration';
import { useNavigate } from 'react-router-dom';
import { buildAxis, buildDot, buildNumber, buildKmvInfoLatex } from './KmvSetOperationsSharedThree';
import { KmvSetOperationHeader } from './KmvSetOperationsSharedComponents';
import { useStepNarrationPlayback } from '../../hooks/useStepNarrationPlayback';
import { registerCapture } from '../../utils/capture';

const NARRATION: Record<number, string> = {
    0: `On this page we compute a union, the items that appear in either stream, using two KMV sketches.`,
    1: `This is Sketch A. It contains the K smallest hash values from stream A.`,
    2: `This is Sketch B. It contains the K smallest hash values from stream B.`,
    3: `This is the union sketch. It starts empty.`,
    4: "We add the values from Sketch A and Sketch B to it.",
    5: "Some items appear in both streams, so we remove the duplicates and sort the values.",
    6: "Then we keep the K smallest values. Theta is the largest of them, the K-th smallest.",
    7: "The estimate is K divided by theta, minus one.",
    8: "Remember that KMV does not store theta; it infers it from the sketch. For a union, this works. The result has exactly K values, so its largest value is the correct theta, and we can reuse this result in the next operation.",
};

const { startTimes: NARRATION_START, durations: NARRATION_DUR } = calculateStepTimings(NARRATION, 1.0);

interface KmvUnionProps {
    sketchA: { values: number[]; theta: number };
    sketchB: { values: number[]; theta: number };
    union: { values: number[]; theta: number; estimated: number };
    k: number;
}

const Main = ({ sketchA, sketchB, union, k }: KmvUnionProps) => {
    // const theme = useTheme();
    // useSyncObelusTheme();
    const navigate = useNavigate();
    const { animationController, containerRef, scene, renderer, camera } = useDualThreeStage();

    useSyncObelusTheme();

    useOrthographicImmediateResize(
        renderer,
        camera as THREE.OrthographicCamera,
        { onResize: () => animationController?.renderAnimationOnce?.() }
    );

    const [timeline, setTimeline] = React.useState<any>(null);
    const [uiStep, setUiStep] = React.useState<number>(0);
    const {
        currentNarration,
        speakStep,
        stopPlayback,
        pausePlayback,
        startPlayback,
        resetNarrationState,
    } = useStepNarrationPlayback({
        narrations: NARRATION,
        uiStep,
        onResetUiStep: () => setUiStep(0),
        animationController,
        rate: 1.0,
    });

    React.useEffect(() => {
        if (!scene || !animationController) return;

        setUiStep(0);

        // Reset scene objects before (re)building.
        disposeDualSceneResources(scene);
        clearScene(scene);

        const startX = -window.innerWidth / 4;
        const endX = window.innerWidth / 4;

        const aY = window.innerHeight / 12 * 3 - window.innerHeight;
        const axisA = buildAxis({ x: startX, y: aY }, { x: endX, y: aY });
        const dotsA = sketchA.values.map((value) => buildDot({ x: startX, y: aY }, { x: endX, y: aY }, value, 1));
        const dotsA1 = sketchA.values.map((value) => buildDot({ x: startX, y: aY }, { x: endX, y: aY }, value, 1));
        const numbersA = sketchA.values.map((value, index) => buildNumber({ x: startX, y: aY }, { x: endX, y: aY }, value, sketchA.values.length, index, 1));
        const latexA = buildKmvInfoLatex("Sketch A (KMV)", aY, k, sketchA.theta, sketchA.theta > 0 ? k / sketchA.theta - 1 : 0, 1);

        const bY = window.innerHeight / 12 - window.innerHeight;
        const axisB = buildAxis({ x: startX, y: bY }, { x: endX, y: bY });
        const dotsB = sketchB.values.map((value) => buildDot({ x: startX, y: bY }, { x: endX, y: bY }, value, 1));
        const dotsB1 = sketchB.values.map((value) => buildDot({ x: startX, y: bY }, { x: endX, y: bY }, value, 1));
        const numbersB = sketchB.values.map((value, index) => buildNumber({ x: startX, y: bY }, { x: endX, y: bY }, value, sketchB.values.length, index, 1));
        const latexB = buildKmvInfoLatex("Sketch B (KMV)", bY, k, sketchB.theta, sketchB.theta > 0 ? k / sketchB.theta - 1 : 0, 1);

        const cY = -window.innerHeight / 12 - window.innerHeight;
        const axisC = buildAxis({ x: startX, y: cY }, { x: endX, y: cY });
        const dotsC = union.values.map((value) => buildDot({ x: startX, y: cY }, { x: endX, y: cY }, value, 0));
        const numbersC = union.values.map((value, index) => buildNumber({ x: startX, y: cY }, { x: endX, y: cY }, value, union.values.length, index, 0));
        const numbersABUnion = sketchA.values.concat(sketchB.values).map((value, index) => buildNumber({ x: startX, y: cY }, { x: endX, y: cY }, value, sketchA.values.length + sketchB.values.length, index, 0));
        const numbersABUnionSorted = [...new Set(sketchA.values.concat(sketchB.values))].sort((a, b) => a - b).map((value, index) => buildNumber({ x: startX, y: cY }, { x: endX, y: cY }, value, sketchA.values.length + sketchB.values.length, index, 0));
        const latexUnion = buildKmvInfoLatex("Union sketch (KMV)", cY, k, union.theta, union.theta > 0 ? k / union.theta - 1 : 0, 0);

        const timelineScene: TimelineSceneThree = {
            objects: [
                axisA.axisLine,
                ...(dotsA.map((dot) => dot.dot)),
                ...(dotsA1.map((dot) => dot.dot)),
                ...(numbersA.map((number) => number.number)),
                latexA.latex,
                axisB.axisLine,
                ...(dotsB.map((dot) => dot.dot)),
                ...(dotsB1.map((dot) => dot.dot)),
                ...(numbersB.map((number) => number.number)),
                latexB.latex,
                axisC.axisLine,
                ...(dotsC.map((dot) => dot.dot)),
                ...(numbersC.map((number) => number.number)),
                ...(numbersABUnion.map((number) => number.number)),
                ...(numbersABUnionSorted.map((number) => number.number)),
                latexUnion.latex,
            ],
            timeline: [
                at(NARRATION_START[1] ?? 1).animate(axisA.axisLineId, { position: { y: `+=${window.innerHeight}` } }, { duration: 1 }),
                ...dotsA.map((dot) =>
                    at(NARRATION_START[1] ?? 1).animate(
                        dot.dotId,
                        { position: { y: `+=${window.innerHeight}` } },
                        { duration: 1 }
                    )
                ),
                ...dotsA1.map((dot) =>
                    at(NARRATION_START[1] ?? 1).animate(
                        dot.dotId,
                        { position: { y: `+=${window.innerHeight}` } },
                        { duration: 1 }
                    )
                ),
                ...numbersA.map((number) =>
                    at(NARRATION_START[1] ?? 1).animate(
                        number.numberId,
                        { position: { y: `+=${window.innerHeight}` } },
                        { duration: 1 }
                    )
                ),
                at(NARRATION_START[1] ?? 1).animate(
                    latexA.latexId,
                    { position: { y: `+=${window.innerHeight}` } },
                    { duration: 1 }
                ),
                at(NARRATION_START[2] ?? 2).animate(axisB.axisLineId, { position: { y: `+=${window.innerHeight}` } }, { duration: 1 }),
                ...dotsB.map((dot) =>
                    at(NARRATION_START[2] ?? 2).animate(
                        dot.dotId,
                        { position: { y: `+=${window.innerHeight}` } },
                        { duration: 1 }
                    )
                ),
                ...dotsB1.map((dot) =>
                    at(NARRATION_START[2] ?? 2).animate(
                        dot.dotId,
                        { position: { y: `+=${window.innerHeight}` } },
                        { duration: 1 }
                    )
                ),
                ...numbersB.map((number) =>
                    at(NARRATION_START[2] ?? 2).animate(
                        number.numberId,
                        { position: { y: `+=${window.innerHeight}` } },
                        { duration: 1 }
                    )
                ),
                at(NARRATION_START[2] ?? 2).animate(
                    latexB.latexId,
                    { position: { y: `+=${window.innerHeight}` } },
                    { duration: 1 }
                ),
                at(NARRATION_START[3] ?? 3).animate(axisC.axisLineId, { position: { y: `+=${window.innerHeight}` } }, { duration: 1 }),
                ...dotsC.map((dot) =>
                    at(NARRATION_START[3] ?? 3).animate(
                        dot.dotId,
                        { position: { y: `+=${window.innerHeight}` } },
                        { duration: 1 }
                    )
                ),
                ...numbersC.map((number) =>
                    at(NARRATION_START[3] ?? 3).animate(
                        number.numberId,
                        { position: { y: `+=${window.innerHeight}` } },
                        { duration: 1 }
                    )
                ),
                ...numbersABUnion.map((number) =>
                    at(NARRATION_START[3] ?? 3).animate(
                        number.numberId,
                        { position: { y: `+=${window.innerHeight}` } },
                        { duration: 1 }
                    )
                ),
                ...numbersABUnionSorted.map((number) =>
                    at(NARRATION_START[3] ?? 3).animate(
                        number.numberId,
                        { position: { y: `+=${window.innerHeight}` } },
                        { duration: 1 }
                    )
                ),
                at(NARRATION_START[3] ?? 3).animate(
                    latexUnion.latexId,
                    { position: { y: `+=${window.innerHeight}` } },
                    { duration: 1 }
                ),
                ...dotsA1.map((dot) => at(NARRATION_START[4] ?? 4).animate(
                    dot.dotId,
                    { position: { y: `-=${window.innerHeight / 12 * 4}` } },
                    { duration: 1 }
                )),
                ...dotsB1.map((dot) => at(NARRATION_START[4] ?? 4).animate(
                    dot.dotId,
                    { position: { y: `-=${window.innerHeight / 12 * 2}` } },
                    { duration: 1 }
                )),
                ...numbersABUnion.map((number) =>
                    at(NARRATION_START[4] ?? 4).animate(
                        number.numberId,
                        { scale: { x: 1, y: 1, z: 1 } },
                        { duration: 1 }
                    )
                ),
                ...numbersABUnion.map((number) =>
                    at(NARRATION_START[5] ?? 5).animate(
                        number.numberId,
                        { scale: { x: 0, y: 0, z: 0 } },
                        { duration: 1 }
                    )
                ),
                ...numbersABUnionSorted.map((number) =>
                    at(NARRATION_START[5] ?? 5).animate(
                        number.numberId,
                        { scale: { x: 1, y: 1, z: 1 } },
                        { duration: 1 }
                    )
                ),
                ...dotsA1.map((dot) => at(NARRATION_START[6] ?? 6).animate(
                    dot.dotId,
                    { scale: { x: 0, y: 0, z: 0 } },
                    { duration: 1 }
                )),
                ...dotsB1.map((dot) => at(NARRATION_START[6] ?? 6).animate(
                    dot.dotId,
                    { scale: { x: 0, y: 0, z: 0 } },
                    { duration: 1 }
                )),
                ...dotsC.map((dot) =>
                    at(NARRATION_START[6] ?? 6).animate(
                        dot.dotId,
                        { scale: { x: 1, y: 1, z: 1 } },
                        { duration: 1 }
                    )
                ),
                ...numbersC.map((number) =>
                    at(NARRATION_START[6] ?? 6).animate(
                        number.numberId,
                        { scale: { x: 1, y: 1, z: 1 } },
                        { duration: 1 }
                    )
                ),
                ...numbersABUnionSorted.map((number) =>
                    at(NARRATION_START[6] ?? 6).animate(
                        number.numberId,
                        { scale: { x: 0, y: 0, z: 0 } },
                        { duration: 1 }
                    )
                ),
                at(NARRATION_START[6] ?? 6).animate(
                    latexUnion.latexId,
                    { scale: { x: 1, y: 1, z: 1 } },
                    { duration: 1 }
                ),
            ],
        };

        const records = render(timelineScene.objects, scene);
        animationController.renderAnimationOnce();

        const nextTimeline = buildAnimateTimeline(
            timelineScene.timeline,
            records,
            animationController.startAnimation,
            animationController.stopAnimation
        );

        // Keep overlay UI + narration synced to narration timing (seek/restart safe).

        const narrationSize = Object.keys(NARRATION).length;

        for (let i = 0; i < narrationSize; i++) {
            nextTimeline.call(() => setUiStep(i), [], NARRATION_START[i] ?? i);
        }
        // Ensure the timeline stays alive long enough for step-4 narration to finish
        // (otherwise onComplete can fire too early and cancel the utterance).
        nextTimeline.to({}, { duration: NARRATION_DUR[narrationSize - 1] ?? 1 }, NARRATION_START[narrationSize - 1] ?? narrationSize - 1);

        setTimeline(nextTimeline);
        const unregisterCapture = registerCapture(nextTimeline, animationController.renderAnimationOnce, {
            narration: NARRATION,
            narrationStarts: NARRATION_START,
        });

        return () => {
            unregisterCapture();
            nextTimeline?.kill?.();
            disposeDualSceneResources(scene);
            clearScene(scene);
        };
    }, [animationController, k, scene, sketchA.values, sketchB.values, union.values]);

    return (
        <>
            <KmvSetOperationHeader title="KMV Union" description="The union is the set of items in either stream. We merge the two sketches and keep the K smallest values. KMV does not store θ, but here it can infer the correct θ from the result, because the result has exactly K values." />

            {/* Subtitle Display */}
            <Fade in={!!currentNarration}>
                <Box
                    sx={{
                        position: 'fixed',
                        bottom: window.innerHeight / 20 + 120,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        maxWidth: 'min(900px, 92vw)',
                        zIndex: 10,
                        textAlign: 'center',
                        px: 2,
                        pointerEvents: 'none',
                    }}
                >
                    <Typography
                        variant="body2"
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
                maxWidth="sm"
                sx={{
                    position: 'fixed',
                    bottom: window.innerHeight / 20,
                    left: 0,
                    right: 0,
                    zIndex: 1000,
                    animation: `${slideUp} 1s ease-out 0.25s both`,
                }}
            >
                {timeline && animationController && (
                    <TimelinePlayer
                        timeline={timeline}
                        showNextButton={true}
                        showMuteButton={false}
                        nextButtonTooltip="Go to KMV Intersection"
                        enableNextButton={true}
                        onNext={() => {
                            stopPlayback();
                            navigate('/sketches/theta/kmv-set-operations/intersection');
                        }}
                        onStart={() => {
                            startPlayback();
                            // If starting from the beginning, speak the intro right away.
                            if (uiStep === 0) speakStep(0);
                        }}
                        onPause={() => {
                            pausePlayback();
                        }}
                        onComplete={() => {
                            stopPlayback();
                        }}
                        onRestart={() => {
                            stopPlayback();
                            resetNarrationState();
                            startPlayback();
                            timeline.restart();
                        }}
                    />
                )}
            </Container>
            <div ref={containerRef} data-capture-stage style={{ width: '100vw', height: '100vh' }} />
        </>
    );
}

export default function KmvUnion() {

    const k = 10;
    const streamASize = 15;
    const streamBSize = 20;

    const { sketchA, sketchB, union } = useSetOperationsDemoData(k, streamASize, streamBSize, 0);

    return (
        <Main sketchA={sketchA} sketchB={sketchB} union={union} k={k} />
    );
};
