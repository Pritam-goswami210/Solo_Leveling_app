import React from 'react';

/**
 * The Sacred System sigil — the official app mark.
 * A gold diamond frame holding crossed daggers beneath a butterfly bearing
 * the all-seeing eye, ringed by elder runes. Rendered with currentColor so
 * callers control the tint (brand gold: #D4AF37).
 */
interface SystemSigilProps {
  className?: string;
}

const RUNE_PATHS: Record<string, string> = {
  F: 'M0,-10 V10 M0,-6 L8,-12 M0,0 L8,-6',
  R: 'M0,-10 V10 M0,-10 L8,-4 L0,2 M0,2 L8,10',
  K: 'M0,-10 V10 M0,-2 L9,-10',
  T: 'M0,-10 V10 M-6,-10 H6',
  X: 'M-6,-10 L6,10 M6,-10 L-6,10',
  M: 'M-8,-10 V10 M8,-10 V10 M-8,-10 L0,0 L8,-10',
  Z: 'M0,-10 V10 M-7,-6 L7,6 M7,-6 L-7,6',
};

const Rune: React.FC<{ id: string; transform: string; strokeWidth?: number }> = ({
  id,
  transform,
  strokeWidth,
}) => (
  <g transform={transform} strokeWidth={strokeWidth}>
    <path d={RUNE_PATHS[id]} />
  </g>
);

export const SystemSigil: React.FC<SystemSigilProps> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 512 512" fill="none" className={className} aria-hidden="true">
    <g stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      {/* Double diamond frame */}
      <path d="M256,48 L464,256 L256,464 L48,256 Z" strokeWidth="7" />
      <path d="M256,96 L416,256 L256,416 L96,256 Z" strokeWidth="3" />

      {/* Corner fans */}
      <g strokeWidth="1.7" opacity="0.85">
        <path d="M96,256 L60,244 M96,256 L48,256 M96,256 L60,268" />
        <path d="M416,256 L452,244 M416,256 L464,256 M416,256 L452,268" />
      </g>

      {/* Rune band connectors */}
      <g strokeWidth="1.6" opacity="0.8">
        <path d="M120,208 L88,176 M104,244 L76,228 M120,288 L104,312" />
        <path d="M392,208 L424,176 M408,244 L436,228 M392,288 L408,312" />
      </g>

      {/* Edge runes */}
      <Rune id="F" transform="translate(120,208)" />
      <Rune id="R" transform="translate(104,244)" />
      <Rune id="K" transform="translate(120,288)" />
      <Rune id="T" transform="translate(392,208)" />
      <Rune id="X" transform="translate(408,244)" />
      <Rune id="F" transform="translate(392,288)" />

      {/* Light rays above the butterfly */}
      <g strokeWidth="2">
        <path d="M256,136 V178 M234,148 L247,176 M278,148 L265,176 M218,164 L240,184 M294,164 L272,184" />
      </g>
      {/* Long rays toward upper outer corners */}
      <g strokeWidth="1.6" opacity="0.85">
        <path d="M243,193 L128,176 M269,193 L384,176" />
      </g>

      {/* Butterfly with all-seeing eye */}
      <path d="M250,206 C240,196 224,188 216,194 C210,199 216,208 228,211 C220,215 222,223 231,226 C239,229 248,222 251,214 Z" />
      <path d="M262,206 C272,196 288,188 296,194 C302,199 296,208 284,211 C292,215 290,223 281,226 C273,229 264,222 261,214 Z" />
      <path d="M254,206 Q248,196 242,191 M258,206 Q264,196 270,191" strokeWidth="2" />
      <ellipse cx="256" cy="216" rx="3.2" ry="9" fill="currentColor" stroke="none" />
      <path d="M243,201 Q256,190 269,201 Q256,212 243,201 Z" strokeWidth="2.2" />
      <circle cx="256" cy="201" r="3.2" fill="currentColor" stroke="none" />

      {/* Crossed daggers */}
      <g strokeWidth="2.5">
        {/* Dagger A: hilt upper-left, tip lower-right */}
        <circle cx="197" cy="172" r="5.5" />
        <path d="M220.8,211.5 L202.8,176.5 M215.2,214.5 L197.2,179.5" />
        <path
          d="M209.1,208.7 L219.7,203.3 M204.7,200.3 L215.3,194.9 M200.3,191.9 L210.9,186.5 M195.9,183.5 L206.5,178.1"
          strokeWidth="1.8"
        />
        <path d="M207,217 L228,207" strokeWidth="3.4" />
        <path d="M222.5,210.7 L213.5,215.3 L280,336 Z" fill="currentColor" fillOpacity="0.92" />
        <path d="M218,213 L270.7,317.6" strokeWidth="1.6" />
        {/* Dagger B: hilt upper-right, tip lower-left */}
        <circle cx="315" cy="172" r="5.5" />
        <path d="M291.2,211.5 L309.2,176.5 M296.8,214.5 L314.8,179.5" />
        <path
          d="M302.9,208.7 L292.3,203.3 M307.3,200.3 L296.7,194.9 M311.7,191.9 L301.1,186.5 M316.1,183.5 L305.5,178.1"
          strokeWidth="1.8"
        />
        <path d="M305,217 L284,207" strokeWidth="3.4" />
        <path d="M289.5,210.7 L298.5,215.3 L232,336 Z" fill="currentColor" fillOpacity="0.92" />
        <path d="M294,213 L241.3,317.6" strokeWidth="1.6" />
      </g>

      {/* Rune circles flanking the blades */}
      <circle cx="204" cy="314" r="12" strokeWidth="2.2" />
      <Rune id="R" transform="translate(204,314) scale(0.62)" />
      <circle cx="308" cy="314" r="12" strokeWidth="2.2" />
      <Rune id="Z" transform="translate(308,314) scale(0.62)" />

      {/* Inverted triangle sigil */}
      <path d="M240,348 L272,348 L256,378 Z" strokeWidth="3" />
      <Rune id="Z" transform="translate(256,398) scale(0.8)" />

      {/* Bottom arch with Mannaz rune */}
      <path d="M226,420 A30,30 0 0 1 286,420" strokeWidth="2.6" />
      <Rune id="M" transform="translate(256,440) scale(0.85)" />
    </g>
  </svg>
);

export default SystemSigil;
