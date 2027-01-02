import React from 'react';
import { flushSync } from 'react-dom';
import gsap from 'gsap';
import { useNavigate } from 'react-router-dom';
import { Box, Container, Fade, Paper, Stack, Typography } from '@mui/material';
import { slideUp, useSpeech } from '@alchemist/shared';
import TimelinePlayer from '@alchemist/theta-sketch/components/TimelinePlayer';
import { calculateStepTimings } from '@alchemist/theta-sketch/utils/narration';
import { isCaptureMode, registerCapture } from '../../utils/capture';

import StepProgressIndicator from '../../components/StepProgressIndicator';
import { KmvSetOperationHeader } from './KmvSetOperationsSharedComponents';

const DESCRIPTION = `
KMV can do all three set operations, but after an intersection or difference we can't use the result for another operation. The fix is to store θ together with the values. That is a Theta Sketch.
`;

const NARRATION: Record<number, string> = {
    0: "Let's recap the catch, and see how to fix it.",
    1: "After an intersection or difference, the result has fewer than K values. KMV does not store theta; it works theta out from the values. So it gets the wrong theta, and we can't use the result for another operation.",
    2: "The fix is simple: store theta together with the values. Then the next operation can read the right theta instead of guessing it. A sketch that stores theta is called a Theta Sketch.",
};

// Fades are real-time transitions; in capture mode they must be instant so a frame never catches one mid-way.
const FADE_MS = isCaptureMode() ? 0 : 450;

const { startTimes: NARRATION_START, durations: NARRATION_DUR } = calculateStepTimings(NARRATION, 1.0);

export default function KmvLimitAndSolution() {
    const navigate = useNavigate();
    const { speak, stop } = useSpeech({ rate: 1.0 });
    const [timeline, setTimeline] = React.useState<gsap.core.Timeline | null>(null);
    const [uiStep, setUiStep] = React.useState(0);
    const [currentNarration, setCurrentNarration] = React.useState('');

    React.useEffect(() => {
        const tl = gsap.timeline({ paused: true });
        const stepIds = Object.keys(NARRATION).map(Number).sort((a, b) => a - b);

        stepIds.forEach((step) => {
            const atTime = NARRATION_START[step] ?? 0;
            const duration = NARRATION_DUR[step] ?? 0.8;

            tl.call(() => {
                const text = NARRATION[step] ?? '';
                setUiStep(step);
                setCurrentNarration(text);
                if (text) speak(text);
            }, undefined, atTime);

            tl.to({}, { duration }, atTime);
        });

        setTimeline(tl);

        // Capture seeks suppress timeline callbacks, so set the visible step from the timeline time instead.
        const unregisterCapture = registerCapture(
            tl,
            () => {
                const t = tl.time();
                const current = stepIds.filter((step) => (NARRATION_START[step] ?? 0) <= t).pop() ?? 0;
                flushSync(() => {
                    setUiStep(current);
                    setCurrentNarration(NARRATION[current] ?? '');
                });
            },
            { narration: NARRATION, narrationStarts: NARRATION_START },
        );

        return () => {
            unregisterCapture();
            tl.kill();
            stop();
        };
    }, [speak, stop]);

    return (
        <>
            <KmvSetOperationHeader title="KMV Limit and Solution" description={DESCRIPTION} />

            <StepProgressIndicator currentStepId={4} />

            <Container
                maxWidth="md"
                sx={{
                    minHeight: '100vh',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    py: 4,
                }}
            >
                <Stack
                    data-capture-stage
                    spacing={5}
                    direction="column"
                    alignItems="stretch"
                    justifyContent="center"
                    sx={{
                        width: '100%',
                        maxWidth: { xs: '92vw', md: 900 },
                        mx: 'auto',
                        background: "transparent",
                        transform: { xs: 'translateY(-4vh)', md: 'translateY(-6vh)' },
                    }}
                >
                    <Fade in={uiStep >= 1} timeout={FADE_MS}>
                        <Paper
                            variant="outlined"
                            sx={{
                                p: 2.5,
                                background: "transparent",
                            }}
                        >
                            <Typography variant="subtitle1" sx={{ fontWeight: 900, mb: 1.25 }}>
                                The catch in KMV
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.85 }}>
                                KMV does not store θ; it works it out from the stored values. An intersection or difference uses the shared
                                <strong> θ = min(θ_A, θ_B)</strong>, but its result has fewer than K values, so the θ worked out from it is wrong.
                                We can't use the result for another operation.
                            </Typography>
                        </Paper>
                    </Fade>

                    <Fade in={uiStep >= 2} timeout={FADE_MS}>
                        <Paper
                            variant="outlined"
                            sx={{
                                p: 2.5,
                                background: "transparent",
                            }}
                        >
                            <Typography variant="subtitle1" sx={{ fontWeight: 900, mb: 1.25 }}>
                                The fix: store θ (Theta Sketch)
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.85 }}>
                                We store θ together with the values in the result. The next operation reads the right θ instead of guessing it.
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.25 }}>
                                <strong>Theta Sketch = KMV values + stored θ</strong>
                            </Typography>
                        </Paper>
                    </Fade>
                </Stack>
            </Container>

            <Fade in={!!currentNarration}>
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
                    <Typography variant="body2" sx={{ color: 'text.primary', px: 3, py: 1.25 }}>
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
                {timeline && (
                    <TimelinePlayer
                        timeline={timeline}
                        showNextButton={true}
                        onNext={() => {
                            speechSynthesis.cancel();
                            timeline.pause();
                            stop();
                            navigate('/sketches/theta/set-operations/intro');
                        }}
                        nextButtonTooltip="Go to Theta Sketch"
                        enableNextButton={true}
                        onStart={() => {
                            timeline.play();
                            speechSynthesis.resume();
                        }}
                        onPause={() => {
                            timeline.pause();
                            speechSynthesis.pause();
                        }}
                        onComplete={() => {
                            speechSynthesis.cancel();
                            timeline.pause();
                            stop();
                        }}
                        onRestart={() => {
                            speechSynthesis.cancel();
                            timeline.restart();
                            speechSynthesis.resume();
                        }}
                    />
                )}
            </Container>
        </>
    );
}
