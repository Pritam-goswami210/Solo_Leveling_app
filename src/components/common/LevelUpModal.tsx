// ---------------------------------------------------------------------------
// MONARCH ASCENSION MODAL (V2)
//
// Visual source of truth: the supplied "[SYSTEM // MONARCH ASCENSION]" HTML
// package. The existing modal's behaviour (phases, data source, dismissal) is
// preserved — only the presentation is re-skinned to the supplied language.
//
// CRITICAL: this modal is a VIEW, never the reward authority. It renders only
// after `addExp` has already mutated state and set `levelUpModal`. If the
// underlying mutation fails, no modal appears.
// ---------------------------------------------------------------------------

import React, { useEffect, useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import { getStageForLevel } from '../../data/characterProgression';
import { getAvatarImage } from '../../utils/avatar';
import { deriveHunterRank, HunterRank } from '../../logic/progressionAuthority';

/** The Monarch Promotion Ladder from the supplied design. */
const PROMOTION_LADDER: { rank: HunterRank; label: string; minLevel: number }[] = [
  { rank: 'E-Rank', label: 'E-Rank Hunter Vessel unlocked', minLevel: 1 },
  { rank: 'D-Rank', label: 'D-Rank Vanguard', minLevel: 16 },
  { rank: 'C-Rank', label: 'C-Rank Knight', minLevel: 31 },
  { rank: 'B-Rank', label: 'B-Rank Overclock', minLevel: 51 },
  { rank: 'S-Rank', label: 'S-Rank Monarch', minLevel: 100 },
];

export const LevelUpModal: React.FC = () => {
  const { user, levelUpModal, closeLevelUpModal, setActiveScreen } = useSystem();
  const [phase, setPhase] = useState<number>(1);
  const [view, setView] = useState<'rewards' | 'codex'>('rewards');

  useEffect(() => {
    if (!levelUpModal) return;
    setPhase(1);
    setView('rewards');

    const t1 = setTimeout(() => setPhase(2), 1200);
    const t2 = setTimeout(() => setPhase(3), 2800);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [levelUpModal]);

  if (!levelUpModal) return null;

  const oldStage = getStageForLevel(levelUpModal.oldLevel);
  const newStage = getStageForLevel(levelUpModal.newLevel);
  const hasEvolved = oldStage.id !== newStage.id;

  const currentRank = deriveHunterRank(user.level);
  const nextRung = PROMOTION_LADDER.find(r => r.minLevel > user.level);

  const pad = (n: number) => String(n).padStart(2, '0');

  const handleDismiss = () => closeLevelUpModal();

  const handleViewCharacter = () => {
    closeLevelUpModal();
    setActiveScreen('progression');
  };

  const handleClaim = () => {
    closeLevelUpModal();
    setActiveScreen('stats');
  };

  return (
    <div
      onClick={handleDismiss}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/92 backdrop-blur-lg animate-sys-fade cursor-pointer"
      role="dialog"
      aria-modal="true"
      aria-label="Monarch Ascension"
    >
      {/* Holographic backlight */}
      <div className="absolute -top-16 left-1/2 -translate-x-1/2 w-[340px] h-[340px] bg-[#F2CA50]/10 rounded-full blur-[90px] pointer-events-none" />
      <div className="absolute top-64 left-1/2 -translate-x-1/2 w-[280px] h-[280px] bg-[#38BDF8]/5 rounded-full blur-[80px] pointer-events-none" />

      <div
        onClick={e => e.stopPropagation()}
        className="relative w-full max-w-sm rounded-2xl bg-[#121620] border border-[#1E2330] p-4 text-[#F8FAFC] text-left overflow-hidden animate-sys-slide shadow-[0_0_50px_rgba(212,175,55,0.22)]"
      >
        {/* System Header Notice HUD */}
        <div className="px-1 pt-1 pb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#F2CA50] animate-ping" />
            <span className="font-mono text-[11px] leading-4 text-[#F2CA50] tracking-widest uppercase">
              [SYSTEM // MONARCH ASCENSION]
            </span>
          </div>
          <div className="flex items-center gap-1 font-mono text-[11px] leading-4 text-[#D0C5AF]">
            <span>SYS.VER</span>
            <span className="text-[#F2CA50] font-bold">4.12</span>
          </div>
        </div>

        {/* Primary System Alert Ribbon */}
        <div className="mx-1 mt-1 px-4 py-1 bg-[#1A1B21] rounded-lg flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <svg className="w-4 h-4 text-[#F2CA50] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M9 12l2 2 4-4" />
              <circle cx="12" cy="12" r="9" />
            </svg>
            <span className="font-mono text-[11px] leading-4 text-[#E3E1E9] truncate">
              VESSEL RE-CALIBRATION: COMPLETE
            </span>
          </div>
          <span className="font-mono text-[11px] leading-4 text-[#E3C46B] tracking-widest uppercase shrink-0">
            SYNCH 100%
          </span>
        </div>

        {/* Breakthrough Hero Stage */}
        <div className="mt-4 flex flex-col items-center text-center px-1 relative">
          {/* Sacred Runes Sigil with Diamond Halo Matrix */}
          <div className="relative w-40 h-40 flex items-center justify-center my-1">
            <div className="absolute inset-2 rotate-45 rounded-lg bg-[#1E2330]/60 backdrop-blur-md shadow-xl flex items-center justify-center">
              <div className="w-28 h-28 bg-[#0D0E13]/90 rounded flex items-center justify-center shadow-lg" />
            </div>
            <div className="relative z-10 w-24 h-24 flex items-center justify-center rounded-lg overflow-hidden">
              <img
                className="w-full h-full object-contain filter drop-shadow-[0_0_12px_rgba(242,202,80,0.6)]"
                src={getAvatarImage(newStage.id, user)}
                alt={newStage.title}
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="absolute -top-1 left-6 px-1.5 py-0.5 bg-[#34343A] rounded font-mono text-[9px] text-[#F2CA50]">
              ᛗ MONARCH
            </div>
            <div className="absolute -bottom-1 right-6 px-1.5 py-0.5 bg-[#34343A] rounded font-mono text-[9px] text-[#E3C46B]">
              ᚱ AWAKENED
            </div>
          </div>

          {/* Level Transition Badge */}
          <div className="mt-4 inline-flex items-center gap-3 px-4 py-1 bg-[#292A2F] rounded-full shadow-md">
            <div className="flex items-center gap-1 font-mono text-[13px] text-[#99907C]">
              <span>LV.</span>
              <span className="font-bold">{pad(levelUpModal.oldLevel)}</span>
            </div>
            <svg className="w-4 h-4 text-[#F2CA50] animate-pulse" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
            <div className="flex items-center gap-1 font-mono text-[13px] text-[#F2CA50]">
              <span className="tracking-wider">LV.</span>
              <span className="font-serif text-[20px] font-bold text-[#F2CA50]">
                {pad(levelUpModal.newLevel)}
              </span>
            </div>
            <span className="px-1.5 py-0.5 bg-[#F2CA50]/20 text-[#F2CA50] font-mono text-[9px] tracking-wider rounded">
              BREAKTHROUGH
            </span>
          </div>

          {/* Title & Monolith Typography */}
          <h2 className="mt-4 font-serif text-[28px] leading-9 text-[#F2CA50] tracking-widest uppercase">
            LIMIT BREAK
          </h2>
          <div className="font-serif text-[20px] leading-7 text-[#F8FAFC] tracking-wider -mt-1">
            VESSEL FORTIFIED
          </div>
          <p className="mt-1 text-[13px] leading-[18px] text-[#D0C5AF] max-w-xs leading-relaxed">
            Hunter <span className="text-[#F8FAFC] font-semibold">{user.name}</span> has severed the
            mortal constraint. Dimensional mana nodes have unlocked.
          </p>
        </div>

        {/* Interactive Segmented View Controller */}
        <div className="mx-1 mt-4 p-1 bg-[#0D0E13] rounded-xl flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setView('rewards');
            }}
            className={`flex-1 py-1 rounded-lg font-mono text-[11px] transition-all duration-200 flex items-center justify-center gap-1 ${
              view === 'rewards'
                ? 'text-[#3C2F00] bg-[#F2CA50] font-semibold'
                : 'text-[#D0C5AF] hover:text-[#F8FAFC]'
            }`}
          >
            <BoltGlyph />
            <span>REWARDS (LV. {pad(levelUpModal.newLevel)})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setView('codex');
            }}
            className={`flex-1 py-1 rounded-lg font-mono text-[11px] transition-all duration-200 flex items-center justify-center gap-1 ${
              view === 'codex'
                ? 'text-[#3C2F00] bg-[#F2CA50] font-semibold'
                : 'text-[#D0C5AF] hover:text-[#F8FAFC]'
            }`}
          >
            <CodexGlyph />
            <span>ASCENSION CODEX</span>
          </button>
        </div>

        {/* ---------- VIEW 1: CURRENT LEVEL REWARDS ---------- */}
        {view === 'rewards' && (
          <div className="flex flex-col px-1 mt-4 space-y-3 transition-opacity duration-300">
            {/* Section Sub-Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <MedalGlyph />
                <span className="text-[16px] leading-6 text-[#F8FAFC]">Attribute Enhancements</span>
              </div>
              <span className="font-mono text-[11px] leading-4 text-[#F2CA50]">
                +{levelUpModal.skillPointsGained} ALLOCABLE
              </span>
            </div>

            {/* Stat Gains Grid */}
            <div className="grid grid-cols-3 gap-2">
              <StatCard
                icon={<PlusGlyph />}
                value={`+${levelUpModal.skillPointsGained} AP`}
                label="Attribute Pts"
                tone="gold"
              />
              <StatCard icon={<CycloneGlyph />} value="+100" label="Mana Capacity" tone="blue" />
              <StatCard icon={<PsychologyGlyph />} value="+15%" label="Focus Aura" tone="amber" />
            </div>

            {/* Titles / evolution */}
            {levelUpModal.unlockedTitle && (
              <div className="rounded-lg bg-[#1A1B21] border border-[#1E2330] px-3 py-2 flex items-center justify-between">
                <span className="font-mono text-[11px] text-[#D0C5AF] uppercase tracking-wider">
                  Title Forged
                </span>
                <span className="text-[13px] text-[#F2CA50] font-serif">
                  “{levelUpModal.unlockedTitle}”
                </span>
              </div>
            )}

            {phase >= 3 && hasEvolved && (
              <div className="rounded-lg bg-[#1A1B21] border border-[#D4AF37]/30 p-3 space-y-2">
                <div className="font-mono text-[10px] text-[#F2CA50] font-bold uppercase tracking-widest">
                  New Avatar Stage Unlocked
                </div>
                <div className="relative w-28 h-36 mx-auto rounded-lg overflow-hidden border border-[#D4AF37]/50">
                  <img
                    src={getAvatarImage(newStage.id, user)}
                    alt={newStage.title}
                    className="w-full h-full object-cover object-top"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80" />
                  <div className="absolute bottom-1 inset-x-1 text-[9px] font-mono font-bold text-[#F2CA50] bg-black/70 py-0.5 rounded uppercase truncate text-center">
                    {newStage.stageName}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ---------- VIEW 2: ASCENSION CODEX ---------- */}
        {view === 'codex' && (
          <div className="flex flex-col px-1 mt-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <LadderGlyph />
                <span className="text-[16px] leading-6 text-[#F8FAFC]">Monarch Promotion Ladder</span>
              </div>
              <span className="font-mono text-[11px] leading-4 text-[#F2CA50]">{currentRank}</span>
            </div>

            <div className="space-y-1.5">
              {PROMOTION_LADDER.map(rung => {
                const reached = user.level >= rung.minLevel;
                const isCurrent = rung.rank === currentRank;
                return (
                  <div
                    key={rung.rank}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg border ${
                      isCurrent
                        ? 'border-[#F2CA50]/50 bg-[#F2CA50]/10'
                        : reached
                          ? 'border-[#1E2330] bg-[#1A1B21]'
                          : 'border-[#1E2330] bg-[#0D0E13]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <RankBadge rank={rung.rank} active={reached} />
                      <span
                        className={`text-[13px] truncate ${
                          reached ? 'text-[#F8FAFC]' : 'text-[#6B6A72]'
                        }`}
                      >
                        {rung.label}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-[#99907C] shrink-0 ml-2">
                      {reached ? 'SECURED' : `LV.${rung.minLevel}`}
                    </span>
                  </div>
                );
              })}
            </div>

            {nextRung && (
              <p className="font-mono text-[10px] text-[#99907C] uppercase tracking-wider text-center">
                Next promotion: {nextRung.rank} at Level {nextRung.minLevel}
              </p>
            )}
          </div>
        )}

        {/* Primary claim action — available once the modal has fully resolved */}
        <button
          onClick={phase >= 3 ? handleClaim : handleDismiss}
          className="w-full mt-4 py-2.5 px-4 rounded-lg bg-[#F2CA50] hover:bg-[#E3C46B] text-[#3C2F00] font-serif font-bold text-[13px] uppercase tracking-widest cursor-pointer shadow-[0_0_16px_rgba(212,175,55,0.3)] transition-all"
        >
          {phase >= 3 ? 'CLAIM BLESSING & ALLOCATE STATS' : 'CALIBRATING…'}
        </button>

        {levelUpModal.newLevel !== levelUpModal.oldLevel && (
          <div className="mt-2 flex items-center justify-center gap-3 text-[11px] font-mono text-[#6B6A72]">
            <span>LV.{pad(levelUpModal.oldLevel)}</span>
            <span className="text-[#F2CA50]">→</span>
            <span>LV.{pad(levelUpModal.newLevel)}</span>
            <span className="text-[#38BDF8]">+{levelUpModal.skillPointsGained} AP</span>
          </div>
        )}

        <div className="text-[9px] font-mono text-[#6B6A72] pt-1 text-center uppercase tracking-widest">
          Tap anywhere to dismiss
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

type Tone = 'gold' | 'blue' | 'amber';

const StatCard: React.FC<{ icon: React.ReactNode; value: string; label: string; tone: Tone }> = ({
  icon,
  value,
  label,
  tone,
}) => {
  const ring =
    tone === 'gold'
      ? 'bg-[#F2CA50]/10 text-[#F2CA50]'
      : tone === 'blue'
        ? 'bg-[#38BDF8]/10 text-[#38BDF8]'
        : 'bg-[#F59E0B]/10 text-[#F59E0B]';
  const text =
    tone === 'gold' ? 'text-[#F2CA50]' : tone === 'blue' ? 'text-[#38BDF8]' : 'text-[#F59E0B]';

  return (
    <div className="bg-[#1E1F25] p-2 rounded-lg flex flex-col items-center text-center shadow-md relative overflow-hidden">
      <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-1 ${ring}`}>{icon}</div>
      <span className={`font-mono text-[22px] leading-[26px] font-bold ${text}`}>{value}</span>
      <span className="font-mono text-[10px] text-[#D0C5AF] uppercase mt-1">{label}</span>
    </div>
  );
};

const RankBadge: React.FC<{ rank: HunterRank; active: boolean }> = ({ rank, active }) => {
  const letter = rank.charAt(0);
  const color = active ? '#F2CA50' : '#4D4635';
  return (
    <span
      className="inline-flex items-center justify-center w-6 h-6 rotate-45 border shrink-0"
      style={{ borderColor: color, backgroundColor: active ? 'rgba(242,202,80,0.15)' : 'transparent' }}
      aria-hidden="true"
    >
      <span
        className="-rotate-45 font-mono text-[10px] font-bold"
        style={{ color }}
      >
        {letter}
      </span>
    </span>
  );
};

// --- inline glyphs ---------------------------------------------------------

const BoltGlyph: React.FC = () => (
  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />
  </svg>
);

const CodexGlyph: React.FC = () => (
  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
  </svg>
);

const MedalGlyph: React.FC = () => (
  <svg className="w-[18px] h-[18px] text-[#F2CA50]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="12" cy="8" r="6" />
    <path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11" />
  </svg>
);

const PlusGlyph: React.FC = () => (
  <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v8M8 12h8" />
  </svg>
);

const CycloneGlyph: React.FC = () => (
  <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M3 8h12a3 3 0 1 0-3-3M3 16h14a3 3 0 1 1-3 3M3 12h18" />
  </svg>
);

const PsychologyGlyph: React.FC = () => (
  <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18z" />
    <path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18z" />
  </svg>
);

const LadderGlyph: React.FC = () => (
  <svg className="w-[18px] h-[18px] text-[#F2CA50]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M4 20V10M10 20V4M16 20v-7M22 20V8" />
  </svg>
);

export default LevelUpModal;
