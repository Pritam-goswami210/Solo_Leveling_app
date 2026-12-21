import React, { useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import {
  CHARACTER_STAGES,
  MASTER_REFERENCE_STAGE,
  CharacterProgressionStage,
} from '../../data/characterProgression';
import progressionConfig from '../../data/progression.json';
import { playSound } from '../../utils/sound';
import { getAvatarImage } from '../../utils/avatar';
import {
  ArrowLeft,
  Sparkles,
  Check,
  Shield,
  Zap,
  Eye,
  Layers,
  ChevronRight,
  TrendingUp,
  Activity,
  Target,
  Award,
  Lock,
  Unlock,
  Crown,
} from 'lucide-react';
import { getAllRanks } from '../../logic/progressionEngine';

export const ProgressionScreen: React.FC = () => {
  const { user, progressionMetrics, scaledGoals, setAvatarStage, setActiveScreen, skillState } = useSystem();
  const [activeTab, setActiveTab] = useState<'ranks' | 'evolution' | 'difficulty' | 'curve' | 'skills'>('ranks');
  const [selectedStageIndex, setSelectedStageIndex] = useState(0);
  const [isViewingMaster, setIsViewingMaster] = useState(false);
  const [equipMessage, setEquipMessage] = useState<string | null>(null);

  const selectedStage = isViewingMaster
    ? MASTER_REFERENCE_STAGE
    : CHARACTER_STAGES[selectedStageIndex];
  const isEquipped = (user.activeAvatarStageId || 'stage-lv1') === selectedStage.id;

  const handleSelectStage = (index: number) => {
    playSound.tap();
    setIsViewingMaster(false);
    setSelectedStageIndex(index);
  };

  const handleSelectMaster = () => {
    playSound.tap();
    setIsViewingMaster(true);
  };

  const handleEquip = (stage: CharacterProgressionStage) => {
    // The domain mutation is the gate — it returns a verdict we surface.
    const result = setAvatarStage(stage.id);
    if (!result.success) {
      playSound.error();
      setEquipMessage(result.message);
      return;
    }
    playSound.questComplete();
    setEquipMessage(null);
  };

  const allRanks = getAllRanks();

  return (
    <div className="space-y-6 pb-28 px-4 pt-2 animate-sys-fade">
      {/* Top Header */}
      <div className="flex items-center justify-between animate-sys-cascade-1">
        <button
          onClick={() => {
            playSound.tap();
            setActiveScreen('profile');
          }}
          className="flex items-center gap-1.5 text-xs text-[#99907C] hover:text-[#E3E1E9] font-technical transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#6B6A72]" />
          <span>Profile Dossier</span>
        </button>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest">
            {progressionMetrics.rank.rankLetter}-Rank · Lv.{progressionMetrics.currentLevel}
          </span>
        </div>
      </div>

      {/* Screen Title & Real-Time Metrics Bar */}
      <div className="space-y-3">
        <div className="space-y-0.5 text-left">
          <div className="text-[10px] text-[#99907C] font-technical tracking-widest uppercase flex items-center gap-1.5">
            <span>The System Core</span>
            <span aria-hidden="true">·</span>
            <span>Rank & Progression Matrix</span>
          </div>
          <h1 className="text-2xl font-display font-bold text-[#E3E1E9] tracking-wide">
            Rank Hierarchy & Progression
          </h1>
        </div>

        {/* Live Progression Metric Card */}
        <div className="p-4 rounded-2xl mat-surface border border-cyan-400/20 space-y-3 shadow-[0_4px_20px_rgba(0,0,0,0.5)]">
          <div className="flex items-baseline justify-between">
            <div>
              <span className="text-[10px] font-technical text-[#6B6A72] uppercase tracking-wider block">
                Current Rank Status
              </span>
              <span className="text-xl font-display font-bold text-[#E3E1E9] tracking-wider flex items-center gap-2">
                <span>{progressionMetrics.rank.rankTitle}</span>
              </span>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-technical text-[#6B6A72] uppercase tracking-wider block">
                Level {progressionMetrics.currentLevel}
              </span>
              <span className="text-xs font-technical text-cyan-300 font-bold tabular-nums">
                {progressionMetrics.currentExp} / {progressionMetrics.xpRequiredForNext} XP
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="w-full h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full transition-all duration-500"
                style={{ width: `${progressionMetrics.progressPercentage}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] font-technical text-[#99907C]">
              <span>{progressionMetrics.progressPercentage}% to Level {progressionMetrics.nextLevel}</span>
              {progressionMetrics.nextRank ? (
                <span className="text-cyan-300">
                  {progressionMetrics.levelsUntilNextRank} levels to {progressionMetrics.nextRank.rankLetter}-Rank
                </span>
              ) : (
                <span className="text-amber-300">Apex Rank Achieved</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="grid grid-cols-5 gap-1 p-1 rounded-xl mat-surface border border-[#292A2F] font-technical text-[11px]">
        <button
          onClick={() => {
            playSound.tap();
            setActiveTab('ranks');
          }}
          className={`py-2 px-1 rounded-lg text-center transition-all cursor-pointer ${
            activeTab === 'ranks'
              ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-400/30'
              : 'text-[#99907C] hover:text-[#E3E1E9]'
          }`}
        >
          Ranks
        </button>
        <button
          onClick={() => {
            playSound.tap();
            setActiveTab('difficulty');
          }}
          className={`py-2 px-1 rounded-lg text-center transition-all cursor-pointer ${
            activeTab === 'difficulty'
              ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-400/30'
              : 'text-[#99907C] hover:text-[#E3E1E9]'
          }`}
        >
          Goals
        </button>
        <button
          onClick={() => {
            playSound.tap();
            setActiveTab('evolution');
          }}
          className={`py-2 px-1 rounded-lg text-center transition-all cursor-pointer ${
            activeTab === 'evolution'
              ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-400/30'
              : 'text-[#99907C] hover:text-[#E3E1E9]'
          }`}
        >
          Avatar
        </button>
        <button
          onClick={() => {
            playSound.tap();
            setActiveTab('skills');
          }}
          className={`py-2 px-1 rounded-lg text-center transition-all cursor-pointer ${
            activeTab === 'skills'
              ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-400/30'
              : 'text-[#99907C] hover:text-[#E3E1E9]'
          }`}
        >
          Skills
          {skillState.unspentPoints > 0 && (
            <span className="ml-0.5 px-1 rounded bg-cyan-400 text-[#3C2F00] text-[9px] font-bold">
              {skillState.unspentPoints}
            </span>
          )}
        </button>
        <button
          onClick={() => {
            playSound.tap();
            setActiveTab('curve');
          }}
          className={`py-2 px-1 rounded-lg text-center transition-all cursor-pointer ${
            activeTab === 'curve'
              ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-400/30'
              : 'text-[#99907C] hover:text-[#E3E1E9]'
          }`}
        >
          XP Curve
        </button>
      </div>

      {/* ---------------- TAB: SKILL MATRIX ---------------- */}
      {activeTab === 'skills' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="p-4 rounded-2xl mat-surface border border-cyan-400/20 space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <h3 className="font-display font-bold text-sm text-[#E3E1E9]">Skill Tree & Mastery</h3>
            </div>
            <p className="text-xs text-[#99907C] font-body leading-relaxed">
              Spend skill points to open skills, then train them by logging real activity. Higher tiers
              require prerequisites.
            </p>
            <div className="pt-1 flex items-center justify-between font-technical text-xs">
              <span className="text-[#6B6A72] uppercase text-[10px]">Points Available</span>
              <span className="text-cyan-300 font-bold text-lg tabular-nums">
                {skillState.unspentPoints}
              </span>
            </div>
            <button
              onClick={() => {
                playSound.tap();
                setActiveScreen('skills');
              }}
              className="w-full py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-300 text-xs font-display font-bold transition-all cursor-pointer"
            >
              OPEN FULL SKILL MATRIX
            </button>
          </div>
        </div>
      )}

      {/* ---------------- TAB 0: RANK HIERARCHY & FUNCTIONAL UNLOCKS ---------------- */}
      {activeTab === 'ranks' && (
        <div className="space-y-4 animate-in fade-in duration-200 text-left">
          <div className="p-3.5 rounded-2xl mat-surface border border-white/[0.08] space-y-1">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-cyan-400" />
              <h3 className="font-display font-bold text-sm text-[#E3E1E9]">
                Hunter Rank Progression Hierarchy
              </h3>
            </div>
            <p className="text-xs text-[#99907C] font-body leading-relaxed">
              Ranks are non-cosmetic milestones. Ascending ranks unlocks harder quest tiers, boss raids, avatar stages, and analytics.
            </p>
          </div>

          {/* Ranks Stack */}
          <div className="space-y-3">
            {allRanks.map(r => {
              const isCurrentRank = progressionMetrics.rank.rankLetter === r.rankLetter;
              const isUnlocked = user.level >= r.minLevel;

              return (
                <div
                  key={r.rankLetter}
                  className={`p-4 rounded-2xl border transition-all ${
                    isCurrentRank
                      ? 'bg-cyan-500/10 border-cyan-400/60 shadow-[0_0_20px_rgba(41,217,255,0.15)] ring-1 ring-cyan-400/30'
                      : isUnlocked
                      ? 'mat-surface border-[#292A2F]'
                      : 'mat-surface border-[#292A2F] opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between pb-2 border-b border-[#292A2F]">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-display font-bold text-sm border ${r.badgeColor}`}>
                        {r.rankLetter}
                      </div>
                      <div>
                        <div className="font-display font-bold text-sm text-[#E3E1E9] flex items-center gap-2">
                          <span>{r.rankTitle}</span>
                          {isCurrentRank && (
                            <span className="px-2 py-[1.5px] rounded bg-cyan-400 text-[#3C2F00] text-[8px] font-technical font-bold uppercase inline-flex items-center leading-none">
                              Active Rank
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-technical text-[#99907C]">
                          Levels {r.minLevel}{r.maxLevel < 999 ? `–${r.maxLevel}` : '+'} · Title: {r.defaultTitle}
                        </span>
                      </div>
                    </div>

                    <div>
                      {isUnlocked ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 text-[10px] font-technical font-bold border border-emerald-500/30">
                          Unlocked
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-[10px] font-technical text-[#6B6A72]">
                          <Lock className="w-3 h-3" />
                          <span>Lv.{r.minLevel}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-[#99907C] font-body mt-2">
                    {r.description}
                  </p>

                  {/* Functional Unlocks List */}
                  <div className="mt-3 space-y-1.5 pt-2 border-t border-[#292A2F] font-technical text-xs">
                    <span className="text-[10px] text-cyan-400 uppercase tracking-wider block">
                      Unlocked Capabilities & Features:
                    </span>
                    <ul className="space-y-1 text-[11px] text-[#E3E1E9]">
                      {r.unlockedCapabilities.map((cap, cIdx) => (
                        <li key={cIdx} className="flex items-center gap-1.5 text-[#CBD5E1]">
                          <span className="w-1 h-1 rounded-full bg-cyan-400 shrink-0" />
                          <span>{cap}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------------- TAB 1: DYNAMIC DIFFICULTY SCALING ---------------- */}
      {activeTab === 'difficulty' && (
        <div className="space-y-4 animate-in fade-in duration-200 text-left">
          <div className="p-4 rounded-2xl mat-surface border border-white/[0.08] space-y-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              <h3 className="font-display font-bold text-sm text-[#E3E1E9]">
                Dynamically Scaled Objectives (Level {scaledGoals.level})
              </h3>
            </div>
            <p className="text-xs text-[#99907C] font-body leading-relaxed">
              Difficulty increases proportionally with hunter progression across repetitions, focus duration, complexity, and streak consistency.
            </p>
          </div>

          {/* Scaled Real-World Requirement Tiles */}
          <div className="grid grid-cols-1 gap-2.5 font-technical text-xs">
            {/* Strength / Pushups */}
            <div className="p-3.5 rounded-xl mat-surface border border-rose-500/20 flex items-start justify-between">
              <div className="space-y-0.5">
                <span className="text-[10px] text-rose-400 uppercase tracking-wider block">
                  Muscular Conditioning
                </span>
                <span className="font-bold text-[#E3E1E9] text-sm">
                  {scaledGoals.pushups.label}
                </span>
                <p className="text-[11px] text-[#99907C] font-body">
                  {scaledGoals.pushups.desc}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-300 font-bold border border-rose-500/30">
                {scaledGoals.pushups.target} Reps
              </span>
            </div>

            {/* Focus / Deep Work */}
            <div className="p-3.5 rounded-xl mat-surface border border-cyan-500/20 flex items-start justify-between">
              <div className="space-y-0.5">
                <span className="text-[10px] text-cyan-400 uppercase tracking-wider block">
                  Cognitive Deep Focus
                </span>
                <span className="font-bold text-[#E3E1E9] text-sm">
                  {scaledGoals.deepWork.label}
                </span>
                <p className="text-[11px] text-[#99907C] font-body">
                  {scaledGoals.deepWork.desc}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 font-bold border border-cyan-500/30">
                {scaledGoals.deepWork.minutes} min
              </span>
            </div>

            {/* Consistency & Streaks */}
            <div className="p-3.5 rounded-xl mat-surface border border-amber-500/20 flex items-start justify-between">
              <div className="space-y-0.5">
                <span className="text-[10px] text-amber-400 uppercase tracking-wider block">
                  Discipline & Habit Momentum
                </span>
                <span className="font-bold text-[#E3E1E9] text-sm">
                  {scaledGoals.streak.label}
                </span>
                <p className="text-[11px] text-[#99907C] font-body">
                  Unbroken habit execution threshold
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 font-bold border border-amber-500/30">
                {scaledGoals.streak.days} Days
              </span>
            </div>

            {/* Hydration & Recovery */}
            <div className="p-3.5 rounded-xl mat-surface border border-emerald-500/20 flex items-start justify-between">
              <div className="space-y-0.5">
                <span className="text-[10px] text-emerald-400 uppercase tracking-wider block">
                  Hydration & Physiological Flow
                </span>
                <span className="font-bold text-[#E3E1E9] text-sm">
                  {scaledGoals.hydration.label}
                </span>
                <p className="text-[11px] text-[#99907C] font-body">
                  Daily cellular recovery baseline
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 font-bold border border-emerald-500/30">
                {scaledGoals.hydration.targetLiters}L
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- TAB 2: EVOLUTION & AVATAR ---------------- */}
      {activeTab === 'evolution' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Main Stage Featured Card */}
          <div className="relative rounded-2xl mat-surface border border-white/[0.08] overflow-hidden p-4 space-y-4">
            <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden border border-[#292A2F] shadow-2xl">
              <img
                src={getAvatarImage(selectedStage.id, user)}
                alt={selectedStage.title}
                className="w-full h-full object-cover object-top"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D0E13] via-transparent to-transparent opacity-90" />

              <div className="absolute bottom-3 inset-x-4 flex items-end justify-between">
                <div>
                  <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest block">
                    Evolution Stage {selectedStage.level > 0 ? `· Lv.${selectedStage.level}` : '· Reference'}
                  </span>
                  <h3 className="text-lg font-display font-bold text-[#E3E1E9] leading-tight">
                    {selectedStage.title}
                  </h3>
                </div>

                <button
                  onClick={() => handleEquip(selectedStage)}
                  aria-disabled={!isEquipped && user.level < selectedStage.level}
                  className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold transition-all cursor-pointer ${
                    isEquipped
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : user.level < selectedStage.level
                        ? 'bg-[#1E2330] text-[#6B6A72] border border-[#292A2F] cursor-not-allowed'
                        : 'bg-[#D4AF37] hover:bg-[#F2CA50] text-[#E3E1E9] shadow-md'
                  }`}
                >
                  {isEquipped
                    ? 'Active Avatar'
                    : user.level < selectedStage.level
                      ? `Locked · Lv.${selectedStage.level}`
                      : 'Equip Avatar'}
                </button>
              </div>
            </div>

            {/* Non-visual lock explanation — hiding the button is never the
                security mechanism, the domain mutation rejects instead. */}
            {user.level < selectedStage.level && (
              <p className="text-xs font-technical text-[#F2CA50] text-left" role="status">
                LOCKED — Required Level: {selectedStage.level} · Current Level: {user.level}
              </p>
            )}
            {equipMessage && (
              <p className="text-xs font-technical text-red-400 text-left" role="alert">
                {equipMessage}
              </p>
            )}

            <p className="text-xs text-[#99907C] font-body leading-relaxed text-left">
              {selectedStage.summary}
            </p>
          </div>

          {/* Grid of All 8 Stage Thumbnails */}
          <div className="space-y-2 text-left">
            <span className="text-xs font-display font-bold text-[#E3E1E9]">All Evolution Stages</span>
            <div className="grid grid-cols-4 gap-2">
              {CHARACTER_STAGES.map((st, idx) => {
                const isSelected = selectedStageIndex === idx && !isViewingMaster;
                const isCurrentAvatar = (user.activeAvatarStageId || 'stage-lv1') === st.id;
                const isLocked = user.level < st.level;

                return (
                  <button
                    key={st.id}
                    onClick={() => handleSelectStage(idx)}
                    className={`relative rounded-xl overflow-hidden aspect-[3/4] border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-cyan-400 ring-2 ring-cyan-400/40 shadow-lg'
                        : 'border-[#292A2F] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={st.image}
                      alt={st.stageName}
                      className={`w-full h-full object-cover ${isLocked ? 'grayscale' : ''}`}
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0D0E13] via-transparent to-transparent opacity-90" />
                    <div className="absolute bottom-1 inset-x-0 text-center font-technical text-[9px] font-bold text-[#E3E1E9]">
                      Lv.{st.level}
                    </div>
                    {isLocked && (
                      <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-0.5 text-center px-1">
                        <span className="text-[#F2CA50] text-[9px] font-technical font-bold tracking-wider">LOCKED</span>
                        <span className="text-[#99907C] text-[8px] font-technical leading-tight">
                          Req Lv.{st.level}
                          <br />
                          Cur Lv.{user.level}
                        </span>
                      </div>
                    )}
                    {isCurrentAvatar && (
                      <div className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-cyan-400 text-[#3C2F00] flex items-center justify-center text-[8px] font-bold">
                        ✓
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ---------------- TAB 3: NONLINEAR XP CURVE & TIERS ---------------- */}
      {activeTab === 'curve' && (
        <div className="space-y-4 animate-in fade-in duration-200 text-left">
          <div className="p-4 rounded-2xl mat-surface border border-white/[0.08] space-y-1.5">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-cyan-400" />
              <h3 className="font-display font-bold text-sm text-[#E3E1E9]">
                Nonlinear Progression Engine Curve
              </h3>
            </div>
            <p className="text-xs text-[#99907C] font-body leading-relaxed">
              Configured dynamically in <code className="text-cyan-300 font-technical">progression.json</code> with formula <span className="font-technical text-[#E3E1E9]">XP = ⌊100 × L^1.25 + 25(L-1)⌋</span>.
            </p>
          </div>

          {/* Sample Thresholds Table */}
          <div className="p-3 rounded-2xl mat-surface border border-white/[0.08] space-y-2 font-technical text-xs">
            <span className="text-[10px] text-[#6B6A72] uppercase tracking-wider block">
              Level XP Thresholds Matrix
            </span>

            <div className="divide-y divide-white/5">
              {Object.entries(progressionConfig.xpCurve.sampleTiers).map(([lvlStr, xpVal]) => {
                const lvl = parseInt(lvlStr, 10);
                const isCurrent = user.level === lvl;
                return (
                  <div
                    key={lvlStr}
                    className={`py-2 px-1 flex items-center justify-between transition-colors ${
                      isCurrent ? 'bg-cyan-500/10 text-cyan-300 font-bold rounded' : 'text-[#99907C]'
                    }`}
                  >
                    <span>Level {lvl} → {lvl + 1}</span>
                    <span className="text-[#E3E1E9] font-bold tabular-nums">{xpVal.toLocaleString()} XP</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Unlocked Features Roadmap */}
          <div className="p-4 rounded-2xl mat-surface border border-white/[0.08] space-y-3 font-technical text-xs">
            <span className="text-[10px] text-[#6B6A72] uppercase tracking-wider block">
              Feature Unlock Progression
            </span>

            <div className="space-y-2">
              {progressionConfig.featureUnlocks.map(feat => {
                const isUnlocked = user.level >= feat.level;
                return (
                  <div
                    key={feat.featureId}
                    className={`p-2.5 rounded-xl border flex items-start gap-2.5 ${
                      isUnlocked
                        ? 'bg-cyan-500/10 border-cyan-400/30 text-[#E3E1E9]'
                        : 'bg-white/[0.02] border-[#292A2F] text-[#6B6A72]'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {isUnlocked ? (
                        <Unlock className="w-3.5 h-3.5 text-cyan-400" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-[#6B6A72]" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold font-display">{feat.title}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#1E1F25] border border-[#292A2F]">
                          Lv.{feat.level}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#99907C] mt-0.5">{feat.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
