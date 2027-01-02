import { Box, Typography, Button } from '@mui/material';
import { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { slideUp } from '@alchemist/shared';
import EastIcon from '@mui/icons-material/East';
import NarrationPlayer from '../components/NarrationPlayer';
import StepProgressIndicator from '../components/StepProgressIndicator';
import { useThetaSketchProgress } from '../contexts/ThetaSketchProgressContext';
import { registerCapture } from '../utils/capture';
import { calculateStepTimings } from '../utils/narration';

// Narration content
const NARRATION_CONTENT = `
Welcome to the math behind Theta Sketch. We'll start with a simple statistical idea, and build up to a sketch that can do set operations.

We'll go step by step: order statistics, k-th smallest estimation, the KMV algorithm, and KMV set operations, where we'll see its limit.

Then we'll fix that limit with Theta Sketch, which stores theta explicitly.

Don't be intimidated by the math, the ideas are surprisingly straightforward, requiring only elementary math knowledge.

When you're ready, click Begin to start the journey.
`.trim();

// Video capture (apps/video): the whole page is one narration step, so the video is as long as the speech.
const { totalDuration: NARRATION_DURATION } = calculateStepTimings({ 0: NARRATION_CONTENT }, 1);

export const ThetaSketchWelcome = () => {
    const navigate = useNavigate();
    const { completeStep } = useThetaSketchProgress();

    // There is no GSAP timeline here (only CSS animations, which seek pins), so register a stand-in for its length.
    useEffect(
        () =>
            registerCapture(
                { duration: () => NARRATION_DURATION, pause: () => { }, time: () => { } },
                () => { },
                { narration: { 0: NARRATION_CONTENT }, narrationStarts: { 0: 0 } },
            ),
        []
    );

    const handleDiveIn = useCallback(
        () => {
            speechSynthesis.cancel();
            completeStep(0);
            navigate('/sketches/theta/order-statistics');
        },
        [completeStep, navigate]
    );

    return (
        <Box
            sx={{
                width: '100vw',
                height: '100vh',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                position: 'relative',
            }}
        >
            <StepProgressIndicator currentStepId={0} />

            {/* Main Content - Slightly above center for better visual balance */}
            <Box
                data-capture-stage
                sx={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    px: 4,
                    pb: 25, // Push content upward
                    position: 'relative',
                    zIndex: 10,
                }}
            >
                {/* Title with Theta Icon */}
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 2,
                        mb: 2,
                        animation: `${slideUp} 1s ease-out 0.3s both`,
                    }}
                >
                    {/* Theta Icon */}
                    <Box
                        sx={{
                            width: 48,
                            height: 48,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: '50%',
                            bgcolor: 'primary.main',
                            boxShadow: (theme) => `0 4px 20px ${theme.palette.primary.main}40`,
                        }}
                    >
                        <Typography
                            component="span"
                            sx={{
                                fontSize: '1.8rem',
                                fontStyle: 'italic',
                                fontWeight: 400,
                                color: 'primary.contrastText',
                            }}
                        >
                            θ
                        </Typography>
                    </Box>
                    <Typography
                        variant="h2"
                        sx={{
                            fontSize: { xs: '2rem', md: '2.8rem' },
                            fontWeight: 700,
                            textTransform: 'uppercase',
                        }}
                    >
                        Theta Sketch
                    </Typography>
                </Box>

                {/* Subtitle */}
                <Typography
                    variant="h6"
                    color="text.secondary"
                    sx={{
                        fontWeight: 400,
                        textAlign: 'center',
                        lineHeight: 1.8,
                        mb: 10,
                        animation: `${slideUp} 1s ease-out 0.5s both`,
                    }}
                >
                    A journey from Order Statistics, K-th Smallest Estimation, and KMV, then on to Theta Sketch.
                </Typography>

                <Box
                    data-capture-hide
                    sx={{
                        animation: `${slideUp} 1s ease-out 0.7s both`
                    }}
                >
                    <Button
                        variant="contained"
                        size="large"
                        onClick={handleDiveIn}
                        endIcon={<EastIcon />}
                    >
                        Begin
                    </Button>
                </Box>
            </Box>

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
                    animation: `${slideUp} 1s ease-out 1s both`,
                }}>
                <NarrationPlayer
                    content={NARRATION_CONTENT}
                    rate={1}
                    showSubtitles
                />
            </Box>
        </Box>
    );
};

export default ThetaSketchWelcome;
