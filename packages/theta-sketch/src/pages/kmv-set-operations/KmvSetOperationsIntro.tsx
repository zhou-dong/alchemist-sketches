import React from 'react';
import { flushSync } from 'react-dom';
import gsap from 'gsap';
import { useNavigate } from 'react-router-dom';
import { Box, Container, Fade, Stack, Typography, alpha, useTheme } from '@mui/material';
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
const CARD_TRANSITION = isCaptureMode() ? 'none' : 'opacity 450ms ease, transform 450ms ease';

interface InfoCardProps {
    title: string;
    body: string;
    visible: boolean;
}

// Bordered card with a left accent; fades in and slides up when it becomes visible.
const InfoCard = ({ title, body, visible }: InfoCardProps) => {
    const theme = useTheme();
    return (
        <Box
            sx={{
                width: '100%',
                px: 2,
                py: 1.25,
                borderRadius: 2,
                border: `1px solid lightgray`,
                borderLeft: `4px solid ${alpha(theme.palette.primary.main, 0.8)}`,
                background: 'transparent',
                opacity: visible ? 1 : 0,
                transform: visible ? 'translateY(0px)' : 'translateY(10px)',
                transition: CARD_TRANSITION,
            }}
        >
            <Typography variant="h6" sx={{ fontWeight: 700, letterSpacing: 0.3 }}>
                {title}
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.8 }}>
                {body}
            </Typography>
        </Box>
    );
};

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
                    <InfoCard
                        visible={uiStep >= 1}
                        title="Union (A ∪ B): works, and the result can be used again"
                        body="The result has exactly K values, so θ can be inferred as max(values)."
                    />
                    <InfoCard
                        visible={uiStep >= 2}
                        title="Intersection (A ∩ B): works, but the result can't be used again"
                        body="It uses a shared θ = min(θ_A, θ_B), but the result has fewer than K values, so the θ inferred from it is wrong."
                    />
                    <InfoCard
                        visible={uiStep >= 3}
                        title="Difference (A ∖ B): works, but the result can't be used again"
                        body="It also uses the shared θ, and the result also has fewer than K values."
                    />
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
