import React from 'react';

/**
 * Layer 0 (Void Ground): stationary radial light cones of dim gold anchored
 * beneath major action nodes, plus a hairline scanline film.
 */
export const AmbientBackground: React.FC = () => {
  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#121318]">
      {/* Radial blooms bleeding from top center and bottom left */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(30,23,6,0.9),transparent_70%),radial-gradient(ellipse_60%_50%_at_10%_100%,rgba(30,23,6,0.55),transparent_70%)]" />

      {/* Rune lattice: barely-there geometric grid */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(227,225,233,0.012)_1px,transparent_1px),linear-gradient(to_bottom,rgba(227,225,233,0.012)_1px,transparent_1px)] bg-[size:32px_32px]" />

      {/* Scanline film */}
      <div className="absolute inset-0 scanlines opacity-60" />
    </div>
  );
};