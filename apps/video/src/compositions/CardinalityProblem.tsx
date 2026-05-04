import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

const TEAL = '#00d4ff';
const VIOLET = '#8b5cf6';
const CORAL = '#ff6b6b';

// Simulated stream of IDs (deterministic so re-renders are stable)
const STREAM = [
  'user_4821', 'user_0193', 'user_4821', 'user_7734',
  'user_0012', 'user_7734', 'user_5501', 'user_0193',
  'user_8820', 'user_4821', 'user_3317', 'user_5501',
];

const EXACT_COUNT = 7; // distinct values in STREAM

export const CardinalityProblem = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Section 1 (0-60f): problem statement
  const titleOpacity = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: 'clamp' });
  const titleY = spring({ fps, frame, config: { damping: 80, stiffness: 180, mass: 0.5 }, from: -60, to: 0 });

  // Section 2 (40-100f): stream items appear one by one
  const itemsVisible = Math.floor(interpolate(frame, [40, 100], [0, STREAM.length], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  }));

  // Section 3 (110-140f): result callout
  const resultOpacity = interpolate(frame, [110, 130], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
  const resultScale = spring({
    fps, frame: Math.max(0, frame - 110),
    config: { damping: 70, stiffness: 220, mass: 0.4 },
    from: 0.6, to: 1,
  });

  // Deduplicated set so far (for display)
  const seen = new Set(STREAM.slice(0, itemsVisible));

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
        position: 'absolute', width: 600, height: 600, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(255, 107, 107, 0.07) 0%, transparent 70%)',
        top: '40%', left: '20%', transform: 'translate(-50%, -50%)',
      }} />
      <div style={{
        position: 'absolute', width: 500, height: 500, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(0, 212, 255, 0.07) 0%, transparent 70%)',
        top: '60%', left: '80%', transform: 'translate(-50%, -50%)',
      }} />

      <div style={{
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        height: '100%', gap: 40,
      }}>
        {/* Title */}
        <div style={{ opacity: titleOpacity, transform: `translateY(${titleY}px)`, textAlign: 'center' }}>
          <p style={{ fontSize: 18, color: `rgba(255, 107, 107, 0.8)`, fontWeight: 600, margin: '0 0 10px', letterSpacing: 4, textTransform: 'uppercase' }}>
            The Problem
          </p>
          <h1 style={{
            fontSize: 68, fontWeight: 800, margin: 0,
            background: `linear-gradient(135deg, ${CORAL} 0%, ${VIOLET} 100%)`,
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>
            Cardinality Estimation
          </h1>
          <p style={{ fontSize: 22, color: 'rgba(255,255,255,0.45)', margin: '12px 0 0', fontWeight: 400 }}>
            How many <em>distinct</em> elements are in this stream?
          </p>
        </div>

        {/* Stream display */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center' }}>
          {/* Incoming stream tokens */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', maxWidth: 900 }}>
            {STREAM.slice(0, itemsVisible).map((id, i) => {
              const isDupe = STREAM.indexOf(id) !== i;
              return (
                <div key={`${id}-${i}`} style={{
                  padding: '7px 18px', borderRadius: 24,
                  border: `1px solid ${isDupe ? `${CORAL}44` : `${TEAL}55`}`,
                  background: isDupe ? `rgba(255,107,107,0.07)` : `rgba(0,212,255,0.07)`,
                  color: isDupe ? `rgba(255,107,107,0.75)` : `rgba(0,212,255,0.85)`,
                  fontSize: 14, fontWeight: 600,
                  fontFamily: '"JetBrains Mono", monospace',
                  textDecoration: isDupe ? 'line-through' : 'none',
                  opacity: isDupe ? 0.6 : 1,
                }}>
                  {id}
                </div>
              );
            })}
          </div>

          {/* Distinct count tracker */}
          {itemsVisible > 0 && (
            <div style={{
              padding: '10px 28px', borderRadius: 12,
              border: `1px solid rgba(139,92,246,0.3)`,
              background: 'rgba(139,92,246,0.07)',
              fontSize: 16, color: 'rgba(255,255,255,0.65)',
              fontFamily: '"JetBrains Mono", monospace',
            }}>
              distinct so far: <span style={{ color: VIOLET, fontWeight: 700 }}>{seen.size}</span>
            </div>
          )}
        </div>

        {/* Result callout */}
        <div style={{
          opacity: resultOpacity,
          transform: `scale(${resultScale})`,
          padding: '20px 56px',
          borderRadius: 16,
          border: `1px solid ${TEAL}55`,
          background: 'rgba(0,212,255,0.06)',
          textAlign: 'center',
        }}>
          <p style={{ margin: '0 0 6px', fontSize: 16, color: 'rgba(255,255,255,0.45)', letterSpacing: 1 }}>
            EXACT ANSWER
          </p>
          <p style={{ margin: 0, fontSize: 52, fontWeight: 800, color: TEAL }}>
            {EXACT_COUNT} <span style={{ fontSize: 22, color: 'rgba(255,255,255,0.4)', fontWeight: 400 }}>distinct</span>
          </p>
          <p style={{ margin: '10px 0 0', fontSize: 15, color: 'rgba(255,255,255,0.35)' }}>
            But exact counting costs O(n) memory — impossible at scale
          </p>
        </div>
      </div>
    </AbsoluteFill>
  );
};
