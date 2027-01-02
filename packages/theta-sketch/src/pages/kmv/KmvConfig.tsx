import React, { useEffect, useMemo, useState } from 'react';
import {
    Box,
    Button,
    Container,
    Stack,
    TextField,
    Typography,
    alpha,
    useTheme
} from '@mui/material';
import { slideUp } from '@alchemist/shared';

import * as RestartAlt from '@mui/icons-material/RestartAlt';

import NarrationPlayer from '../../components/NarrationPlayer';
import StepProgressIndicator from '@alchemist/theta-sketch/components/StepProgressIndicator';
import { registerCapture } from '../../utils/capture';
import { calculateStepTimings } from '../../utils/narration';

const RestartAltIcon = RestartAlt.default as unknown as React.ElementType;

export default function Config({
    k,
    streamSize,
    setK,
    setStreamSize,
    defaultK,
    defaultStreamSize,
    onStart,
}: {
    k: number;
    streamSize: number;
    setK: (k: number) => void;
    setStreamSize: (streamSize: number) => void;
    defaultK: number;
    defaultStreamSize: number;
    onStart?: () => void;
}) {
    const theme = useTheme();


    const [errors, setErrors] = useState<Record<string, string>>({});

    const validateConfig = (): boolean => {
        const newErrors: Record<string, string> = {};

        if (k < 1 || k > 50) {
            newErrors.k = 'K must be between 1 and 50';
        }

        if (streamSize < 10 || streamSize > 10000) {
            newErrors.streamSize = 'Stream size must be between 10 and 10,000';
        }

        if (k >= streamSize) {
            newErrors.k = 'K must be less than stream size';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const isConfigValidLive = useMemo(() => {
        if (k < 1 || k > 50) return false;
        if (streamSize < 10 || streamSize > 10000) return false;
        if (k >= streamSize) return false;
        return true;
    }, [k, streamSize]);

    const startDemo = () => {
        if (validateConfig()) {
            speechSynthesis.cancel();
            onStart?.();
        }
    };

    const handleReset = () => {
        setK(defaultK);
        setStreamSize(defaultStreamSize);
        setErrors({});
    };

    const accuracyPct = useMemo(() => {
        if (k <= 0 || streamSize <= 0 || k >= streamSize) return null;
        return Math.round((1 - Math.sqrt(1 / k - 1 / streamSize)) * 100);
    }, [k, streamSize]);

    const SETUP_NARRATION = useMemo(() => {
        const narration = `
Now let's try it. Pick K, the number of smallest hash values to keep, and the stream size, the number of items to process.

The expected accuracy below shows roughly how accurate the estimate will be. A bigger K gives a better estimate, but keeps more values in memory.

When you're ready, press Start demo.
`;
        return narration;
    }, []);

    // Video capture (apps/video): there is no GSAP timeline (only CSS animations, which seek pins), so register a
    // stand-in whose length is the spoken narration.
    useEffect(
        () =>
            registerCapture(
                { duration: () => calculateStepTimings({ 0: SETUP_NARRATION }, 1).totalDuration, pause: () => { }, time: () => { } },
                () => { },
                { narration: { 0: SETUP_NARRATION }, narrationStarts: { 0: 0 } },
            ),
        [SETUP_NARRATION]
    );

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
                    maxWidth="sm"
                    sx={{
                        animation: `${slideUp} 0.8s ease-out 0.1s both`,
                        mt: { xs: '-4vh', md: '-7vh' },
                    }}
                >
                    {/* Page header */}
                    <Box sx={{ textAlign: 'center', mb: 4, maxWidth: 400, mx: 'auto' }}>
                        <Typography
                            variant="h4"
                            sx={{
                                mt: 1,
                                fontWeight: 400,
                                letterSpacing: '-0.02em',
                                fontSize: { xs: '1.1rem', sm: '1.2rem' },
                            }}
                        >
                            Choose K and the stream size.
                        </Typography>
                    </Box>

                    {/* Config */}
                    <Stack spacing={2.5} sx={{ maxWidth: 400, mx: 'auto' }}>
                        <Stack spacing={3} alignItems="center">
                            <TextField
                                type="number"
                                label="K"
                                value={k}
                                onChange={(e) => setK(parseInt(e.target.value) || 0)}
                                error={!!errors.k}
                                helperText={errors.k || 'Number of smallest hash values to keep'}
                                size="small"
                                sx={{
                                    width: '100%',
                                    '& .MuiOutlinedInput-root': { borderRadius: 1.5 },
                                    '& .MuiInputLabel-root': { fontSize: '1.15rem' },
                                    '& .MuiFormHelperText-root': { fontSize: '0.85rem' },
                                }}
                            />

                            <TextField
                                type="number"
                                label="Stream size"
                                value={streamSize}
                                onChange={(e) => setStreamSize(parseInt(e.target.value) || 0)}
                                error={!!errors.streamSize}
                                helperText={errors.streamSize || 'Number of elements to process'}
                                size="small"
                                sx={{
                                    width: '100%',
                                    '& .MuiOutlinedInput-root': { borderRadius: 1.5 },
                                    '& .MuiInputLabel-root': { fontSize: '1.15rem' },
                                    '& .MuiFormHelperText-root': { fontSize: '0.85rem' },
                                }}
                            />

                            <Box sx={{ textAlign: 'center' }}>
                                <Typography variant="body2" color="text.secondary">
                                    Expected accuracy:{' '}
                                    <Box component="span" sx={{ color: 'primary.main', fontWeight: 600 }}>
                                        {accuracyPct === null ? '—' : `~${accuracyPct}%`}
                                    </Box>
                                </Typography>
                                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.85rem', opacity: 0.8 }}>
                                    {accuracyPct === null
                                        ? 'Choose valid values (K < stream size) to see an estimate.'
                                        : streamSize > k * 100
                                            ? `Converges to ~${Math.round((1 - 1 / Math.sqrt(k)) * 100)}% when N >> K`
                                            : 'Accuracy improves as K increases relative to N'}
                                </Typography>
                            </Box>

                            <Stack data-capture-hide direction="row" spacing={2} justifyContent="center" sx={{ pt: 0.5 }}>
                                <Button
                                    onClick={handleReset}
                                    variant="outlined"
                                    startIcon={<RestartAltIcon />}
                                    sx={{
                                        textTransform: 'none',
                                        color: 'text.secondary',
                                        '&:hover': { backgroundColor: alpha(theme.palette.divider, 0.1) },
                                    }}
                                >
                                    Reset
                                </Button>
                                <Button
                                    onClick={startDemo}
                                    variant="contained"
                                    disabled={!isConfigValidLive}
                                >
                                    Start demo
                                </Button>
                            </Stack>
                        </Stack>
                    </Stack>
                </Container>
            </Box>

            {/* Setup narration (speaking + subtitles) */}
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
                        content={SETUP_NARRATION}
                        rate={1}
                        showSubtitles
                        onNext={startDemo}
                        nextTooltip={isConfigValidLive ? 'Start demo' : 'Fix config to start demo'}
                        nextDisabled={!isConfigValidLive}
                    />
                </Box>
            </Box>
        </>
    );
}
