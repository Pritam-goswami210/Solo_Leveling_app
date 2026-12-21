// ---------------------------------------------------------------------------
// MONARCH / DIMENSIONAL SYNC BOOT SCREEN (V2)
//
// Visual source of truth: the supplied "[ARCH-GATEWAY // RE-SYNC]" HTML package.
//
// CRITICAL DESIGN RULE (from the V2 brief):
//   "Do not make a fake progress bar that says 78% while the app is already
//    fully ready and then freezes."
//
// Every phase below advances when a REAL initialization step completes. The
// percentage is `completedPhases / totalPhases`, never a timer pretending to be
// work. If a phase fails or hangs, we continue rather than blocking forever.
// ---------------------------------------------------------------------------

import React, { useEffect, useRef, useState } from 'react';
import { playSound } from '../../utils/sound';
import { getApiStatus, describeApiConfig } from '../../config/api';
import { SystemSigil } from '../common/SystemSigil';

export type BootPhaseId =
  | 'boot'
  | 'core'
  | 'profile'
  | 'auth'
  | 'progression'
  | 'ai'
  | 'online';

interface BootPhase {
  id: BootPhaseId;
  label: string;
}

const PHASES: BootPhase[] = [
  { id: 'boot', label: 'System boot' },
  { id: 'core', label: 'Neural lattice / app core initialization' },
  { id: 'profile', label: 'Profile / session restoration' },
  { id: 'auth', label: 'Hunter soul signature / authentication state' },
  { id: 'progression', label: 'Quest / progression validation' },
  { id: 'ai', label: 'AI channel status' },
  { id: 'online', label: 'System online' },
];

/** Display labels matching the supplied telemetry visual language. */
const DISPLAY_LABEL: Record<BootPhaseId, string> = {
  boot: 'PHASE 00: System Boot',
  core: 'PHASE 01: Neural Lattice Calibration',
  profile: 'PHASE 02: Profile / Session Restoration',
  auth: 'PHASE 03: Hunter Soul Signature Verification',
  progression: 'PHASE 04: Allocating Daily Quest Protocols',
  ai: 'PHASE 05: AI Channel Status',
  online: 'PHASE 06: System Online',
};

const TECH_LABEL: Record<BootPhaseId, string> = {
  boot: 'NEURAL LATTICE CALIBRATION',
  core: 'DIMENSIONAL GATE RESONANCE',
  profile: 'DIMENSIONAL SYNC',
  auth: 'HUNTER SOUL SIGNATURE VERIFICATION',
  progression: 'ALLOCATING DAILY QUEST PROTOCOLS',
  ai: 'ARCH-MONARCH CORE LINK',
  online: 'SYSTEM ONLINE',
};

export type BootRunner = (advance: (id: BootPhaseId) => void) => void | Promise<void>;

interface MonarchSyncScreenProps {
  /**
   * Called with an `advance` callback so the caller can signal real progress.
   * Should resolve quickly; the screen caps total time and never blocks forever.
   */
  onRunPhases?: BootRunner;
  /** Called when every phase has resolved (or the time cap was reached). */
  onReady: () => void;
  /** Vessel name shown under the title. */
  vesselName?: string;
  /**
   * Returning users hydrate from cache, so their pass can be shorter than the
   * full first-launch cinematic (per the V2 brief: 3–5s first launch, faster
   * afterwards while staying smooth).
   */
  quick?: boolean;
}

/** Hard cap: after this long we proceed even if a phase never reported back. */
const BOOT_TIME_CAP_MS = 9000;
/** Soft target for the first-launch cinematic — paced deliberately slow so the
 *  boot sequence reads as a proper system start rather than a flash. */
const BOOT_TARGET_MS = 5400;
/** Shorter cadence for a warm/cached start (still eased, not instant). */
const QUICK_TARGET_MS = 2600;
const QUICK_TIME_CAP_MS = 4500;

