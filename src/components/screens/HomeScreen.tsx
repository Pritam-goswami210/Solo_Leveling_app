import React from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import { getAvatarImage } from '../../utils/avatar';
import {
  Check,
  ChevronRight,
  Sparkles,
  Flame,
  Plus,
  Bolt,
  Swords,
  Shield,
  Droplets,
  Moon,
  AlertTriangle,
  Activity,
  Award,
} from 'lucide-react';

/**
 * SCREEN — SYSTEM GATE (Hunter Dashboard)
 * Reference: stitch_the_system_gamified_productivity / hunter_dashboard
 */
export const HomeScreen: React.FC = () => {
  const {
    user,
    tasks,
    habits,
    workout,
    systemQuests,
    progressionMetrics,
    categoryStreaks,
    water,
    sleep,
    setActiveScreen,
    toggleTask,
    toggleHabit,
    addTask,
    toggleSystemQuest,
    addWater,
  } = useSystem();

  const currentAvatarSrc = getAvatarImage(user.activeAvatarStageId, user);

  const userGoals = (user.goals || ['Fitness', 'Discipline']).map(g => g.toLowerCase());
  const hasFitnessGoal = userGoals.some(g => g.includes('fit') || g.includes('strength') || g.includes('health'));
  const hasStudyGoal = userGoals.some(g => g.includes('study') || g.includes('focus') || g.includes('intellect'));
  const hasProductivityGoal = userGoals.some(g => g.includes('produc') || g.includes('discipline') || g.includes('task'));

  interface TrialItem {
    id: string;
    title: string;
    category: string;
    type: 'task' | 'habit' | 'quest' | 'workout';
    completed: boolean;
    exp: number;
    attribute: string;
    time: string;
    priorityWeight: number;
  }

  const rawTrials: TrialItem[] = [];

  const timeOfDay = (): string => {
    const h = new Date().getHours();
    if (h < 12) return 'MORNING';
    if (h < 17) return 'AFTERNOON';
    return 'EVENING';
  };
  const nowClock = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  tasks.forEach(t => {
    let weight = 10;
    const catLower = (t.category || '').toLowerCase();
    if (hasFitnessGoal && (catLower.includes('health') || catLower.includes('fit'))) weight += 20;
    if (hasStudyGoal && (catLower.includes('learn') || catLower.includes('study'))) weight += 20;
    if (hasProductivityGoal && (catLower.includes('work') || catLower.includes('personal'))) weight += 15;
    if (t.priority === 'High' || t.priority === 'Elite') weight += 10;
    rawTrials.push({
      id: t.id,
      title: t.title,
      category: t.category,
      type: 'task',
      completed: t.completed,
      exp: t.exp,
      attribute: t.attribute || 'discipline',
      time: nowClock,
      priorityWeight: weight,
    });
  });

  if (!workout.todayCompleted) {
    rawTrials.push({
      id: 'today-workout',
      title: workout.sessionTitle || 'Full Body Conditioning Workout',
      category: 'Fitness',
      type: 'workout',
      completed: false,
      exp: workout.expReward || 100,
      attribute: 'strength',
      time: nowClock,
      priorityWeight: hasFitnessGoal ? 50 : 20,
    });
  }

  habits.forEach(h => {
    rawTrials.push({
      id: h.id,
      title: h.title,
      category: 'Habit Routine',
      type: 'habit',
      completed: h.completedToday,
      exp: h.expReward || 15,
      attribute: h.attribute || 'discipline',
      time: nowClock,
      priorityWeight: 15 + (hasProductivityGoal ? 15 : 0),
    });
  });

  systemQuests
    .filter(q => q.questType === 'daily')
    .forEach(q => {
      rawTrials.push({
        id: q.id,
        title: q.title,
        category: 'System Mandate',
        type: 'quest',
        completed: q.completed,
        exp: q.expBreakdown?.totalExp || 50,
        attribute: q.statReward || 'discipline',
        time: nowClock,
        priorityWeight: 30,
      });
    });

  rawTrials.sort((a, b) => b.priorityWeight - a.priorityWeight);

  // Reference shows a 5-trial log with the leading entries surfaced
  const visibleTrials = rawTrials.slice(0, 5);
  const concludedCount = rawTrials.filter(t => t.completed).length;

  const xpLeft = Math.max(0, user.maxExp - user.currentExp);
  const tierTarget = progressionMetrics?.rank?.rankTitle || 'C-RANK';
  const rankLetter = progressionMetrics?.rank?.rankLetter || 'E';
  const overallStreak = categoryStreaks?.overall || workout.streakDays || 0;
  const hydrationRatio = water.targetMl > 0 ? water.currentMl / water.targetMl : 0;
  const restHours = sleep.loggedHours || 0;
  const pendingTrials = Math.max(0, rawTrials.length - concludedCount);
  const allTrialsConcluded = pendingTrials === 0;

  const accentForCategory = (category: string): { rail: string; text: string } => {
    const c = (category || '').toLowerCase();
    if (c.includes('fit') || c.includes('health')) return { rail: 'bg-[#FFB4AB]', text: 'text-[#FFB4AB]' };
    if (c.includes('learn') || c.includes('stud') || c.includes('read'))
      return { rail: 'bg-[#E3C46B]', text: 'text-[#E3C46B]' };
    if (c.includes('work') || c.includes('dev')) return { rail: 'bg-[#3BBFFA]', text: 'text-[#3BBFFA]' };
    if (c.includes('system') || c.includes('mandate')) return { rail: 'bg-[#E3E1E9]', text: 'text-[#E3E1E9]' };
    return { rail: 'bg-[#8B5CF6]', text: 'text-[#A78BFA]' };
  };

  const ATTR_SHORT: Record<string, string> = {
    strength: 'STR',
    agility: 'AGI',
    vitality: 'VIT',
    discipline: 'DIS',
    intelligence: 'INT',
    focus: 'FOC',
  };

  const handleTrialTap = (item: TrialItem) => {
    playSound.tap();
    if (item.type === 'task') toggleTask(item.id);
    else if (item.type === 'habit') toggleHabit(item.id);
    else if (item.type === 'workout') setActiveScreen('workout');
    else toggleSystemQuest(item.id);
  };

  return (
    <div className="w-full px-4 pt-2 pb-6 flex flex-col gap-4 text-left animate-sys-fade select-none max-w-md mx-auto">
      {/* ---------- SACRED EMBLEM & TITLE BANNER ---------- */}
      <div className="relative flex items-center justify-between p-4 rounded-xl bg-[#1A1B21] shadow-[0_0_24px_rgba(212,175,55,0.08)] overflow-hidden">
        {/* Hex sigil watermark */}
        <div className="absolute -right-6 -bottom-6 w-32 h-32 opacity-10 pointer-events-none">
          <svg className="w-full h-full text-[#F2CA50]" fill="currentColor" viewBox="0 0 100 100">
            <polygon fill="none" points="50,5 95,50 50,95 5,50" stroke="currentColor" strokeWidth="2" />
            <circle cx="50" cy="50" fill="none" r="28" stroke="currentColor" strokeWidth="1.5" />
            <line stroke="currentColor" strokeWidth="1.5" x1="20" x2="80" y1="20" y2="80" />
            <line stroke="currentColor" strokeWidth="1.5" x1="80" x2="20" y1="20" y2="80" />
          </svg>
        </div>

        <div className="flex items-center gap-3 z-10 min-w-0">
          <div className="w-12 h-14 shrink-0 p-[1.5px] bg-[#D4AF37]/40 hex-clip">
            <img
              src={currentAvatarSrc}
              alt={user.name}
              className="w-full h-full object-cover object-top hex-clip"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1 mb-1">
              <Award className="w-[15px] h-[15px] text-[#F2CA50]" />
              <span className="sys-tag tracking-[0.15em]">Rank Authorization</span>
            </div>
            <div className="flex items-baseline gap-1.5 min-w-0">
              <h2 className="font-display text-lg font-bold tracking-[0.1em] text-[#F2CA50] truncate">
                {user.name.toUpperCase()}
              </h2>
              <span className="sys-tag truncate">/ {user.title.toUpperCase()}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end z-10 shrink-0">
          <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#34343A] shadow-[inset_0_0_10px_rgba(212,175,55,0.15)]">
            <span className="sys-tag sys-tag-primary font-bold">LV. {String(user.level).padStart(2, '0')}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#F2CA50] animate-pulse" />
          </div>
          <span className="sys-tag secondary tracking-[0.15em] font-semibold mt-1">[{rankLetter}-RANK]</span>
        </div>
      </div>

      {/* ---------- EXP BAR & STAT ACCUMULATION ---------- */}
      <div className="p-4 rounded-xl bg-[#1E1F25] space-y-2 relative overflow-hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <Bolt className="w-4 h-4 text-[#F2CA50]" />
            <span className="sys-tag text-on-surface tracking-wider font-semibold">Capacity Resonance</span>
          </div>
          <span className="sys-tag sys-tag-primary font-bold">
            {user.currentExp.toLocaleString()} / {user.maxExp.toLocaleString()} EXP{' '}
            <span className="text-outline font-normal">({progressionMetrics?.progressPercentage ?? 0}%)</span>
          </span>
        </div>

        <div className="w-full h-3 bg-[#0D0E13] rounded-full p-0.5 flex items-center overflow-hidden shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#8C7323] via-[#D4AF37] to-[#F2CA50] transition-all duration-700 shadow-[0_0_10px_rgba(212,175,55,0.5)]"
            style={{ width: `${Math.min(100, progressionMetrics?.progressPercentage ?? 0)}%` }}
          />
        </div>

        <div className="flex justify-between items-center pt-0.5">
          <span className="sys-tag">Tier to Advancement: {tierTarget.toUpperCase()}</span>
          <span className="sys-tag text-[#F2CA50] font-medium">{xpLeft.toLocaleString()} EXP Remaining</span>
        </div>
      </div>

      {/* ---------- HOLOGRAPHIC SYSTEM NOTICE ---------- */}
      {!allTrialsConcluded && (
        <div className="relative p-4 rounded-xl bg-[#292A2F] shadow-[0_0_18px_rgba(0,0,0,0.6)] overflow-hidden">
          {/* Gold vertex dots at each corner */}
          <span className="absolute top-1.5 left-1.5 w-2 h-2 bg-[#F2CA50]" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#F2CA50]" />
          <span className="absolute bottom-1.5 left-1.5 w-2 h-2 bg-[#F2CA50]" />
          <span className="absolute bottom-1.5 right-1.5 w-2 h-2 bg-[#F2CA50]" />

          <div className="flex items-start gap-2 relative z-10">
            <div className="w-7 h-7 rounded-lg bg-[#0D0E13] flex items-center justify-center shrink-0 shadow-[0_0_8px_rgba(212,175,55,0.2)]">
              <AlertTriangle className="w-4 h-4 text-[#F2CA50] animate-pulse" />
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5">
                <span className="sys-tag sys-tag-primary tracking-[0.15em]">[SYSTEM MANDATE]</span>
                <span className="sys-tag text-[10px]">{timeOfDay()} PHASE</span>
              </div>
              <p className="text-[13px] leading-snug text-on-surface">
                The System acknowledges your discipline. Complete{' '}
                <strong className="text-[#F2CA50] font-bold">{pendingTrials} more daily trial{pendingTrials === 1 ? '' : 's'}</strong> before the
                day resets to preserve your rank.
              </p>
            </div>
          </div>
        </div>
      )}
      {allTrialsConcluded && (
        <div className="relative p-4 rounded-xl bg-[#1A1B21] border border-[#4D4635] shadow-[0_0_18px_rgba(212,175,55,0.12)] overflow-hidden">
          <span className="absolute top-1.5 left-1.5 w-2 h-2 bg-[#F2CA50]" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#F2CA50]" />
          <div className="flex items-center gap-2 relative z-10">
            <div className="w-7 h-7 rounded-lg bg-[#0D0E13] flex items-center justify-center shrink-0 shadow-[0_0_8px_rgba(212,175,55,0.2)]">
              <Check className="w-4 h-4 text-[#F2CA50]" strokeWidth={3} />
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5">
                <span className="sys-tag sys-tag-primary tracking-[0.15em]">[SYSTEM MANDATE]</span>
                <span className="sys-tag text-[10px]">ALL TRIALS CONCLUDED</span>
              </div>
              <p className="text-[13px] leading-snug text-on-surface">
                All daily trials resolved. Your rank is preserved for this cycle.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ---------- TRIALS & QUESTS LOG ---------- */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Swords className="w-4 h-4 text-[#F2CA50]" />
            <h3 className="font-display text-base tracking-[0.1em] text-on-surface">Today's Trials</h3>
          </div>
          <button
            onClick={() => {
              playSound.tap();
              setActiveScreen('quests');
            }}
            className="px-2 py-0.5 rounded bg-[#292A2F] sys-tag sys-tag-primary font-bold shadow-sm cursor-pointer hover:bg-[#34343A]"
          >
            {concludedCount} / {rawTrials.length} CONCLUDED
          </button>
        </div>

        {visibleTrials.length === 0 ? (
          /* NO ACTIVE TRIALS */
          <div className="p-6 text-center rounded-xl bg-[#1A1B21] border border-[#4D4635] flex flex-col gap-3 items-center">
            <div className="w-12 h-12 rounded-lg bg-[#0D0E13] border border-[#4D4635] flex items-center justify-center">
              <Activity className="w-6 h-6 text-[#F2CA50] animate-pulse" />
            </div>
            <div className="space-y-1">
              <span className="sys-tag sys-tag-primary font-bold block">SYSTEM STATUS</span>
              <h3 className="font-display text-base text-on-surface">NO ACTIVE TRIALS</h3>
              <p className="text-xs text-outline font-technical">Forge a new objective to continue your progression.</p>
            </div>
            <div className="flex gap-2 w-full">
              <button
                onClick={() => {
                  playSound.tap();
                  addTask({
                    title: 'New Directive Objective',
                    category: 'Personal',
                    priority: 'High',
                    exp: 30,
                    attribute: 'discipline',
                  });
                }}
                className="flex-1 py-2.5 rounded-lg bg-[#D4AF37] hover:bg-[#F2CA50] text-[#3C2F00] font-technical text-[11px] font-bold uppercase tracking-widest flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Trial</span>
              </button>
              <button
                onClick={() => {
                  playSound.tap();
                  setActiveScreen('quests');
                }}
                className="flex-1 py-2.5 rounded-lg bg-[#1A1B21] border border-[#4D4635] hover:border-[#8C7323] text-[#F2CA50] font-technical text-[11px] font-bold uppercase tracking-widest flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Swords className="w-3.5 h-3.5" />
                <span>Quest Log</span>
              </button>
            </div>
          </div>
        ) : (
          visibleTrials.map((item, index) => {
            const accent = accentForCategory(item.category);
            const shortAttr = ATTR_SHORT[item.attribute] || 'DIS';

            return (
              <div
                key={`${item.type}-${item.id}`}
                className={`relative rounded-xl p-4 transition-all duration-300 overflow-hidden ${
                  item.completed
                    ? 'bg-[#1A1B21] opacity-75'
                    : 'bg-[#1E1F25] hover:bg-[#292A2F] shadow-md active:scale-[0.995]'
                }`}
                onClick={() => handleTrialTap(item)}
              >
                {/* Category affinity rail */}
                <span className={`absolute left-0 top-0 bottom-0 w-1.5 ${accent.rail} opacity-80`} />

                <div className="flex items-start justify-between gap-2 pl-2">
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <div
                      className={`w-6 h-6 rounded-md shrink-0 mt-0.5 flex items-center justify-center ${
                        item.completed
                          ? 'bg-[#D4AF37] text-[#3C2F00] shadow-[0_0_8px_rgba(212,175,55,0.4)]'
                          : 'bg-[#292A2F] text-[#E3C46B]'
                      }`}
                    >
                      {item.completed ? (
                        <Check className="w-4 h-4" strokeWidth={3} />
                      ) : (
                        <span className="font-technical text-[10px] font-bold">{index + 1}</span>
                      )}
                    </div>

                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`sys-tag font-semibold ${accent.text}`}>{item.category.toUpperCase()}</span>
                        <span className="sys-tag">{item.time}</span>
                      </div>
                      <h4
                        className={`text-[15px] leading-snug mt-0.5 truncate font-body ${
                          item.completed
                            ? 'text-[#D0C5AF] line-through decoration-[#F2CA50] decoration-2 font-medium'
                            : 'text-on-surface font-semibold'
                        }`}
                      >
                        {item.title}
                      </h4>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="sys-tag text-[#F2CA50] font-semibold">+{item.exp} EXP</span>
                        <span className="w-1 h-1 rounded-full bg-outline" />
                        <span className="sys-tag text-[#93D7FF] font-semibold">+1 {shortAttr}</span>
                      </div>
                    </div>
                  </div>

                  {!item.completed && (
                    <span className="sys-tag text-[#8C7323] font-bold shrink-0 pt-1">ACTIVE</span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ---------- ATTRIBUTE VITALS & GAUGES ---------- */}
      <div className="grid grid-cols-3 gap-2">
        {/* Discipline streak */}
        <div className="p-3 rounded-xl bg-[#1E1F25] flex flex-col justify-between shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-outline">
            <span className="sys-tag font-semibold">Discipline</span>
            <Flame className="w-4 h-4 text-[#F2CA50] animate-pulse" />
          </div>
          <div className="mt-2">
            <div className="font-technical text-[22px] leading-none font-bold text-[#F2CA50]">{overallStreak}</div>
            <span className="sys-tag">Day Streak</span>
          </div>
        </div>

        {/* Hydration */}
        <div className="p-3 rounded-xl bg-[#1E1F25] flex flex-col justify-between shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-outline">
            <span className="sys-tag font-semibold">Hydration</span>
            <Droplets className="w-4 h-4 text-[#93D7FF]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <div className="font-technical text-[22px] leading-none font-bold text-[#93D7FF]">
              {(water.currentMl / 1000).toFixed(1)}
              <span className="text-[14px] text-outline font-normal">/{(water.targetMl / 1000).toFixed(1)}L</span>
            </div>
          </div>
          <div className="w-full bg-[#0D0E13] h-1.5 rounded-full mt-1 overflow-hidden">
            <div
              className="bg-[#3BBFFA] h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, hydrationRatio * 100)}%` }}
            />
          </div>
          <div className="flex gap-1 mt-1.5 justify-center">
            <button
              onClick={() => {
                playSound.tap();
                const addMl = 250;
                addWater(addMl);
              }}
              className="flex-1 py-1.5 rounded-lg bg-[#0D0E13] border border-[#3BBFFA]/30 text-[#93D7FF] font-technical text-[10px] font-bold uppercase tracking-wider hover:bg-[#3BBFFA]/10 active:scale-95 transition-all cursor-pointer"
            >
              +250 mL
            </button>
            <button
              onClick={() => {
                playSound.tap();
                addWater(500);
              }}
              className="flex-1 py-1.5 rounded-lg bg-[#3BBFFA]/10 border border-[#3BBFFA]/40 text-[#93D7FF] font-technical text-[10px] font-bold uppercase tracking-wider hover:bg-[#3BBFFA]/20 active:scale-95 transition-all cursor-pointer"
            >
              +500 mL
            </button>
          </div>
        </div>

        {/* Recovery */}
        <div className="p-3 rounded-xl bg-[#1E1F25] flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between text-outline">
            <span className="sys-tag font-semibold">Rest</span>
            <Moon className="w-4 h-4 text-[#E3C46B]" />
          </div>
          <div className="mt-2">
            <div className="font-technical text-[22px] leading-none font-bold text-[#E3C46B]">
              {restHours.toFixed(1)}
              <span className="text-[14px] text-outline font-normal">h</span>
            </div>
            <span className="sys-tag text-[#F2CA50] font-medium">
              {restHours >= sleep.targetHours - 1 ? 'OPTIMAL REST' : 'SUBOPTIMAL'}
            </span>
          </div>
        </div>
      </div>

      {/* ---------- SACRED GLYPH DIVIDER ---------- */}
      <div className="relative py-2 flex items-center justify-center">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full h-px bg-[#34343A]" />
        </div>
        <div className="relative px-2 bg-[#121318] flex items-center gap-1.5">
          <span className="sys-tag text-[#F2CA50] tracking-[0.15em]">System Running at Peak Resonance</span>
          <span className="w-1.5 h-1.5 rounded-full bg-[#F2CA50] shadow-[0_0_8px_rgba(242,202,80,0.8)] animate-pulse" />
        </div>
      </div>
    </div>
  );
};