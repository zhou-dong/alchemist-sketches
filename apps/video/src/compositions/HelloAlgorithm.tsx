import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

const TEAL = '#00d4ff';
const VIOLET = '#8b5cf6';

export const HelloAlgorithm = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleOpacity = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: 'clamp' });
  const titleY = spring({
    fps,
    frame,
    config: { damping: 80, stiffness: 200, mass: 0.5 },
    from: -80,
    to: 0,
  });

  const subtitleOpacity = interpolate(frame, [30, 50], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const subtitleY = spring({
    fps,
    frame: Math.max(0, frame - 30),
    config: { damping: 80, stiffness: 200, mass: 0.5 },
    from: 40,
    to: 0,
  });

  const tags = ['Theta-Sketch', 'HyperLogLog', 'Count-Min Sketch', 'Bloom Filter'];

  const lineWidth = interpolate(frame, [80, 120], [0, 640], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const lineOpacity = interpolate(frame, [80, 100], [0, 1], {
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
      {/* Background glow orbs */}
      <div
        style={{
          position: 'absolute',
          width: 800,
          height: 800,
          borderRadius: '50%',
          background: `radial-gradient(circle, rgba(0, 212, 255, 0.10) 0%, transparent 70%)`,
          top: '50%',
          left: '35%',
          transform: 'translate(-50%, -50%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 640,
          height: 640,
          borderRadius: '50%',
          background: `radial-gradient(circle, rgba(139, 92, 246, 0.08) 0%, transparent 70%)`,
          top: '30%',
          left: '70%',
          transform: 'translate(-50%, -50%)',
        }}
      />

      {/* Main content */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          gap: 28,
        }}
      >
        {/* Title */}
        <div style={{ opacity: titleOpacity, transform: `translateY(${titleY}px)` }}>
          <h1
            style={{
              fontSize: 88,
              fontWeight: 800,
              background: `linear-gradient(135deg, ${TEAL} 0%, ${VIOLET} 100%)`,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              margin: 0,
              letterSpacing: '-2px',
              textAlign: 'center',
              lineHeight: 1.1,
            }}
          >
            Alchemist Sketches
          </h1>
        </div>

        {/* Subtitle */}
        <div style={{ opacity: subtitleOpacity, transform: `translateY(${subtitleY}px)` }}>
          <p
            style={{
              fontSize: 30,
              color: 'rgba(255, 255, 255, 0.55)',
              fontWeight: 400,
              margin: 0,
              textAlign: 'center',
              letterSpacing: 0.5,
            }}
          >
            Animating Big Data Algorithms
          </p>
        </div>

        {/* Algorithm tags */}
        <div style={{ display: 'flex', gap: 16, marginTop: 12 }}>
          {tags.map((tag, i) => {
            const tagOpacity = interpolate(
              frame,
              [65 + i * 12, 85 + i * 12],
              [0, 1],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
            );
            const tagY = spring({
              fps,
              frame: Math.max(0, frame - (65 + i * 12)),
              config: { damping: 80, stiffness: 300, mass: 0.3 },
              from: 24,
              to: 0,
            });
            return (
              <div
                key={tag}
                style={{
                  opacity: tagOpacity,
                  transform: `translateY(${tagY}px)`,
                  padding: '10px 24px',
                  borderRadius: 32,
                  border: `1px solid rgba(0, 212, 255, 0.30)`,
                  background: 'rgba(0, 212, 255, 0.07)',
                  color: `rgba(0, 212, 255, 0.90)`,
                  fontSize: 15,
                  fontWeight: 600,
                  letterSpacing: 0.5,
                }}
              >
                {tag}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom accent line */}
      <div
        style={{
          position: 'absolute',
          bottom: 80,
          left: '50%',
          transform: 'translateX(-50%)',
          width: lineWidth,
          height: 2,
          background: `linear-gradient(90deg, transparent, ${TEAL}, ${VIOLET}, transparent)`,
          opacity: lineOpacity,
        }}
      />
    </AbsoluteFill>
  );
};
