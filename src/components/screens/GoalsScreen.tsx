import React, { useMemo, useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import {
  calculateGoalPacing,
  detectGoalConflicts,
  suggestSupportingQuests,
} from '../../logic/goalEngine';
import {
  ArrowLeft,
  Plus,
  Target,
  Sparkles,
  X,
  CheckCircle2,
  Circle,
  AlertTriangle,
  ListTree,
  CalendarClock,
  Pause,
  Play,
  Trash2,
  Lightbulb,
  Gauge,
} from 'lucide-react';

export const GoalsScreen: React.FC = () => {
  const {
    goals,
    addGoal,
    deleteGoal,
    advanceGoal,
    breakGoalIntoMilestones,
    updateGoalDetails,
    createSupportingTask,
    addExp,
    setActiveScreen,
    user,
  } = useSystem();

  const [showAddModal, setShowAddModal] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newTarget, setNewTarget] = useState(5);
  const [newCategory, setNewCategory] = useState('Personal Growth');
  const [newEndDate, setNewEndDate] = useState('');

  const todayStr = new Date().toISOString().split('T')[0];

  const activeGoals = goals.filter(g => !g.completed && !g.archivedAt);
  const doneGoals = goals.filter(g => g.completed || g.archivedAt);

  const totalCurrent = goals.reduce((s, g) => s + g.current, 0);
  const totalTarget = goals.reduce((s, g) => s + g.target, 0) || 1;
  const overallPercentage = Math.min(100, Math.round((totalCurrent / totalTarget) * 100));

  const conflicts = useMemo(() => detectGoalConflicts(goals, todayStr), [goals, todayStr]);
  const conflictGoalIds = useMemo(
    () => new Set(conflicts.map(c => c.goalId)),
    [conflicts]
  );

  const handleIncrementGoal = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    playSound.questComplete();
    advanceGoal(id, 1);
    addExp(30, 'discipline');
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    addGoal({
      title: newTitle.trim(),
      target: newTarget,
      category: newCategory,
      endDate: newEndDate || undefined,
    });

    setNewTitle('');
    setNewEndDate('');
    setShowAddModal(false);
    playSound.questComplete();
    addExp(20, 'discipline');
  };

  return (
    <div className="space-y-5 pb-24 px-4 pt-2 animate-sys-fade">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => {
            playSound.tap();
            setActiveScreen('home');
          }}
          className="flex items-center gap-1.5 text-[#99907C] hover:text-cyan-300 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="font-display font-bold text-lg text-slate-100">Goals</span>
        </button>

        <button
          onClick={() => {
            playSound.tap();
            setShowAddModal(true);
          }}
          className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 flex items-center justify-center hover:bg-cyan-500/30 transition-all cursor-pointer"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Overall Ring */}
      <div className="flex flex-col items-center py-1">
        <div className="relative w-32 h-32 flex items-center justify-center">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
            <path
              className="text-slate-800"
              strokeWidth="2.8"
              stroke="currentColor"
              fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            />
            <path
              className="text-cyan-400 transition-all duration-700 ease-out"
              strokeDasharray={`${overallPercentage}, 100`}
              strokeWidth="2.8"
              strokeLinecap="round"
              stroke="currentColor"
              fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-display font-bold text-slate-100 tabular-nums">
              {overallPercentage}%
            </span>
            <span className="text-[10px] font-technical text-[#99907C]">
              {activeGoals.length} active
            </span>
          </div>
        </div>
      </div>

      {/* Conflicts */}
      {conflicts.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-amber-950/20 border border-amber-500/30 space-y-1.5">
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[10px] font-technical font-bold text-amber-300 uppercase tracking-widest">
              Goal Conflicts
            </span>
          </div>
          {conflicts.slice(0, 3).map((c, i) => (
            <p key={i} className="text-[11px] text-amber-200/90 font-body leading-relaxed">
              · {c.message}
            </p>
          ))}
        </div>
      )}

      {/* Active Goals */}
      <div className="space-y-3">
        {activeGoals.length === 0 && (
          <div className="p-8 text-center rounded-2xl holo-card border border-slate-800">
            <Target className="w-8 h-8 text-slate-700 mx-auto mb-2" />
            <p className="text-xs text-[#99907C] font-body">
              No active goals. Set a long-term objective to generate milestones.
            </p>
          </div>
        )}

        {activeGoals.map(goal => {
          const pct = Math.min(100, Math.round((goal.current / goal.target) * 100));
          const pacing = calculateGoalPacing(goal, todayStr);
          const isExpanded = expandedId === goal.id;
          const hasConflict = conflictGoalIds.has(goal.id);
          const milestones = goal.milestones || [];
          const suggestions = suggestSupportingQuests(goal, pacing, user.level);

          const paceTone =
            pacing.status === 'ahead'
              ? 'text-emerald-300'
              : pacing.status === 'on_track'
              ? 'text-cyan-300'
              : pacing.status === 'behind'
              ? 'text-amber-300'
              : pacing.status === 'at_risk'
              ? 'text-rose-300'
              : 'text-[#99907C]';

          return (
            <div
              key={goal.id}
              className="rounded-2xl holo-card p-4 border border-slate-800 hover:border-cyan-500/40 transition-all space-y-2.5"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-2">
                <button
                  onClick={() => {
                    playSound.tap();
                    setExpandedId(isExpanded ? null : goal.id);
                  }}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-400 shrink-0">
                    <Target className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-100 truncate">{goal.title}</div>
                    <div className="text-[11px] text-[#99907C] font-medium">
                      {goal.category}
                      {goal.paused && <span className="ml-1 text-amber-400">· paused</span>}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-technical font-semibold text-cyan-300 tabular-nums">
                    {goal.current}/{goal.target}
                  </span>
                  {goal.current < goal.target && !goal.paused && (
                    <button
                      onClick={e => handleIncrementGoal(goal.id, e)}
                      className="p-1 rounded-lg bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/40 transition-all cursor-pointer"
                      title="Advance by 1 (+30 EXP)"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Progress bar */}
              <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                <div
                  className="h-full bg-cyan-400 rounded-full transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>

              {/* Pacing line */}
              <div className="flex items-center gap-1.5 font-technical text-[10px]">
                <Gauge className={`w-3 h-3 shrink-0 ${paceTone}`} />
                <span className={`${paceTone} truncate`}>{pacing.explanation}</span>
              </div>

              {hasConflict && (
                <p className="text-[10px] text-amber-300/80 font-technical">Competing with other goals</p>
              )}

              {/* Expanded detail */}
              {isExpanded && (
                <div className="pt-3 mt-1 border-t border-slate-800 space-y-3 animate-in fade-in">
                  {/* Milestones */}
                  {milestones.length === 0 ? (
                    <button
                      onClick={() => {
                        playSound.questComplete();
                        breakGoalIntoMilestones(goal.id);
                      }}
                      className="w-full py-2 rounded-xl bg-purple-950/40 border border-purple-500/40 text-purple-200 text-[11px] font-technical font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                    >
                      <ListTree className="w-3.5 h-3.5" />
                      BREAK INTO MILESTONES
                    </button>
                  ) : (
                    <div className="space-y-1.5">
                      <span className="text-[9px] font-technical text-[#99907C] uppercase tracking-wider block">
                        Milestone Plan
                      </span>
                      {milestones.map(m => (
                        <div key={m.id} className="flex items-center gap-2 text-[11px]">
                          {m.completed ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <Circle className="w-3.5 h-3.5 text-[#6B6A72] shrink-0" />
                          )}
                          <span
                            className={`flex-1 truncate ${
                              m.completed ? 'text-emerald-300/80 line-through' : 'text-slate-300'
                            }`}
                          >
                            {m.title}
                          </span>
                          <span className="text-[#99907C] font-technical tabular-nums">
                            {m.current}/{m.target}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Suggested supporting quests */}
                  <div className="space-y-1.5">
                    <span className="text-[9px] font-technical text-[#99907C] uppercase tracking-wider flex items-center gap-1">
                      <Lightbulb className="w-3 h-3" />
                      Suggested Next Steps
                    </span>
                    {suggestions.map((s, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          playSound.questComplete();
                          createSupportingTask(s);
                        }}
                        className="w-full text-left p-2.5 rounded-xl bg-cyan-950/30 border border-cyan-500/25 hover:border-cyan-400/50 transition-all cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-display font-bold text-cyan-200 truncate">
                            {s.title}
                          </span>
                          <span className="shrink-0 text-[9px] font-technical text-cyan-400 font-bold">
                            {s.exp} XP
                          </span>
                        </div>
                        <p className="text-[10px] text-[#99907C] font-body mt-1 leading-relaxed">
                          {s.description}
                        </p>
                      </button>
                    ))}
                  </div>

                  {/* Controls */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      onClick={() => updateGoalDetails(goal.id, { paused: !goal.paused })}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 text-[10px] font-technical flex items-center gap-1 cursor-pointer"
                    >
                      {goal.paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                      {goal.paused ? 'Resume' : 'Pause'}
                    </button>

                    <label className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 text-[10px] font-technical flex items-center gap-1 cursor-pointer">
                      <CalendarClock className="w-3 h-3" />
                      <input
                        type="date"
                        value={goal.endDate || ''}
                        onChange={e => updateGoalDetails(goal.id, { endDate: e.target.value })}
                        className="bg-transparent text-[10px] font-technical outline-none w-[92px]"
                      />
                    </label>

                    <button
                      onClick={() => {
                        playSound.tap();
                        updateGoalDetails(goal.id, { archivedAt: new Date().toISOString() });
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[#99907C] text-[10px] font-technical cursor-pointer"
                    >
                      Archive
                    </button>

                    <button
                      onClick={() => {
                        playSound.tap();
                        deleteGoal(goal.id);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-rose-900/50 text-rose-400 text-[10px] font-technical flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Completed */}
      {doneGoals.length > 0 && (
        <div className="space-y-2 pt-2">
          <span className="text-[10px] font-technical text-[#99907C] uppercase tracking-widest block">
            Completed · {doneGoals.length}
          </span>
          {doneGoals.map(g => (
            <div
              key={g.id}
              className="p-3 rounded-2xl holo-card border border-slate-800/60 flex items-center gap-2.5 opacity-70"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs text-slate-300 truncate flex-1">{g.title}</span>
              <span className="text-[10px] font-technical text-[#99907C] tabular-nums">
                {g.current}/{g.target}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Add Goal Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
          <div className="relative w-full max-w-sm rounded-3xl holo-card p-6 border border-cyan-500/30 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-cyan-400" />
                <h3 className="font-display font-bold text-lg text-slate-100">New Major Goal</h3>
              </div>
              <button onClick={() => setShowAddModal(false)} className="text-[#99907C] hover:text-slate-200 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddGoal} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Goal Vision</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Master Machine Learning Fundamentals"
                  value={newTitle}
                  onChange={e => setNewTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Target</label>
                  <input
                    type="number"
                    min="1"
                    max="999"
                    value={newTarget}
                    onChange={e => setNewTarget(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-technical text-slate-200 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Domain</label>
                  <select
                    value={newCategory}
                    onChange={e => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
                  >
                    <option value="Personal Growth">Personal Growth</option>
                    <option value="Education">Education</option>
                    <option value="Physical">Physical Fitness</option>
                    <option value="Career & Intellect">Career & Intellect</option>
                    <option value="Health">Health</option>
                    <option value="System">System</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Target Date <span className="text-[#99907C] font-normal">(optional)</span>
                </label>
                <input
                  type="date"
                  value={newEndDate}
                  onChange={e => setNewEndDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
                />
                <p className="text-[10px] text-[#99907C] mt-1">
                  Adding a date lets the System measure your pace honestly.
                </p>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-[#E3E1E9] font-display font-bold text-xs tracking-wider active:scale-98 transition-all cursor-pointer"
                >
                  Set Objective (+20 EXP)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};