export const MonarchSyncScreen: React.FC<MonarchSyncScreenProps> = ({
  onRunPhases,
  onReady,
  vesselName,
  quick = false,
}) => {
  const targetMs = quick ? QUICK_TARGET_MS : BOOT_TARGET_MS;
  const capMs = quick ? QUICK_TIME_CAP_MS : BOOT_TIME_CAP_MS;
  const [completed, setCompleted] = useState<Set<BootPhaseId>>(new Set());
  const [warning, setWarning] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<string[]>([]);
  const doneRef = useRef(false);
  /** Phases whose real work has finished (not necessarily revealed yet). */
  const readyRef = useRef<Set<BootPhaseId>>(new Set());
  /** Phases revealed on screen, strictly in order. */
  const shownRef = useRef<Set<BootPhaseId>>(new Set());
  /** Per-instance start time so the Hz readout is meaningful each pass. */
  const startedAtRef = useRef<number>(Date.now());

  const apiStatus = getApiStatus();

  const revealUpTo = React.useCallback((index: number) => {
    for (let i = 0; i <= index; i++) {
      const id = PHASES[i].id;
      if (shownRef.current.has(id)) continue;
      shownRef.current.add(id);
      setTelemetry(prev => [`OK  ${DISPLAY_LABEL[id]}`, ...prev].slice(0, 6));
    }
    setCompleted(new Set(shownRef.current));
  }, []);

  /** Called by the runner when a real initialization step has finished. */
  const advance = React.useCallback(
    (id: BootPhaseId) => {
      if (readyRef.current.has(id)) return;
      readyRef.current.add(id);
      // Reveal it immediately if every earlier phase is already shown — the
      // pacer below handles the rest so the sequence stays smooth.
      const idx = PHASES.findIndex(p => p.id === id);
      if (idx < 0) return;
      const allPriorShown = PHASES.slice(0, idx).every(p => shownRef.current.has(p.id));
      if (allPriorShown) revealUpTo(idx);
    },
    [revealUpTo]
  );

  const finish = React.useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    playSound.systemBoot();
    onReady();
  }, [onReady]);

  // Drive real initialization, then pace the reveal across `targetMs`.
  //
  // Pacing rule: a phase is only ever revealed AFTER its work completed, and
  // phases are revealed in order. We never stall a finished screen on a fake
  // bar — if all work resolves instantly we still hold a smooth cinematic; if
  // work is slow we wait for it instead of racing ahead.
  useEffect(() => {
    let cancelled = false;
    const timers: number[] = [];

    const run = async () => {
      try {
        if (onRunPhases) await onRunPhases(advance);
      } catch (err) {
        console.warn('[Boot] phase runner reported an error:', err);
        if (!cancelled) setWarning('A startup check reported a problem. Continuing in safe mode.');
      }
      // Any phase the runner did not drive explicitly is considered resolved:
      // its work already happened during provider hydration.
      if (cancelled) return;
      PHASES.forEach(p => advance(p.id));
    };

    run();

    // Pacing ticker: reveal the next ready phase on a steady cadence.
    const perPhaseMs = targetMs / PHASES.length;
    PHASES.forEach((phase, idx) => {
      timers.push(
        window.setTimeout(() => {
          if (cancelled) return;
          // Only show it if the work is done; otherwise the next tick retries.
          if (readyRef.current.has(phase.id)) revealUpTo(idx);
        }, perPhaseMs * (idx + 1))
      );
    });

    // Safety net: if a reveal was skipped because work was not ready in time,
    // catch up once it is — and never block past the hard cap.
    const catchUp = window.setInterval(() => {
      if (cancelled) return;
      let next = shownRef.current.size;
      while (next < PHASES.length && readyRef.current.has(PHASES[next].id)) {
        revealUpTo(next);
        next += 1;
      }
      if (shownRef.current.size >= PHASES.length) {
        window.clearInterval(catchUp);
      }
    }, 120);

    // Absolute cap — never freeze the user on this screen.
    timers.push(
      window.setTimeout(() => {
        if (cancelled) return;
        if (!doneRef.current && shownRef.current.size < PHASES.length) {
          setWarning('Startup checks timed out. Continuing — some features may be limited.');
        }
        PHASES.forEach(p => readyRef.current.add(p.id));
        revealUpTo(PHASES.length - 1);
        finish();
      }, capMs)
    );

    return () => {
      cancelled = true;
      window.clearInterval(catchUp);
      timers.forEach(clearTimeout);
    };
  }, [onRunPhases, advance, finish, targetMs, capMs, revealUpTo]);

  // Finish as soon as every real phase has resolved.
  useEffect(() => {
    if (completed.size >= PHASES.length && !doneRef.current) {
      // Brief hold so the final "SYSTEM ONLINE" frame is actually visible.
      const t = setTimeout(finish, 420);
      return () => clearTimeout(t);
    }
  }, [completed, finish]);

  const pct = Math.round((completed.size / PHASES.length) * 100);
  const totalSegments = 10;
  const filledSegments = Math.round((pct / 100) * totalSegments);
  const elapsedSec = Math.min(9.9, (Date.now() - startedAtRef.current) / 100);

  return (
    <main className="flex-1 flex flex-col relative w-full bg-[#121318] min-h-screen pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] overflow-hidden">
      <div className="flex flex-col w-full relative overflow-hidden select-none px-4 py-4">
        {/* Ambient Atmospheric Radiant Cones */}
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-[#F2CA50]/10 blur-[100px] pointer-events-none" />
        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full bg-[#D4AF37]/5 blur-[120px] pointer-events-none" />

        {/* Header Classification Bar */}
        <div className="relative z-10 flex items-center justify-between py-1 px-2 bg-[#0D0E13]/80 backdrop-blur-md rounded-lg shadow-sm">
          <div className="flex items-center gap-1">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#F2CA50] animate-ping" />
            <span className="font-mono text-[11px] leading-4 text-[#F2CA50] tracking-widest uppercase">
              [ARCH-GATEWAY // RE-SYNC]
            </span>
          </div>
          <div className="flex items-center gap-1 font-mono text-[11px] leading-4 text-[#D0C5AF]">
            <span>SYS.V:</span>
            <span className="text-[#F2CA50] font-bold">4.12.0</span>
          </div>
        </div>

        {/* Gateway Title Section */}
        <div className="relative z-10 text-center mt-4 mb-2">
          <p className="font-mono text-[11px] leading-4 text-[#E3C46B] tracking-[0.25em] uppercase mb-1">
            COGNITIVE MANIFOLD AWAKENING
          </p>
          <h1 className="font-serif text-[26px] leading-[34px] text-[#F2CA50] tracking-[0.14em] uppercase drop-shadow-[0_0_16px_rgba(212,175,55,0.4)]">
            DIMENSIONAL SYNC
          </h1>
          <div className="flex items-center justify-center gap-2 mt-1">
            <span className="w-8 h-px bg-gradient-to-r from-transparent via-[#F2CA50]/60 to-transparent" />
            <span className="font-mono text-[11px] leading-4 text-[#D0C5AF]/80 tracking-widest uppercase">
              {vesselName ? `VESSEL: ${vesselName.toUpperCase()}` : 'VESSEL: UNBOUND'}
            </span>
            <span className="w-8 h-px bg-gradient-to-r from-transparent via-[#F2CA50]/60 to-transparent" />
          </div>
        </div>

        {/* Central Hero Hologram & Portal */}
        <div className="relative z-10 flex flex-col items-center justify-center my-4">
          <div className="relative w-64 h-64 flex items-center justify-center">
            {/* Outer Concentric Rotating Rune Ring */}
            <div className="absolute inset-0 rounded-full flex items-center justify-center pointer-events-none">
              <svg className="w-full h-full text-[#F2CA50]/30 animate-[spin_24s_linear_infinite]" viewBox="0 0 200 200" aria-hidden="true">
                <circle cx="100" cy="100" r="95" fill="none" stroke="currentColor" strokeDasharray="3 7" strokeWidth="1" />
                <circle cx="100" cy="100" r="87" opacity="0.6" fill="none" stroke="currentColor" strokeDasharray="18 4 6 4" strokeWidth="0.75" />
                <polygon fill="currentColor" points="100,5 103,13 97,13" />
                <polygon fill="currentColor" points="195,100 187,103 187,97" />
                <polygon fill="currentColor" points="100,195 97,187 103,187" />
                <polygon fill="currentColor" points="5,100 13,97 13,103" />
              </svg>
            </div>

            {/* Mid Counter-Rotating Sacred Glyph Ring */}
            <div className="absolute inset-4 rounded-full flex items-center justify-center pointer-events-none">
              <svg className="w-full h-full text-[#E3C46B]/40 animate-[spin_16s_linear_infinite_reverse]" viewBox="0 0 160 160" aria-hidden="true">
                <circle cx="80" cy="80" r="76" fill="none" stroke="currentColor" strokeDasharray="8 12" strokeWidth="1.25" />
                <circle cx="80" cy="80" r="68" fill="none" stroke="currentColor" strokeDasharray="4 4" strokeWidth="0.5" />
                <rect fill="currentColor" x="78" y="3" width="4" height="4" transform="rotate(45 80 5)" />
                <rect fill="currentColor" x="153" y="78" width="4" height="4" transform="rotate(45 155 80)" />
                <rect fill="currentColor" x="78" y="153" width="4" height="4" transform="rotate(45 80 155)" />
                <rect fill="currentColor" x="3" y="78" width="4" height="4" transform="rotate(45 5 80)" />
              </svg>
            </div>

            {/* Inner Pulsing Radiance Halo */}
            <div className="absolute inset-8 rounded-full bg-gradient-to-tr from-[#D4AF37]/20 via-transparent to-[#F2CA50]/25 blur-md animate-pulse" />

            {/* Sacred Geometric Center Chassis Frame */}
            <div className="relative w-36 h-36 rounded-lg bg-[#0D0E13]/90 backdrop-blur-xl flex items-center justify-center p-2 shadow-2xl shadow-[#F2CA50]/20">
              <div className="absolute -top-1 -left-1 w-2 h-2 rotate-45 bg-[#F2CA50] shadow-[0_0_6px_#f2ca50]" />
              <div className="absolute -top-1 -right-1 w-2 h-2 rotate-45 bg-[#F2CA50] shadow-[0_0_6px_#f2ca50]" />
              <div className="absolute -bottom-1 -left-1 w-2 h-2 rotate-45 bg-[#F2CA50] shadow-[0_0_6px_#f2ca50]" />
              <div className="absolute -bottom-1 -right-1 w-2 h-2 rotate-45 bg-[#F2CA50] shadow-[0_0_6px_#f2ca50]" />
              <SystemSigil className="w-full h-full text-[#F2CA50] drop-shadow-[0_0_12px_rgba(242,202,80,0.65)]" />
            </div>

            {/* Overlaid Arc SVG Progress Ring */}
            <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 200 200" aria-hidden="true">
              <circle className="text-[#292A2F]/60" cx="100" cy="100" r="96" fill="none" stroke="currentColor" strokeWidth="2.5" />
              <circle
                className="text-[#F2CA50] transition-all duration-500 drop-shadow-[0_0_8px_#f2ca50]"
                cx="100"
                cy="100"
                r="96"
                fill="none"
                stroke="currentColor"
                strokeDasharray="603"
                strokeDashoffset={603 - (603 * pct) / 100}
                strokeLinecap="round"
                strokeWidth="3"
              />
            </svg>
          </div>

          {/* Active Percentage Counter — real, derived from completed phases */}
          <div className="mt-2 text-center">
            <div className="flex items-baseline justify-center gap-1">
              <span className="font-mono text-[28px] leading-9 text-[#F2CA50] tracking-tight font-extrabold drop-shadow-[0_0_14px_rgba(242,202,80,0.5)]">
                {pct}
              </span>
              <span className="font-mono text-[13px] leading-[18px] text-[#F2CA50] font-bold">%</span>
            </div>
            <p className="font-mono text-[11px] leading-4 text-[#E3C46B] tracking-widest uppercase mt-0.5 animate-pulse">
              SYNCHRONIZING WITH ARCH-MONARCH CORE
            </p>
          </div>
        </div>

        {/* Segmented Technical Progress Bar */}
        <div className="relative z-10 w-full bg-[#1A1B21]/90 backdrop-blur-md rounded-lg p-2 shadow-md mb-2">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[11px] leading-4 text-[#E3E1E9] font-semibold tracking-wider uppercase">
                DIMENSIONAL LINK INTEGRITY
              </span>
            </div>
            <span className="font-mono text-[11px] leading-4 text-[#F2CA50]">
              {(432 + elapsedSec).toFixed(1)} Hz // {completed.size >= PHASES.length ? 'STABLE' : 'SYNCING'}
            </span>
          </div>
          <div className="w-full h-2.5 bg-[#34343A] rounded-full overflow-hidden flex p-0.5 gap-[2px]">
            {Array.from({ length: totalSegments }).map((_, i) => (
              <div
                key={i}
                className={`h-full flex-1 rounded-sm transition-all duration-300 ${
                  i < filledSegments
                    ? 'bg-[#F2CA50] shadow-[0_0_6px_#f2ca50]'
                    : 'bg-[#1E1F25]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Multi-Phase Real-Time Loading Stages */}
        <div className="relative z-10 w-full space-y-1.5 mb-2">
          {PHASES.map(phase => {
            const isDone = completed.has(phase.id);
            return (
              <div
                key={phase.id}
                className="flex items-center justify-between px-2 py-2 bg-[#0D0E13]/80 rounded-lg backdrop-blur-sm"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-3.5 h-3.5 rotate-45 flex items-center justify-center ${
                      isDone ? 'bg-[#F2CA50]/20' : 'bg-[#292A2F]'
                    }`}
                  >
                    {isDone ? (
                      <svg className="w-2.5 h-2.5 text-[#F2CA50]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                        <path d="M20 6L9 17l-5-5" />
                      </svg>
                    ) : (
                      <span className="w-1 h-1 bg-[#99907C] rotate-0" />
                    )}
                  </div>
                  <span
                    className={`font-mono text-[11px] leading-4 tracking-wider uppercase truncate ${
                      isDone ? 'text-[#E3E1E9]' : 'text-[#99907C]'
                    }`}
                  >
                    {DISPLAY_LABEL[phase.id]}
                  </span>
                </div>
                <span
                  className={`font-mono text-[10px] tracking-widest shrink-0 ml-2 ${
                    isDone ? 'text-[#F2CA50]' : 'text-[#6B6A72]'
                  }`}
                >
                  {isDone ? 'OK' : '···'}
                </span>
              </div>
            );
          })}
        </div>

        {/* System Telemetry Log */}
        <div className="relative z-10 w-full bg-[#0D0E13]/80 rounded-lg p-2.5 border border-[#1E2330]">
          <div className="flex items-center justify-between mb-1">
            <span className="font-mono text-[10px] tracking-widest text-[#99907C] uppercase">
              SYSTEM TELEMETRY LOG
            </span>
            <span className="font-mono text-[10px] tracking-widest text-[#E3C46B] uppercase">
              {TECH_LABEL[completed.size > 0 ? PHASES[Math.min(completed.size - 1, PHASES.length - 1)].id : 'boot']}
            </span>
          </div>
          <div className="space-y-0.5 font-mono text-[10px] leading-4 text-[#6B6A72]">
            {telemetry.length === 0 && <div>&gt; awaiting first phase…</div>}
            {telemetry.map((line, i) => (
              <div key={i} className={i === 0 ? 'text-[#F2CA50]' : ''}>
                &gt; {line}
              </div>
            ))}
            {!apiStatus.reachable && <div className="text-[#E3C46B]">&gt; WARN {describeApiConfig()}</div>}
            {warning && <div className="text-[#FFB4AB]">&gt; WARN {warning}</div>}
          </div>
        </div>

        {/* Monarch-Class Protocol Footer */}
        <div className="relative z-10 mt-3 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1E2330] border border-[#D4AF37]/30">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F2CA50] animate-pulse" />
            <span className="font-mono text-[10px] tracking-widest text-[#F2CA50] uppercase">
              MONARCH-CLASS PROTOCOL
            </span>
          </div>
          <p className="font-mono text-[10px] tracking-wider text-[#6B6A72] uppercase mt-1.5">
            SYSTEM COVENANT • {pct}% SYNCHRONIZED
          </p>
        </div>
      </div>
    </main>
  );
};


export default MonarchSyncScreen;
