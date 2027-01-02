import { useEffect } from 'react';
import { Box, Container, Stack, Typography } from '@mui/material';
import { slideUp } from '@alchemist/shared';

import NarrationPlayer from '../../components/NarrationPlayer';
import StepProgressIndicator from '@alchemist/theta-sketch/components/StepProgressIndicator';
import { registerCapture } from '../../utils/capture';
import { calculateStepTimings } from '../../utils/narration';
import { KmvInfoCard } from '../kmv-set-operations/KmvSetOperationsSharedComponents';

const KMV_STEPS = [
    { title: 'Initialize', description: 'Maintain a container holding the K smallest hash values (initially empty).' },
    { title: 'Process', description: 'Hash each item to (0, 1). If it is smaller than the current K-th smallest, insert it and evict the largest.' },
    { title: 'Estimate', description: 'Let θ be the K-th smallest hash. Estimate N ≈ (K / θ) − 1.' },
];

const STEPS_NARRATION = `
Let's build a KMV sketch and see how it works.

The KMV algorithm has three steps: initialize, process, and estimate.

Initialize: start with an empty container that will hold the K smallest hash values.
Process: hash each item into a value between 0 and 1, and place it on the number line. If the new value is smaller than theta, add it to the sketch and remove the largest stored value. If it is larger than theta, ignore it.
Estimate: estimate N as K divided by theta, minus 1.
`;

export default function Steps({ onNext }: { onNext: () => void }) {
    // Video capture (apps/video): there is no GSAP timeline (only CSS animations, which seek pins), so register a
    // stand-in whose length is the spoken narration.
    useEffect(
        () =>
            registerCapture(
                { duration: () => calculateStepTimings({ 0: STEPS_NARRATION }, 1).totalDuration, pause: () => { }, time: () => { } },
                () => { },
                { narration: { 0: STEPS_NARRATION }, narrationStarts: { 0: 0 } },
            ),
        []
    );

    const goNext = () => {
        speechSynthesis.cancel();
        onNext();
    };

    return (
        <>
            <StepProgressIndicator
                currentStepId={3}
                onBeforeNavigate={() => {
                    speechSynthesis.cancel();
                }}
            />
            <Box
                data-capture-stage
                sx={{
                    width: '100vw',
                    height: '100vh',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    position: 'relative',
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <Container
                    maxWidth="md"
                    sx={{
                        animation: `${slideUp} 0.8s ease-out 0.1s both`,
                        mt: { xs: '-4vh', md: '-7vh' },
                    }}
                >
                    <Typography
                        variant="overline"
                        sx={{ color: 'text.secondary', letterSpacing: 1, display: 'block', fontWeight: 400, mb: 2.5 }}
                    >
                        KMV steps
                    </Typography>

                    <Stack spacing={2.5}>
                        {KMV_STEPS.map((step, index) => (
                            <KmvInfoCard key={step.title} visible title={`${index + 1}. ${step.title}`}>
                                {step.description}
                            </KmvInfoCard>
                        ))}
                    </Stack>
                </Container>
            </Box>

            {/* Narration (speaking + subtitles) */}
            <Box
                data-capture-hide
                sx={{
                    position: 'fixed',
                    bottom: window.innerHeight / 20,
                    left: 0,
                    right: 0,
                    zIndex: 10,
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    pointerEvents: 'none',
                    animation: `${slideUp} 1s ease-out 0.25s both`,
                }}
            >
                <Box sx={{ pointerEvents: 'auto' }}>
                    <NarrationPlayer
                        content={STEPS_NARRATION}
                        rate={1}
                        showSubtitles
                        onNext={goNext}
                        nextTooltip="Go to Config"
                    />
                </Box>
            </Box>
        </>
    );
}
