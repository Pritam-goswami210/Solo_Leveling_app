import React, { useMemo, useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import { SkillTreeId } from '../../types/skills';
import {
  ArrowLeft,
  Dumbbell,
  Wind,
  Swords,
  BookOpen,
  Brain,
  Lightbulb,
  Target,
  Zap,
  MessageSquare,
  Flame,
  HeartPulse,
  ShieldCheck,
  Lock,
  Check,
  Sparkles,
  RotateCcw,
  Info,
} from 'lucide-react';

const SKILL_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Dumbbell,
  Wind,
  Swords,
  BookOpen,
  Brain,
  Lightbulb,
  Target,
  Zap,
  MessageSquare,
  Flame,
  HeartPulse,
  ShieldCheck,
};

export const SkillsScreen: React.FC = () => {
  const { skillState, skillTrees, unlockSkill, respecSkills, setActiveScreen } = useSystem();
  const [activeTree, setActiveTree] = useState<SkillTreeId | 'all'>('all');
  const [notice, setNotice] = useState<string | null>(null);

  const visibleTrees = useMemo(
    () => (activeTree === 'all' ? skillTrees : skillTrees.filter(t => t.tree.id === activeTree)),
    [skillTrees, activeTree]
  );

  const handleUnlock = (skillId: string) => {
    const result = unlockSkill(skillId);
    setNotice(result.message);
    if (!result.success) playSound.tap();
  };

  const handleRespec = () => {
    const result = respecSkills();
    setNotice(result.message);
  };

  const totalUnlocked = skillTrees.reduce((sum, t) => sum + t.unlockedCount, 0);
  const totalNodes = skillTrees.reduce((sum, t) => sum + t.totalCount, 0);

  return (
    <div className="space-y-4 pb-28 px-4 pt-2 animate-sys-fade">
      {/* Header */}
      <div className="flex items-center justify-between animate-sys-cascade-1">
        <button
          onClick={() => {
            playSound.tap();
            setActiveScreen('progression');
          }}
          className="flex items-center gap-1.5 text-xs text-[#99907C] hover:text-[#E3E1E9] font-technical transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#6B6A72]" />
          <span>Progression</span>
        </button>
        <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest">
          Skill Matrix
        </span>
      </div>

      {/* Title + Points */}
      <div className="space-y-2 animate-sys-cascade-1">
        <div className="flex items-end justify-between">
          <h1 className="text-2xl font-display font-bold text-[#E3E1E9]">Skills</h1>
          <div className="text-right">
            <span className="block text-lg font-display font-bold text-cyan-300 tabular-nums">
              {skillState.unspentPoints}
            </span>
            <span className="block text-[9px] font-technical text-[#6B6A72] uppercase">
              Points Available
            </span>
          </div>
        </div>
        <p className="text-xs text-[#99907C] font-body leading-relaxed">
          {totalUnlocked} of {totalNodes} skills opened. Skill levels rise from activity you actually log
          in this app. These are game progression values, not measurements of real-world ability.
        </p>
      </div>

      {/* Info strip */}
      <div className="flex items-start gap-2 p-3 rounded-xl mat-surface border border-cyan-400/20 animate-sys-cascade-2">
        <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
        <p className="text-[11px] text-[#99907C] font-body leading-relaxed">
          You gain 1 skill point each time you level up. A locked skill earns no XP until you spend a
          point to open it.
        </p>
      </div>

      {/* Tree filter tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-4 px-4 animate-sys-cascade-2">
        <button
          onClick={() => {
            playSound.tap();
            setActiveTree('all');
          }}
          className={`shrink-0 px-3 py-1.5 rounded-xl text-[10px] font-technical font-bold border transition-colors cursor-pointer ${
            activeTree === 'all'
              ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40'
              : 'mat-surface border-[#292A2F] text-[#99907C]'
          }`}
        >
          ALL
        </button>
        {skillTrees.map(t => (
          <button
            key={t.tree.id}
            onClick={() => {
              playSound.tap();
              setActiveTree(t.tree.id);
            }}
            className={`shrink-0 px-3 py-1.5 rounded-xl text-[10px] font-technical font-bold border transition-colors cursor-pointer ${
              activeTree === t.tree.id
                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40'
                : 'mat-surface border-[#292A2F] text-[#99907C]'
            }`}
          >
            {t.tree.name.toUpperCase()}
            <span className="ml-1 opacity-60">
              {t.unlockedCount}/{t.totalCount}
            </span>
          </button>
        ))}
      </div>

      {notice && (
        <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-400/30 text-[11px] text-cyan-200 font-technical">
          {notice}
        </div>
      )}

      {/* Trees */}
      {visibleTrees.map(summary => (
        <div key={summary.tree.id} className="space-y-2">
          <div className="flex items-center gap-2 pt-1">
            <span
              className={`w-1.5 h-1.5 rounded-full ${summary.tree.barColor}`}
              aria-hidden="true"
            />
            <h2 className="text-sm font-display font-bold text-[#E3E1E9]">{summary.tree.name}</h2>
            <span className="text-[10px] font-technical text-[#6B6A72]">
              {summary.tree.subtitle} · avg Lv.{summary.averageLevel}
            </span>
          </div>

          {summary.nodes.map(node => {
            const Icon = SKILL_ICONS[node.icon] || Sparkles;

            return (
              <div
                key={node.id}
                className={`p-3 rounded-2xl border transition-all ${
                  node.isUnlocked
                    ? 'mat-surface border-[#292A2F]'
                    : node.canUnlock
                    ? 'mat-surface border-cyan-400/40'
                    : 'mat-surface border-[#292A2F] opacity-70'
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Icon */}
                  <div
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                      node.isUnlocked
                        ? node.isMaxed
                          ? 'bg-amber-500/15 border-amber-400/40'
                          : 'bg-cyan-500/15 border-cyan-400/30'
                        : 'bg-[#0D0E13] border-[#292A2F]'
                    }`}
                  >
                    {node.isUnlocked ? (
                      <Icon className="w-4 h-4 text-cyan-300" />
                    ) : (
                      <Lock className="w-4 h-4 text-[#6B6A72]" />
                    )}
                  </div>

                  {/* Body */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-display font-bold text-[#E3E1E9] truncate">
                        {node.name}
                      </h3>
                      <span
                        className={`shrink-0 text-[10px] font-technical font-bold tabular-nums ${
                          node.isMaxed ? 'text-amber-300' : node.isUnlocked ? 'text-cyan-300' : 'text-[#6B6A72]'
                        }`}
                      >
                        {node.isUnlocked ? `Lv.${node.level}/${node.maxLevel}` : 'LOCKED'}
                      </span>
                    </div>

                    <p className="text-[11px] text-[#99907C] font-body leading-relaxed">
                      {node.description}
                    </p>

                    {/* Level / unlock state */}
                    {node.isUnlocked ? (
                      <div className="space-y-1">
                        <div className="w-full h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              node.isMaxed ? 'bg-amber-400' : node.tree === 'body' ? 'bg-rose-500' : node.tree === 'mind' ? 'bg-blue-500' : node.tree === 'craft' ? 'bg-cyan-500' : 'bg-amber-500'
                            }`}
                            style={{ width: `${node.progressPercentage}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[9px] font-technical text-[#6B6A72]">
                          <span>
                            {node.isMaxed
                              ? 'MASTERED'
                              : `${node.xp} / ${node.xpPerLevel} XP to Lv.${node.level + 1}`}
                          </span>
                          {node.isMaxed && (
                            <span className="text-amber-300 font-bold flex items-center gap-0.5">
                              <Check className="w-2.5 h-2.5" /> MAX
                            </span>
                          )}
                        </div>
                        {node.levelEffects[node.level - 1] && (
                          <p className="text-[10px] text-cyan-300/80 font-technical">
                            {node.levelEffects[node.level - 1]}
                          </p>
                        )}
                      </div>
                    ) : node.canUnlock ? (
                      <button
                        onClick={() => handleUnlock(node.id)}
                        className="w-full py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-300 text-[11px] font-display font-bold transition-all cursor-pointer"
                      >
                        UNLOCK · 1 POINT
                      </button>
                    ) : (
                      <div className="space-y-0.5">
                        {node.blockedBy.map(req => {
                          const label = req.skillId.startsWith('player-level-')
                            ? `Requires Player Lv.${req.requiredLevel}`
                            : `Requires ${
                                skillTrees
                                  .flatMap(t => t.nodes)
                                  .find(n => n.id === req.skillId)?.name || req.skillId
                              } Lv.${req.requiredLevel} (have Lv.${req.currentLevel})`;
                          return (
                            <p key={req.skillId} className="text-[10px] text-[#6B6A72] font-technical">
                              {label}
                            </p>
                          );
                        })}
                        {skillState.unspentPoints <= 0 && node.blockedBy.length === 0 && (
                          <p className="text-[10px] text-[#6B6A72] font-technical">
                            No skill points available yet
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ))}

      {/* Respec */}
      <div className="pt-2">
        <button
          onClick={handleRespec}
          disabled={totalUnlocked === 0}
          className={`w-full py-2.5 rounded-xl text-[11px] font-technical font-bold border transition-all flex items-center justify-center gap-2 cursor-pointer ${
            totalUnlocked === 0
              ? 'border-[#292A2F] text-[#6B6A72] cursor-not-allowed'
              : 'border-amber-500/40 text-amber-300 bg-amber-500/10'
          }`}
        >
          <RotateCcw className="w-3 h-3" />
          RESPEC ALL SKILLS
        </button>
        <p className="text-[10px] text-[#6B6A72] font-technical text-center mt-1.5">
          Refunds every point you have ever earned, including {skillState.totalPointsEarned} lifetime
          points. Skill levels reset to zero.
        </p>
      </div>
    </div>
  );
};