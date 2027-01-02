import type { ReactNode } from "react";
import { Box, Typography, alpha, useTheme } from "@mui/material";
import { isCaptureMode } from "../../utils/capture";

export function KmvSetOperationHeader({ title, description }: { title: string, description: string }) {
    return (
        <Box
            data-capture-stage
            sx={{
                position: 'fixed',
                top: window.innerHeight / 20,
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 10,
                width: { xs: '92%', md: 920 },
                pointerEvents: 'none',
            }}
        >
            <Typography
                variant="h4"
                sx={{
                    textAlign: 'center',
                    fontWeight: 800,
                    letterSpacing: -0.5,
                    mb: 1,
                }}
            >
                {title}
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ textAlign: 'center' }}>
                {description}
            </Typography>
        </Box>
    );
}

// Card transitions are real-time; in capture mode they must be instant so a frame never catches one mid-way.
const CARD_TRANSITION = isCaptureMode() ? 'none' : 'opacity 450ms ease, transform 450ms ease';

// Bordered card with a left accent; fades in and slides up when it becomes visible.
export function KmvInfoCard({ title, children, visible }: { title: string, children: ReactNode, visible: boolean }) {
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
                {children}
            </Typography>
        </Box>
    );
}
