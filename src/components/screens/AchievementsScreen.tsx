import React, { useMemo, useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import {
  AchievementRarity,
  evaluateAchievements,
  filterAchievements,
  getHighestRarity,
  RARITY_COLORS,
} from '../../logic/achievementEngine';
import { ArrowLeft, Trophy, Lock, EyeOff, Check, Filter } from 'lucide-react';

type FilterId = 'all' | 'unlocked' | 'locked' | AchievementRarity;

const FILTERS: { id: FilterId; label: string }[] = [
  { id: 'all', label: 'ALL' },
  { id: 'unlocked', label: 'EARNED' },
  { id: 'locked', label: 'LOCKED' },
  { id: 'Legendary', label: 'LEGENDARY' },
  { id: 'Epic', label: 'EPIC' },
  { id: 'Rare', label: 'RARE' },
];

export const AchievementsScreen: React.FC = () => {
  const system = useSystem();
  const { setActiveScreen } = system;
  const [filter, setFilter] = useState<FilterId>('all');

  const views = useMemo(() => {
    const ctx = {
      totalExp: system.user.totalExp || 0,
      level: system.user.level || 1,
      tasksCompleted: system.tasks.filter(t => t.completed).length,
      streak: system.categoryStreaks?.overall || 0,
      longestStreak: system.categoryStreaks?.longestOverall || 0,
      workouts: (system.workout.historyEntries || []).length,
      studyMinutes: system.study.minutesCompleted || 0,
      journalEntries: system.journal.length,
      pagesRead: system.reading.totalPages || 0,
      hydrationDays: (system.activityHistory || []).filter((h: any) => h.type === 'hydration').length,
      goalsCompleted: system.goals.filter(g => g.completed).length,
      dungeonsCleared: (system.dungeonGates || []).filter((g: any) => g.cleared).length,
      skillsUnlocked: Object.values(system.skillState.progress || {}).filter(
        (p: any) => p && p.level > 0
      ).length,
      skillMasteryCount: Object.values(system.skillState.progress || {}).filter((p: any) => p.level >= 8)
        .length,
      perfectWeek: false,
    };

    const unlockedIds = system.achievements.filter(a => a.unlocked).map(a => a.id);
    const unlockDates: Record<string, string> = {};
    system.achievements.forEach(a => {
      if (a.unlocked && a.unlockedAt) unlockDates[a.id] = a.unlockedAt;
    });

    return evaluateAchievements(ctx, unlockedIds, unlockDates);
  }, [
    system.user.totalExp,
    system.user.level,
    system.tasks,
    system.categoryStreaks,
    system.workout,
    system.study,
    system.journal,
    system.reading,
    system.activityHistory,
    system.goals,
    system.dungeonGates,
    system.skillState,
    system.achievements,
  ]);

  const unlockedCount = views.filter(v => v.unlocked).length;
  const highest = getHighestRarity(views);

  // Hidden achievements stay concealed until earned.
  const visible = views.filter(v => !v.hidden || v.unlocked);
  const filtered = filterAchievements(visible, filter);
  const hiddenRemaining = views.filter(v => v.hidden && !v.unlocked).length;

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
          Trophy Vault
        </span>
      </div>

      {/* Summary */}
      <div className="p-4 rounded-2xl mat-surface border border-cyan-400/20 animate-sys-cascade-1">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5 text-cyan-300" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="text-lg font-display font-bold text-[#E3E1E9] tabular-nums">
              {unlockedCount}
              <span className="text-sm text-[#6B6A72]">/{views.length}</span>
            </span>
            <p className="text-[10px] font-technical text-[#6B6A72]">Achievements earned</p>
          </div>
          {highest && (
            <span
              className={`px-2 py-1 rounded-lg border text-[9px] font-technical font-bold uppercase ${
                RARITY_COLORS[highest].text
              } ${RARITY_COLORS[highest].bg} ${RARITY_COLORS[highest].border}`}
            >
              {highest}
            </span>
          )}
        </div>

        <div className="w-full h-1.5 bg-white/[0.08] rounded-full overflow-hidden mt-3">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 to-amber-400 rounded-full transition-all duration-500"
            style={{ width: `${views.length ? (unlockedCount / views.length) * 100 : 0}%` }}
          />
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-1.5 animate-sys-cascade-2">
        <Filter className="w-3.5 h-3.5 text-[#6B6A72] shrink-0" />
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {FILTERS.map(f => (
            <button
              key={f.id}
              onClick={() => {
                playSound.tap();
                setFilter(f.id);
              }}
              className={`shrink-0 px-2.5 py-1.5 rounded-xl text-[10px] font-technical font-bold border transition-colors cursor-pointer ${
                filter === f.id
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40'
                  : 'mat-surface border-[#292A2F] text-[#99907C]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="space-y-2">
        {filtered.length === 0 && (
          <p className="text-[11px] text-[#6B6A72] font-technical text-center py-6">
            Nothing in this category yet.
          </p>
        )}

        {filtered.map(a => {
          const tone = RARITY_COLORS[a.rarity] || RARITY_COLORS.Common;

          return (
            <div
              key={a.id}
              className={`p-3 rounded-2xl border transition-all ${tone.bg} ${
                a.unlocked ? tone.border : 'border-[#292A2F]'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                    a.unlocked ? tone.border : 'border-[#292A2F] bg-[#0D0E13]'
                  }`}
                >
                  {a.unlocked ? (
                    <Check className={`w-4 h-4 ${tone.text}`} />
                  ) : (
                    <Lock className="w-4 h-4 text-[#6B6A72]" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-display font-bold text-[#E3E1E9] truncate">
                      {a.title}
                    </span>
                    <span className={`shrink-0 text-[9px] font-technical font-bold ${tone.text}`}>
                      {a.rarity.toUpperCase()}
                    </span>
                  </div>

                  <p className="text-[11px] text-[#99907C] font-body leading-relaxed">
                    {a.description}
                  </p>

                  {/* Progress */}
                  {!a.unlocked && (
                    <div className="space-y-1">
                      <div className="w-full h-1 bg-white/[0.08] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-slate-500 rounded-full transition-all duration-500"
                          style={{ width: `${a.percentage}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[9px] font-technical text-[#6B6A72]">
                        <span>
                          {a.current} / {a.threshold}
                        </span>
                        <span>+{a.expReward} XP</span>
                      </div>
                    </div>
                  )}

                  {a.unlocked && (
                    <div className="flex items-center justify-between text-[9px] font-technical">
                      <span className="text-emerald-400">Unlocked</span>
                      <span className="text-[#6B6A72]">
                        {a.unlockedAt ? `${a.unlockedAt} · ` : ''}+{a.expReward} XP
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {hiddenRemaining > 0 && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-900/50 border border-[#292A2F]">
          <EyeOff className="w-3.5 h-3.5 text-[#6B6A72] shrink-0" />
          <p className="text-[10px] text-[#6B6A72] font-technical">
            {hiddenRemaining} hidden achievement{hiddenRemaining === 1 ? '' : 's'} remain concealed.
          </p>
        </div>
      )}
    </div>
  );
};