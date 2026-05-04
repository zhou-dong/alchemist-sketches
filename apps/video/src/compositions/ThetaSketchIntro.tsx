import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

const TEAL = '#00d4ff';
const VIOLET = '#8b5cf6';
const CORAL = '#ff6b6b';

const steps = [
  { label: 'Ingest stream', icon: '⟶', color: TEAL },
  { label: 'Hash elements', icon: '#', color: VIOLET },
  { label: 'Keep K-minimum', icon: '↓', color: CORAL },
  { label: 'Estimate |U|', icon: '≈', color: TEAL },
];

export const ThetaSketchIntro = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleOpacity = interpolate(frame, [0, 25], [0, 1], { extrapolateRight: 'clamp' });
  const titleY = spring({
    fps,
    frame,
    config: { damping: 80, stiffness: 180, mass: 0.5 },
    from: -60,
    to: 0,
  });

  const formulaOpacity = interpolate(frame, [35, 55], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(135deg, #0a0a0f 0%, #0d1117 50%, #0a0f1a 100%)',
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Glow orbs */}
      <div style={{
        position: 'absolute', width: 700, height: 700, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(139, 92, 246, 0.12) 0%, transparent 70%)',
        top: '60%', left: '25%', transform: 'translate(-50%, -50%)',
      }} />
      <div style={{
        position: 'absolute', width: 500, height: 500, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(0, 212, 255, 0.08) 0%, transparent 70%)',
        top: '30%', left: '75%', transform: 'translate(-50%, -50%)',
      }} />

      <div style={{
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        height: '100%', gap: 48,
      }}>
        {/* Title */}
        <div style={{ opacity: titleOpacity, transform: `translateY(${titleY}px)`, textAlign: 'center' }}>
          <p style={{ fontSize: 20, color: `rgba(0, 212, 255, 0.7)`, fontWeight: 600, margin: '0 0 12px', letterSpacing: 4, textTransform: 'uppercase' }}>
            Algorithm
          </p>
          <h1 style={{
            fontSize: 80, fontWeight: 800, margin: 0, letterSpacing: '-1px',
            background: `linear-gradient(135deg, ${VIOLET} 0%, ${TEAL} 100%)`,
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>
            Theta Sketch
          </h1>
        </div>

        {/* Pipeline steps */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
          {steps.map((step, i) => {
            const stepOpacity = interpolate(
              frame, [40 + i * 18, 58 + i * 18], [0, 1],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
            );
            const stepY = spring({
              fps, frame: Math.max(0, frame - (40 + i * 18)),
              config: { damping: 80, stiffness: 260, mass: 0.4 },
              from: 32, to: 0,
            });
            const connectorOpacity = interpolate(
              frame, [55 + i * 18, 70 + i * 18], [0, 1],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
            );

            return (
              <div key={step.label} style={{ display: 'flex', alignItems: 'center' }}>
                {/* Step card */}
                <div style={{
                  opacity: stepOpacity, transform: `translateY(${stepY}px)`,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
                  padding: '28px 32px',
                  background: 'rgba(255,255,255,0.03)',
                  border: `1px solid ${step.color}44`,
                  borderRadius: 16,
                  width: 180,
                }}>
                  <span style={{ fontSize: 36, color: step.color }}>{step.icon}</span>
                  <span style={{ fontSize: 15, fontWeight: 600, color: 'rgba(255,255,255,0.75)', textAlign: 'center' }}>
                    {step.label}
                  </span>
                </div>

                {/* Connector arrow */}
                {i < steps.length - 1 && (
                  <div style={{
                    opacity: connectorOpacity,
                    width: 48, height: 2,
                    background: `linear-gradient(90deg, ${step.color}88, ${steps[i + 1].color}88)`,
                    position: 'relative',
                  }}>
                    <div style={{
                      position: 'absolute', right: -6, top: '50%', transform: 'translateY(-50%)',
                      width: 0, height: 0,
                      borderLeft: `8px solid ${steps[i + 1].color}88`,
                      borderTop: '5px solid transparent',
                      borderBottom: '5px solid transparent',
                    }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Formula */}
        <div style={{ opacity: formulaOpacity, textAlign: 'center' }}>
          <div style={{
            padding: '16px 40px',
            background: 'rgba(139, 92, 246, 0.08)',
            border: '1px solid rgba(139, 92, 246, 0.25)',
            borderRadius: 12,
            fontSize: 26,
            color: 'rgba(255, 255, 255, 0.80)',
            letterSpacing: 1,
            fontFamily: '"JetBrains Mono", monospace',
          }}>
            |U| ≈ (k − 1) / θ
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
