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
KMV can do all three set operations: union, intersection, and difference. The catch is that after an intersection or a difference, we can't use the result for another operation.
`;

const NARRATION: Record<number, string> = {
    0: "KMV can do all three set operations: union, intersection, and difference. Each one gives us an answer. But there is a catch. Sometimes we can't use that answer for another operation. Let's see when.",
    1: "Union works, and we can use the result again. The result keeps exactly K values. KMV works out theta from the biggest one, and it is the right theta.",
    2: "Intersection works too, and we get the answer. But the result has fewer than K values. KMV works out theta from them, and gets the wrong theta. So we can't use this result for another operation.",
    3: "Difference works too, and we get the answer. It has the same catch, for the same reason.",
    4: "Next, we look at each operation, starting with union.",
};

// Card transitions are real-time; in capture mode they must be instant so a frame never catches one mid-way.
const CARD_TRANSITION = isCaptureMode()
    ? 'none'
    : 'opacity 520ms cubic-bezier(0.22, 1, 0.36, 1), transform 520ms cubic-bezier(0.22, 1, 0.36, 1), filter 520ms ease';

const { startTimes: NARRATION_START, durations: NARRATION_DUR } = calculateStepTimings(NARRATION, 1.0);

export default function KmvSetOperationsIntroPage() {
    const navigate = useNavigate();
    const { speak, stop } = useSpeech({ rate: 1.0 });
    const [timeline, setTimeline] = React.useState<gsap.core.Timeline | null>(null);
    const [uiStep, setUiStep] = React.useState(0);
    const [currentNarration, setCurrentNarration] = React.useState('');
    const isMutedRef = React.useRef(false);

    React.useEffect(() => {
        const tl = gsap.timeline({ paused: true });
        const stepIds = Object.keys(NARRATION)
            .map((k) => Number(k))
            .sort((a, b) => a - b);

        stepIds.forEach((step) => {
            const atTime = NARRATION_START[step] ?? 0;
            const duration = NARRATION_DUR[step] ?? 0.8;

            tl.call(() => {
                const text = NARRATION[step] ?? '';
                setUiStep(step);
                setCurrentNarration(text);
                if (!isMutedRef.current && text) speak(text);
            }, undefined, atTime);

            // Keep a segment for player progress/scrubbing.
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
            <StepProgressIndicator currentStepId={4} />

            <KmvSetOperationHeader title="KMV Set Operations" description={DESCRIPTION} />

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
                    spacing={2.5}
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
                    <Box
                        sx={{
                            opacity: uiStep >= 1 ? 1 : 0,
                            visibility: uiStep >= 1 ? 'visible' : 'hidden',
                            transform: uiStep >= 1 ? 'translateY(0px) scale(1)' : 'translateY(16px) scale(0.985)',
                            filter: uiStep >= 1 ? 'blur(0px)' : 'blur(3px)',
                            transition: CARD_TRANSITION,
                            willChange: 'opacity, transform, filter',
                            pointerEvents: uiStep >= 1 ? 'auto' : 'none',
                        }}
                    >
                        <Paper
                            variant="outlined"
                            sx={{
                                p: 2.5,
                                background: "transparent",
                            }}
                        >
                            <Typography variant="subtitle1" sx={{ fontWeight: 900, mb: 1 }}>
                                Union (A ∪ B): works, and the result can be used again
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.8 }}>
                                The result has exactly K values, so θ can be inferred as max(values).
                            </Typography>
                        </Paper>
                    </Box>

                    <Box
                        sx={{
                            opacity: uiStep >= 2 ? 1 : 0,
                            visibility: uiStep >= 2 ? 'visible' : 'hidden',
                            transform: uiStep >= 2 ? 'translateY(0px) scale(1)' : 'translateY(16px) scale(0.985)',
                            filter: uiStep >= 2 ? 'blur(0px)' : 'blur(3px)',
                            transition: CARD_TRANSITION,
                            willChange: 'opacity, transform, filter',
                            pointerEvents: uiStep >= 2 ? 'auto' : 'none',
                        }}
                    >
                        <Paper
                            variant="outlined"
                            sx={{
                                p: 2.5,
                                background: "transparent",
                            }}
                        >
                            <Typography variant="subtitle1" sx={{ fontWeight: 900, mb: 1 }}>
                                Intersection (A ∩ B): works, but the result can't be used again
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.8 }}>
                                It uses a shared θ = min(θ_A, θ_B), but the result has fewer than K values, so the θ inferred from it is wrong.
                            </Typography>
                        </Paper>
                    </Box>

                    <Box
                        sx={{
                            opacity: uiStep >= 3 ? 1 : 0,
                            visibility: uiStep >= 3 ? 'visible' : 'hidden',
                            transform: uiStep >= 3 ? 'translateY(0px) scale(1)' : 'translateY(16px) scale(0.985)',
                            filter: uiStep >= 3 ? 'blur(0px)' : 'blur(3px)',
                            transition: CARD_TRANSITION,
                            willChange: 'opacity, transform, filter',
                            pointerEvents: uiStep >= 3 ? 'auto' : 'none',
                        }}
                    >
                        <Paper
                            variant="outlined"
                            sx={{
                                p: 2.5,
                                background: "transparent",
                            }}
                        >
                            <Typography variant="subtitle1" sx={{ fontWeight: 900, mb: 1 }}>
                                Difference (A ∖ B): works, but the result can't be used again
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.8 }}>
                                It also uses the shared θ, and the result also has fewer than K values.
                            </Typography>
                        </Paper>
                    </Box>
                </Stack>
            </Container>

            <Fade in={!!currentNarration}>
                <Box
                    data-capture-hide
                    sx={{
                        position: 'fixed',
                        bottom: window.innerHeight / 20 + 130,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: 'min(900px, calc(100vw - 32px))',
                        zIndex: 10,
                        textAlign: 'center',
                        pointerEvents: 'none',
                    }}
                >
                    <Typography variant="body2" sx={{ color: 'text.primary', px: 3, py: 0 }}>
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
                            setCurrentNarration('');
                            timeline.pause();
                            stop();
                            navigate('/sketches/theta/kmv-set-operations/union');
                        }}
                        nextButtonTooltip="Go to KMV Union"
                        enableNextButton={true}
                        onStart={() => {
                            speechSynthesis.resume();
                            timeline.play();
                        }}
                        onPause={() => {
                            speechSynthesis.pause();
                            timeline.pause();
                        }}
                        onComplete={() => {
                            speechSynthesis.cancel();
                            timeline.pause();
                        }}
                        onRestart={() => {
                            speechSynthesis.cancel();
                            setCurrentNarration('');
                            timeline.restart();
                            speechSynthesis.resume();
                        }}
                    />
                )}
            </Container>
        </>
    );
}
