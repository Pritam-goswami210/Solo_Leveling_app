import React, { useEffect, useState } from 'react';

interface JarvisArcReactorProps {
  state: 'idle' | 'listening' | 'speaking' | 'processing' | 'shutting_down';
  audioLevel?: number; // 0 to 100
}

export const JarvisArcReactor: React.FC<JarvisArcReactorProps> = ({ state, audioLevel = 40 }) => {
  const [rotation, setRotation] = useState(0);
  const [pulse, setPulse] = useState(1);

  // Dynamic animation frame effect
  useEffect(() => {
    let animId: number;
    let start = performance.now();

    const animate = (time: number) => {
      const elapsed = time - start;
      const speed = state === 'speaking' ? 0.08 : state === 'listening' ? 0.05 : state === 'processing' ? 0.12 : 0.02;
      setRotation(prev => (prev + speed * 15) % 360);
      
      const pulseSpeed = state === 'speaking' || state === 'listening' ? 0.006 : 0.002;
      setPulse(1 + Math.sin(elapsed * pulseSpeed) * (state === 'speaking' ? 0.15 : 0.06));

      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [state]);

  const isListening = state === 'listening';
  const isSpeaking = state === 'speaking';
  const isProcessing = state === 'processing';

  const glowColor = isProcessing
    ? 'rgba(168, 85, 247, 0.6)'
    : isSpeaking
    ? 'rgba(6, 182, 212, 0.85)'
    : isListening
    ? 'rgba(34, 211, 238, 0.95)'
    : 'rgba(6, 182, 212, 0.45)';

  const coreStroke = isProcessing ? '#c084fc' : isSpeaking ? '#38bdf8' : isListening ? '#22d3ee' : '#06b6d4';

  return (
    <div className="relative w-64 h-64 sm:w-72 sm:h-72 mx-auto flex items-center justify-center select-none my-2">
      {/* Outer ambient holographic glow */}
      <div
        className="absolute inset-0 rounded-full transition-all duration-500 blur-2xl"
        style={{
          background: `radial-gradient(circle, ${glowColor} 0%, rgba(3, 6, 17, 0) 70%)`,
          transform: `scale(${pulse * 1.1})`,
        }}
      />

      {/* SVG Multi-Layer Arc Reactor */}
      <svg
        viewBox="0 0 400 400"
        className="w-full h-full relative z-10 filter drop-shadow-[0_0_16px_rgba(6,182,212,0.6)]"
      >
        {/* Layer 0: Outermost Telemetry Scale (360 Degree Ticks) */}
        <g transform="translate(200, 200)">
          {Array.from({ length: 36 }).map((_, i) => {
            const angle = (i * 10 * Math.PI) / 180;
            const r1 = 186;
            const r2 = i % 3 === 0 ? 176 : 181;
            const x1 = Math.cos(angle) * r1;
            const y1 = Math.sin(angle) * r1;
            const x2 = Math.cos(angle) * r2;
            const y2 = Math.sin(angle) * r2;
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={coreStroke}
                strokeWidth={i % 3 === 0 ? '2' : '1'}
                opacity={i % 3 === 0 ? '0.7' : '0.35'}
              />
            );
          })}
        </g>

        {/* Layer 1: Outer Segmented Arc Ring (Counter-Clockwise Rotation) */}
        <g
          transform={`translate(200, 200) rotate(${-rotation * 0.7})`}
          className="transition-transform duration-75"
        >
          <circle
            r="165"
            fill="none"
            stroke={coreStroke}
            strokeWidth="2"
            strokeDasharray="40 18 12 18 60 25"
            opacity="0.65"
          />
          <circle
            r="155"
            fill="none"
            stroke={coreStroke}
            strokeWidth="1"
            strokeDasharray="8 6"
            opacity="0.4"
          />
        </g>

        {/* Layer 2: Middle Heavy Armor Ring with 10 Trapezoid Reactor Cores */}
        <g
          transform={`translate(200, 200) rotate(${rotation})`}
          className="transition-transform duration-75"
        >
          {Array.from({ length: 10 }).map((_, i) => {
            const angle = (i * 36 * Math.PI) / 180;
            const x = Math.cos(angle) * 135;
            const y = Math.sin(angle) * 135;
            const rotDeg = i * 36;
            return (
              <g key={i} transform={`translate(${x}, ${y}) rotate(${rotDeg + 90})`}>
                <rect
                  x="-10"
                  y="-7"
                  width="20"
                  height="14"
                  rx="3"
                  fill="#0D0E13"
                  stroke={coreStroke}
                  strokeWidth="2"
                />
                <rect
                  x="-6"
                  y="-4"
                  width="12"
                  height="8"
                  rx="2"
                  fill={isSpeaking || isListening ? coreStroke : '#082f49'}
                  opacity={isSpeaking ? (i % 2 === 0 ? '1' : '0.6') : '0.8'}
                />
              </g>
            );
          })}
          {/* Inner Connector Rings */}
          <circle
            r="120"
            fill="none"
            stroke={coreStroke}
            strokeWidth="2.5"
            opacity="0.8"
          />
          <circle
            r="148"
            fill="none"
            stroke={coreStroke}
            strokeWidth="1.5"
            strokeDasharray="20 10"
            opacity="0.5"
          />
        </g>

        {/* Layer 3: High-Frequency Triangular Gyroscope (Opposite Spin) */}
        <g
          transform={`translate(200, 200) rotate(${-rotation * 1.6}) scale(${pulse})`}
          className="transition-transform duration-75"
        >
          <polygon
            points="0,-85 73.6,42.5 -73.6,42.5"
            fill="none"
            stroke={coreStroke}
            strokeWidth="2"
            opacity="0.85"
          />
          <polygon
            points="0,85 -73.6,-42.5 73.6,-42.5"
            fill="none"
            stroke={coreStroke}
            strokeWidth="1.5"
            strokeDasharray="6 4"
            opacity="0.5"
          />
          <circle
            r="85"
            fill="none"
            stroke={coreStroke}
            strokeWidth="1.5"
            strokeDasharray="15 15"
            opacity="0.7"
          />
        </g>

        {/* Layer 4: Central Arc Core Pulse Orb with Audio Waves */}
        <g transform="translate(200, 200)">
          {/* Pulsating background ring */}
          <circle
            r={48 * pulse}
            fill="url(#coreGradient)"
            opacity={isSpeaking ? '0.95' : isListening ? '0.85' : '0.6'}
          />
          <circle
            r="46"
            fill="#0D0E13"
            stroke={coreStroke}
            strokeWidth="3"
          />
          
          {/* Core Central Lens */}
          <circle
            r="32"
            fill="none"
            stroke={coreStroke}
            strokeWidth="2"
            strokeDasharray={isListening ? "8 4" : "100"}
          />
          <circle
            r="20"
            fill={coreStroke}
            opacity={isSpeaking ? '0.9' : isListening ? '0.7' : '0.4'}
            className="animate-pulse"
          />
          <circle
            r="10"
            fill="#ffffff"
            opacity={isSpeaking || isListening ? '1' : '0.8'}
          />

          {/* Dynamic Audio Equalizer Ring in core when speaking / listening */}
          {(isSpeaking || isListening) && (
            <g>
              {Array.from({ length: 16 }).map((_, i) => {
                const angle = (i * 22.5 * Math.PI) / 180;
                const h = 8 + (Math.sin(rotation + i) + 1) * 8;
                const x1 = Math.cos(angle) * 52;
                const y1 = Math.sin(angle) * 52;
                const x2 = Math.cos(angle) * (52 + h);
                const y2 = Math.sin(angle) * (52 + h);
                return (
                  <line
                    key={i}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={coreStroke}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    opacity="0.9"
                  />
                );
              })}
            </g>
          )}
        </g>

        {/* Gradient Definitions */}
        <defs>
          <radialGradient id="coreGradient" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
            <stop offset="40%" stopColor="#22d3ee" stopOpacity="0.6" />
            <stop offset="80%" stopColor="#0891b2" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#0D0E13" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>

      {/* Real-time Technical HUD Overlay */}
      <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 text-center pointer-events-none whitespace-nowrap">
        <div className="flex items-center justify-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
          <span className="text-[10px] font-technical font-black tracking-widest text-cyan-300 uppercase">
            {state === 'listening'
              ? 'AUDIO CAPTURE ACTIVE'
              : state === 'speaking'
              ? 'ORACLE SYNTHESIS'
              : state === 'processing'
              ? 'QUANTUM TELEMETRY'
              : 'SYSTEM CORE ONLINE'}
          </span>
        </div>
      </div>
    </div>
  );
};
