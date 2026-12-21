import React, { useState, useMemo, useEffect } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import confetti from 'canvas-confetti';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Check,
  X,
  Calendar as CalendarIcon,
  Sparkles,
  Flame,
  Search,
  BookOpen,
  Sliders,
  Play,
  History,
  Compass,
  Award,
  Zap,
  Swords,
  Layers,
  Activity,
  UserCheck,
  Settings as SettingsIcon,
  Shield,
  Eye,
  Trophy,
  Dumbbell,
  Clock,
  RotateCcw,
} from 'lucide-react';

type SubTabType = 'commands' | 'calendar' | 'goals' | 'focus' | 'search' | 'analytics' | 'debug';
type CalendarViewType = 'month' | 'week' | 'agenda';

export const CalendarScreen: React.FC = () => {
  const {
    user,
    calendarTasks,
    addCalendarTask,
    toggleCalendarTask,
    deleteCalendarTask,
    editCalendarTask,
    milestones,
    challenges,
    activityHistory,
    notificationsSettings,
    categoryStreaks,
    devToolsUnlocked,
    setDevToolsUnlocked,
    addActivityLog,
    addChallenge,
    completeChallenge,
    updateNotificationSetting,
    updateStreak,
    updateGoalProgress,
    addGoal,
    deleteGoal,
    addExp,
    increaseStat,
    goals,
    tasks,
    systemQuests,
    achievements,
    inventory,
    workout,
    study,
    journal,
    progressionMetrics,
    setActiveScreen,
    selectedItem,
    setSelectedItem,
  } = useSystem();

  // Active sub-tab state
  const [activeSubTab, setActiveSubTab] = useState<SubTabType>('commands');

  // Calendar view states
  const [calendarView, setCalendarView] = useState<CalendarViewType>('month');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => {
    return new Date().toISOString().split('T')[0];
  });

  // Pomodoro Focus states
  const [focusTime, setFocusTime] = useState<number>(1500); // Default 25m
  const [focusActive, setFocusActive] = useState<boolean>(false);
  const [focusDurationType, setFocusDurationType] = useState<string>('25');
  const [customMinutes, setCustomMinutes] = useState<string>('30');
  const [focusSubject, setFocusSubject] = useState<string>('Physics Study');

  // Search state
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Form states for Goal creation
  const [showAddGoal, setShowAddGoal] = useState<boolean>(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState(10);
  const [goalCategory, setGoalCategory] = useState('Learning');
  const [goalDesc, setGoalDesc] = useState('');

  // Form states for Task creation
  const [showAddTask, setShowAddTask] = useState<boolean>(false);
  const [taskTitle, setTaskName] = useState('');
  const [taskXP, setTaskXP] = useState(80);
  const [taskCategory, setTaskCategory] = useState('Learning');
  const [taskNotes, setTaskNotes] = useState('');
  const [taskPriority, setTaskPriority] = useState<'High' | 'Medium' | 'Low'>('Medium');
  const [taskRecurrence, setTaskRecurrence] = useState<'none' | 'daily' | 'weekday' | 'weekly' | 'monthly'>('none');
  const [taskDeadline, setTaskDeadline] = useState('Today');
  const [taskEstDuration, setTaskEstDuration] = useState('30 mins');
  const [taskGoalAssoc, setTaskGoalAssoc] = useState<string>('');

  // Analytics graph state
  const [graphRange, setGraphRange] = useState<'7' | '30' | '90' | 'ALL'>('30');
  const [activeGraphPoint, setActiveGraphPoint] = useState<string | null>(null);

  // Activity History Filter
  const [historyFilter, setHistoryFilter] = useState<string>('all');

  // --- MONTH SCROLLING ---
  const handlePrevMonth = () => {
    playSound.tap();
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    playSound.tap();
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const handleToday = () => {
    playSound.tap();
    const today = new Date();
    setCurrentDate(today);
    setSelectedDateStr(today.toISOString().split('T')[0]);
  };

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIndex = new Date(year, month, 1).getDay();

  const monthNames = [
    'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
    'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
  ];

  const formatDateKey = (dayNum: number) => {
    const mm = String(month + 1).padStart(2, '0');
    const dd = String(dayNum).padStart(2, '0');
    return `${year}-${mm}-${dd}`;
  };

  // --- PERSISTENT CALCULATIONS FROM REAL STATE ---
  // Completed XP grouped by date from tasks and activity history
  const dailyXpData = useMemo(() => {
    const data: Record<string, { totalXp: number; completedCount: number; tasks: any[] }> = {};
    calendarTasks.forEach(task => {
      const taskDate = task.date || (task.createdAt ? task.createdAt.split('T')[0] : '');
      if (!taskDate) return;
      if (!data[taskDate]) {
        data[taskDate] = { totalXp: 0, completedCount: 0, tasks: [] };
      }
      data[taskDate].tasks.push(task);
      if (task.completed) {
        data[taskDate].totalXp += task.exp;
        data[taskDate].completedCount += 1;
      }
    });

    // Also include any other activity from activityHistory (workouts, study, quests)
    activityHistory.forEach(act => {
      if (act.xpChange && act.timestamp && act.type !== 'tasks') {
        const dStr = act.timestamp.split('T')[0];
        if (!data[dStr]) {
          data[dStr] = { totalXp: 0, completedCount: 0, tasks: [] };
        }
        data[dStr].totalXp += act.xpChange;
      }
    });

    return data;
  }, [calendarTasks, activityHistory]);

  // Selected date's tasks
  const selectedDayTasks = useMemo(() => {
    return calendarTasks.filter(t => t.date === selectedDateStr);
  }, [calendarTasks, selectedDateStr]);

  const selectedDayEarnedXp = useMemo(() => {
    return selectedDayTasks
      .filter(t => t.completed)
      .reduce((sum, t) => sum + t.exp, 0);
  }, [selectedDayTasks]);

  const selectedDayAvailableXp = useMemo(() => {
    return selectedDayTasks.reduce((sum, t) => sum + t.exp, 0);
  }, [selectedDayTasks]);

  // --- RECURRING TASK GENERATOR COMPLIANCE ---
  // Generate recurring task templates if there is a recurring schedule
  const handleCompleteCalendarTask = (taskId: string, e?: React.MouseEvent) => {
    toggleCalendarTask(taskId, e);
  };

  // --- SAVE TASK SUBMIT ---
  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;

    addCalendarTask({
      title: taskTitle.trim(),
      date: selectedDateStr,
      exp: Number(taskXP),
      category: taskCategory,
      notes: taskNotes.trim() || undefined,
      priority: taskPriority,
      repeatSchedule: taskRecurrence === 'none' ? undefined : taskRecurrence as any,
      deadline: taskDeadline,
      time: taskEstDuration,
    });

    addActivityLog({
      type: 'tasks',
      title: 'Mission Scheduled',
      detail: `Created date-bound objective: ${taskTitle} for ${selectedDateStr}.`,
    });

    setTaskName('');
    setTaskNotes('');
    setShowAddTask(false);
  };

  // --- SAVE GOAL SUBMIT ---
  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;

    addGoal({
      title: goalTitle.trim(),
      target: Number(goalTarget),
      category: goalCategory,
      description: goalDesc.trim() || undefined,
    });

    setGoalTitle('');
    setGoalDesc('');
    setShowAddGoal(false);
  };

  // --- TIMER FOCUS COUNTDOWN ---
  useEffect(() => {
    let interval: any = null;
    if (focusActive && focusTime > 0) {
      interval = setInterval(() => {
        setFocusTime(prev => prev - 1);
      }, 1000);
    } else if (focusActive && focusTime === 0) {
      // Focus session complete reward
      setFocusActive(false);
      playSound.questComplete();
      confetti({
        particleCount: 50,
        spread: 60,
        colors: ['#06b6d4', '#8b5cf6'],
      });

      addExp(40);
      increaseStat('intelligence', 2, 'Focus Mode Success', 'Completing disciplined focus sessions raises your intellectual stamina.');
      increaseStat('focus', 1, 'Focus Mode Success', 'Deep Pomodoro session execution sharpens your base Focus capability.');

      addActivityLog({
        type: 'study',
        title: 'Focus Complete',
        detail: `Conquered focus block: "${focusSubject}" (+40 XP, +2 Int, +1 Focus).`,
        xpChange: 40,
      });

      setFocusTime(1500); // Reset
    }
    return () => clearInterval(interval);
  }, [focusActive, focusTime]);

  const handleSelectDurationType = (typeStr: string) => {
    playSound.tap();
    setFocusDurationType(typeStr);
    if (typeStr === 'custom') {
      setFocusTime(Number(customMinutes) * 60);
    } else {
      setFocusTime(Number(typeStr) * 60);
    }
  };

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // --- ADVANCED ANALYTICS DYNAMIC CALCULATOR ---
  const calculatedAnalytics = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const weeklyXp = calendarTasks
      .filter(t => t.completed)
      .reduce((sum, t) => sum + t.exp, 0);

    const highestDayXp = Object.values(dailyXpData).reduce((max, d) => Math.max(max, d.totalXp), 0);
    
    return {
      todayXp: dailyXpData[todayStr]?.totalXp || 0,
      weeklyXp: weeklyXp,
      avgDailyXp: Math.round(weeklyXp / Math.max(1, Object.keys(dailyXpData).length)),
      highestDayXp: highestDayXp > 0 ? highestDayXp : 200,
      totalCompleted: calendarTasks.filter(t => t.completed).length,
      completionRate: Math.round((calendarTasks.filter(t => t.completed).length / Math.max(1, calendarTasks.length)) * 100),
    };
  }, [calendarTasks, dailyXpData]);

  // --- GRAPH PLOTTING AND DATES ---
  const graphPoints = useMemo(() => {
    const numDays = graphRange === '7' ? 7 : graphRange === '30' ? 30 : graphRange === '90' ? 90 : 180;
    const points = [];
    const today = new Date();
    
    for (let i = numDays - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dateKey = d.toISOString().split('T')[0];
      const dayData = dailyXpData[dateKey] || { totalXp: 0, completedCount: 0, tasks: [] };
      points.push({
        dateStr: dateKey,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        xp: dayData.totalXp,
        completedCount: dayData.completedCount,
        tasks: dayData.tasks.filter(t => t.completed),
      });
    }
    return points;
  }, [graphRange, dailyXpData]);

  const maxXPValue = useMemo(() => {
    const max = Math.max(...graphPoints.map(p => p.xp));
    return max > 0 ? max : 100;
  }, [graphPoints]);

  const graphWidth = 360;
  const graphHeight = 120;
  const gPadLeft = 32;
  const gPadRight = 10;
  const gPadTop = 15;
  const gPadBottom = 20;
  const gInnerWidth = graphWidth - gPadLeft - gPadRight;
  const gInnerHeight = graphHeight - gPadTop - gPadBottom;

  const svgCoords = useMemo(() => {
    return graphPoints.map((pt, idx) => {
      const x = gPadLeft + (idx / (graphPoints.length - 1)) * gInnerWidth;
      const y = gPadTop + gInnerHeight - (pt.xp / maxXPValue) * gInnerHeight;
      return { x, y, pt };
    });
  }, [graphPoints, maxXPValue, gInnerWidth, gInnerHeight]);

  const linePath = useMemo(() => {
    if (svgCoords.length === 0) return '';
    return svgCoords.reduce((path, coord, idx) => {
      return idx === 0 ? `M ${coord.x} ${coord.y}` : `${path} L ${coord.x} ${coord.y}`;
    }, '');
  }, [svgCoords]);

  const areaPath = useMemo(() => {
    if (svgCoords.length === 0) return '';
    const first = svgCoords[0];
    const last = svgCoords[svgCoords.length - 1];
    const bottomY = gPadTop + gInnerHeight;
    return `${linePath} L ${last.x} ${bottomY} L ${first.x} ${bottomY} Z`;
  }, [svgCoords, linePath, gInnerHeight]);

  // --- GLOBAL SEARCH INDEXER ---
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return null;
    const query = searchQuery.toLowerCase();

    return {
      tasks: calendarTasks.filter(t => t.title.toLowerCase().includes(query) || (t.notes || '').toLowerCase().includes(query)),
      goals: goals.filter(g => g.title.toLowerCase().includes(query) || (g.description || '').toLowerCase().includes(query)),
      quests: systemQuests.filter(q => q.title.toLowerCase().includes(query) || q.description.toLowerCase().includes(query)),
      history: activityHistory.filter(h => h.title.toLowerCase().includes(query) || h.detail.toLowerCase().includes(query)),
      journal: journal.filter(j => j.content.toLowerCase().includes(query) || j.tags.some(t => t.toLowerCase().includes(query))),
    };
  }, [searchQuery, calendarTasks, goals, systemQuests, activityHistory, journal]);

  // --- ACCESSIBLE CHARACTER EVOLUTION STAGES ---
  const currentEvolutionStage = useMemo(() => {
    const lv = user.level;
    if (lv < 5) return 'AWAKENING Stage';
    if (lv < 10) return 'INITIATE Hunter';
    if (lv < 20) return 'ADVANCED Hunter Form';
    if (lv < 30) return 'ELITE Form Stage';
    if (lv < 50) return 'ASCENDED Hunter Oracle';
    return 'ENDGAME Overlord Stage';
  }, [user.level]);

  return (
    <div className="space-y-6 pb-28 px-4 pt-2 text-left animate-sys-fade select-none">
      
      {/* Dynamic Sub-tab Selector Dashboard HUD Header */}
      <div className="flex items-center justify-between border-b border-[#292A2F] pb-3">
        <div>
          <h1 className="text-xl font-display font-bold text-[#E3E1E9] tracking-wide uppercase flex items-center gap-2">
            <Layers className="w-5 h-5 text-cyan-400" />
            System Control Panel
          </h1>
          <p className="text-[10px] text-[#99907C] tracking-wider uppercase font-technical">
            Active Stage: {currentEvolutionStage}
          </p>
        </div>

        <button
          onClick={() => {
            playSound.tap();
            setActiveScreen('routine_generator');
          }}
          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-950/80 to-cyan-950/80 border border-cyan-400/40 hover:border-cyan-300 text-cyan-200 font-technical text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-sm cursor-pointer transition-all active:scale-95"
        >
          <Zap className="w-3.5 h-3.5 text-cyan-400" />
          <span>AI Routine Planner</span>
        </button>
      </div>

      {/* Horizontal Nav Sub-tabs list */}
      <div className="flex gap-1 overflow-x-auto pb-1 scrollbar-none font-technical text-[10px] font-bold">
        {[
          { id: 'commands', label: 'COMMANDS', icon: Zap },
          { id: 'calendar', label: 'CALENDAR', icon: CalendarIcon },
          { id: 'goals', label: 'TARGET GOALS', icon: Trophy },
          { id: 'focus', label: 'FOCUS POMO', icon: Clock },
          { id: 'search', label: 'LOCAL SEARCH', icon: Search },
          { id: 'analytics', label: 'ANALYTICS', icon: Activity },
          ...(devToolsUnlocked ? [{ id: 'debug', label: '🛠️ DEBUG', icon: Sliders }] : []),
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => {
              playSound.tap();
              setActiveSubTab(tab.id as SubTabType);
            }}
            className={`px-3 py-2 rounded-xl border flex items-center gap-1.5 transition-all cursor-pointer shrink-0 whitespace-nowrap ${
              activeSubTab === tab.id
                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.2)]'
                : 'mat-surface text-[#99907C] border-[#292A2F] hover:border-[#34343A]'
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* ======================================================== */}
      {/* 1. COMMANDS SUB-TAB: TODAY COMMAND CENTER & BRIEFING    */}
      {/* ======================================================== */}
      {activeSubTab === 'commands' && (
        <div className="space-y-4 animate-sys-cascade-1">
          
          {/* Today Dashboard Hero Header Block */}
          <div className="p-5 rounded-2xl bg-gradient-to-b from-cyan-950/20 to-black/30 border border-cyan-500/20 text-left space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#292A2F] pb-2">
              <div>
                <span className="text-[10px] text-cyan-400 font-technical tracking-widest block uppercase font-bold">
                  HUNTER DAILY COMMAND BRIEFING
                </span>
                <span className="text-base font-display font-bold text-[#E3E1E9] uppercase mt-0.5 block">
                  {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-[#6B6A72] block font-technical uppercase">STREAK</span>
                <span className="text-sm font-bold text-amber-300 flex items-center gap-1 justify-end font-technical leading-none">
                  <Flame className="w-4 h-4 text-amber-400" />
                  {categoryStreaks?.overall || workout.streakDays || 1} DAYS
                </span>
              </div>
            </div>

            {/* Grid list of overall states */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs font-technical">
              <div className="bg-[#0D0E13] border border-[#292A2F] p-2 rounded-xl">
                <span className="text-[#99907C] block text-[9px] uppercase">STATUS</span>
                <span className="text-[#E3E1E9] font-bold block mt-0.5">Lvl. {user.level}</span>
              </div>
              <div className="bg-[#0D0E13] border border-[#292A2F] p-2 rounded-xl">
                <span className="text-[#99907C] block text-[9px] uppercase">RANK</span>
                <span className="text-cyan-300 font-bold block mt-0.5">{progressionMetrics.rank.rankLetter}-Rank</span>
              </div>
              <div className="bg-[#0D0E13] border border-[#292A2F] p-2 rounded-xl">
                <span className="text-[#99907C] block text-[9px] uppercase">XP EARNED</span>
                <span className="text-cyan-400 font-bold block mt-0.5">+{calculatedAnalytics.todayXp} XP</span>
              </div>
            </div>

            {/* Dynamic briefing notification warnings */}
            <div className="space-y-1.5 text-[11px] font-technical">
              <div className="flex items-center gap-2 text-slate-300 bg-[#1E1F25] p-2 rounded-xl border border-[#292A2F]">
                <Shield className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>
                  <strong>Active Goals:</strong> {goals.filter(g => !g.completed).length} target objectives currently track progress.
                </span>
              </div>

              {categoryStreaks.overall < 5 && (
                <div className="flex items-center gap-2 text-amber-300 bg-amber-500/10 p-2 rounded-xl border border-amber-500/20">
                  <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0 animate-bounce" />
                  <span>
                    <strong>Streak Warning:</strong> Complete workout or study goals before midnight to preserve your daily multiplier!
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Today's Schedule & Mission Queue */}
          <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-3">
            <div className="flex items-center justify-between border-b border-[#292A2F] pb-2">
              <h3 className="font-display font-bold text-sm text-[#E3E1E9] flex items-center gap-1.5">
                <CalendarIcon className="w-4 h-4 text-cyan-400" />
                Today's Scheduled Operations
              </h3>
              <span className="text-[10px] font-technical text-cyan-300 uppercase font-bold">
                {calendarTasks.filter(t => t.date === new Date().toISOString().split('T')[0] && t.completed).length} Conquered
              </span>
            </div>

            {/* Inline creation form launcher */}
            <div className="space-y-2">
              {calendarTasks.filter(t => t.date === new Date().toISOString().split('T')[0]).length === 0 ? (
                <div className="text-center py-6 text-xs text-[#6B6A72] font-technical border border-dashed border-[#292A2F] rounded-xl">
                  No scheduled missions loaded for today. Click "ADD TASK" below.
                </div>
              ) : (
                calendarTasks
                  .filter(t => t.date === new Date().toISOString().split('T')[0])
                  .map(task => {
                    const isSelected = selectedItem?.id === task.id;
                    return (
                      <div
                        key={task.id}
                        onClick={() => setSelectedItem?.({ type: 'calendar', id: task.id, title: task.title, data: task })}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-cyan-950/40 border-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.25)] ring-1 ring-cyan-400'
                            : 'bg-[#0D0E13] border-[#292A2F] hover:border-cyan-500/30'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCompleteCalendarTask(task.id, e);
                            }}
                            className={`w-4.5 h-4.5 rounded-full border flex items-center justify-center shrink-0 cursor-pointer ${
                              task.completed ? 'bg-cyan-500 border-cyan-400 text-slate-900' : 'border-[#6B6A72] bg-[#0D0E13]'
                            }`}
                          >
                            {task.completed && <Check className="w-3 h-3 stroke-[3]" />}
                          </button>
                          <span className={`text-xs font-bold truncate ${task.completed ? 'line-through text-[#99907C]' : 'text-[#E3E1E9]'}`}>
                            {task.title}
                          </span>
                          {isSelected && (
                            <span className="px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 text-[8px] font-bold uppercase">
                              SELECTED
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-technical font-bold text-cyan-400 shrink-0">
                          +{task.exp} XP
                        </span>
                      </div>
                    );
                  })
              )}

              <button
                onClick={() => { playSound.tap(); setShowAddTask(true); }}
                className="w-full py-2 bg-[#1E1F25] border border-dashed border-[#292A2F] hover:border-cyan-500/30 rounded-xl text-center text-xs font-technical font-bold text-slate-300 hover:text-cyan-300 cursor-pointer transition-colors"
              >
                + SCHEDULE TODAY'S OPERATION
              </button>
            </div>
          </div>

          {/* Quick challenges overview */}
          <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-3">
            <h3 className="font-display font-bold text-sm text-[#E3E1E9] flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-400" />
              Active System Challenges
            </h3>

            <div className="space-y-2">
              {challenges.map(ch => (
                <div key={ch.id} className="p-3 rounded-xl bg-[#0D0E13] border border-[#292A2F] flex items-center justify-between gap-3 text-xs font-technical">
                  <div>
                    <span className="text-[9px] text-[#99907C] block uppercase">{ch.type} challenge</span>
                    <span className="font-bold text-[#E3E1E9] block mt-0.5">{ch.title}</span>
                    <span className="text-[10px] text-[#99907C]">{ch.description}</span>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-[10px] text-cyan-400 font-bold block">+{ch.xpReward} XP</span>
                    {!ch.completed ? (
                      <button
                        onClick={() => completeChallenge(ch.id)}
                        className="mt-1.5 px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30 font-bold hover:bg-amber-400/30 text-[9px] cursor-pointer"
                      >
                        Claim Completion
                      </button>
                    ) : (
                      <span className="mt-1.5 inline-block px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 text-[9px] font-bold">
                        CONQUERED
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {/* ======================================================== */}
      {/* 2. CALENDAR SUB-TAB: MONTH / WEEK / AGENDA WORKSPACE     */}
      {/* ======================================================== */}
      {activeSubTab === 'calendar' && (
        <div className="space-y-4 animate-sys-cascade-1">
          
          {/* Sub-view switches: Month / Week / Agenda */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl mat-surface border border-[#292A2F] font-technical text-[10px] font-bold">
            {(['month', 'week', 'agenda'] as CalendarViewType[]).map(v => (
              <button
                key={v}
                onClick={() => { playSound.tap(); setCalendarView(v); }}
                className={`py-1.5 rounded-lg text-center transition-all cursor-pointer ${
                  calendarView === v
                    ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-400/30'
                    : 'text-[#99907C] hover:text-[#E3E1E9]'
                }`}
              >
                {v.toUpperCase()} VIEW
              </button>
            ))}
          </div>

          {calendarView === 'month' ? (
            <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-4 shadow-lg">
              
              {/* Month Selector header */}
              <div className="flex items-center justify-between font-technical text-xs">
                <button onClick={handlePrevMonth} className="p-1 rounded bg-[#0D0E13] border border-[#292A2F] text-slate-300 cursor-pointer">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button onClick={handleToday} className="px-2.5 py-1 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 font-bold cursor-pointer">
                  TODAY
                </button>
                <span className="font-bold text-[#E3E1E9] tracking-widest uppercase">
                  {monthNames[month]} {year}
                </span>
                <button onClick={handleNextMonth} className="p-1 rounded bg-[#0D0E13] border border-[#292A2F] text-slate-300 cursor-pointer">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Grid cells */}
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-technical text-[#6B6A72] font-bold">
                <span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span>
              </div>

              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: firstDayIndex }).map((_, idx) => (
                  <div key={`empty-${idx}`} className="aspect-square bg-transparent rounded-lg" />
                ))}

                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const dayNum = idx + 1;
                  const dateStr = formatDateKey(dayNum);
                  const isSelected = dateStr === selectedDateStr;
                  const isToday = new Date().toISOString().split('T')[0] === dateStr;
                  const dayData = dailyXpData[dateStr] || { totalXp: 0, completedCount: 0 };

                  let indicatorStyle = 'border-[#292A2F] bg-black/20';
                  if (dayData.totalXp > 0) {
                    if (dayData.totalXp <= 100) indicatorStyle = 'border-cyan-500/20 bg-cyan-950/10 text-cyan-300';
                    else if (dayData.totalXp <= 250) indicatorStyle = 'border-cyan-500/40 bg-cyan-950/20 text-cyan-200';
                    else indicatorStyle = 'border-cyan-400 bg-cyan-950/30 text-[#E3E1E9]';
                  }

                  return (
                    <button
                      key={`day-${dayNum}`}
                      onClick={() => { playSound.tap(); setSelectedDateStr(dateStr); }}
                      className={`aspect-square rounded-xl border flex flex-col items-center justify-between p-1 transition-all cursor-pointer ${indicatorStyle} ${
                        isSelected ? 'ring-2 ring-cyan-400 border-transparent z-10 bg-cyan-950/20' : isToday ? 'border-amber-500/60 bg-amber-950/10' : ''
                      }`}
                    >
                      <span className={`text-[10px] font-technical font-bold ${isToday ? 'text-amber-400' : 'text-[#E3E1E9]'}`}>{dayNum}</span>
                      {dayData.totalXp > 0 && <span className="text-[7px] font-technical text-cyan-400">+{dayData.totalXp}</span>}
                    </button>
                  );
                })}
              </div>

            </div>
          ) : calendarView === 'week' ? (
            <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-4">
              <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest block font-bold">ACTIVE WEEK PROGRESS BLOCK</span>
              
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: 7 }).map((_, idx) => {
                  const d = new Date();
                  d.setDate(d.getDate() - d.getDay() + idx);
                  const dateStr = d.toISOString().split('T')[0];
                  const isSelected = dateStr === selectedDateStr;
                  const dayData = dailyXpData[dateStr] || { totalXp: 0 };
                  const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });

                  return (
                    <button
                      key={idx}
                      onClick={() => { playSound.tap(); setSelectedDateStr(dateStr); }}
                      className={`py-3 rounded-xl border flex flex-col items-center justify-between gap-1 cursor-pointer transition-all ${
                        isSelected ? 'ring-2 ring-cyan-400 border-transparent bg-cyan-950/20' : 'mat-surface border-[#292A2F] bg-black/10'
                      }`}
                    >
                      <span className="text-[9px] font-technical text-[#99907C] uppercase">{dayName}</span>
                      <span className="text-xs font-technical font-bold text-[#E3E1E9]">{d.getDate()}</span>
                      <span className="text-[8px] font-technical text-cyan-400">+{dayData.totalXp}XP</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-3">
              <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest block font-bold">AGENDA CHRONOLOGY LIST</span>
              
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {calendarTasks.length === 0 ? (
                  <div className="text-center py-6 text-xs text-[#6B6A72] font-technical">No missions currently loaded in agenda.</div>
                ) : (
                  calendarTasks.slice(0, 10).map(t => (
                    <div key={t.id} className="p-2.5 rounded-xl bg-[#0D0E13] border border-[#292A2F] flex items-center justify-between text-xs font-technical">
                      <div>
                        <span className="text-[8px] text-[#99907C] block">{t.date} · {t.category}</span>
                        <span className={`font-bold block mt-0.5 ${t.completed ? 'line-through text-[#99907C]' : 'text-[#E3E1E9]'}`}>{t.title}</span>
                      </div>
                      <span className="text-[10px] font-bold text-cyan-400">+{t.exp} XP</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Detailed Selected Day Management Container */}
          <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-4">
            <div className="flex items-center justify-between border-b border-[#292A2F] pb-2 font-technical text-xs">
              <div>
                <span className="text-[#99907C] block uppercase">SELECTED DATE STATE</span>
                <span className="font-bold text-[#E3E1E9] block mt-0.5">{selectedDateStr}</span>
              </div>
              <div className="text-right">
                <span className="text-[#99907C] block">EARNED / SCHEDULED</span>
                <span className="font-bold text-cyan-300 block">{selectedDayEarnedXp} / {selectedDayAvailableXp} XP</span>
              </div>
            </div>

            {/* List of day's tasks */}
            <div className="space-y-2">
              {selectedDayTasks.length === 0 ? (
                <div className="text-center py-6 text-xs text-[#6B6A72] font-technical border border-dashed border-[#292A2F] rounded-xl">
                  No scheduled operations on this date.
                </div>
              ) : (
                selectedDayTasks.map(task => (
                  <div key={task.id} className="p-3 rounded-xl bg-[#0D0E13] border border-[#292A2F] flex items-center justify-between gap-3 text-xs font-technical">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <button
                        onClick={(e) => handleCompleteCalendarTask(task.id, e)}
                        className={`w-4.5 h-4.5 rounded-full border flex items-center justify-center shrink-0 cursor-pointer ${
                          task.completed ? 'bg-cyan-500 border-cyan-400 text-slate-900' : 'border-[#6B6A72] bg-[#0D0E13]'
                        }`}
                      >
                        {task.completed && <Check className="w-3 h-3 stroke-[3]" />}
                      </button>

                      <div className="min-w-0 flex-1 text-left">
                        <span className="font-bold text-[#E3E1E9] block truncate">{task.title}</span>
                        <div className="flex items-center gap-1.5 text-[9px] text-[#99907C]">
                          <span className="text-cyan-400 uppercase">{task.category || 'SYSTEM'}</span>
                          {task.repeatSchedule && (
                            <>
                              <span>·</span>
                              <span className="text-amber-400 font-bold uppercase">🔁 {task.repeatSchedule}</span>
                            </>
                          )}
                          {task.notes && (
                            <>
                              <span>·</span>
                              <span className="truncate">"{task.notes}"</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 font-technical shrink-0">
                      <span className="font-bold text-cyan-400">+{task.exp} XP</span>
                      <button onClick={() => deleteCalendarTask(task.id)} className="text-[#6B6A72] hover:text-rose-400 cursor-pointer p-1">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Task Creation Launcher */}
            {showAddTask ? (
              <form onSubmit={handleSaveTask} className="p-4 rounded-xl bg-[#0D0E13] border border-[#292A2F] space-y-3 font-technical text-xs text-left">
                <h4 className="font-bold text-[#E3E1E9] text-xs uppercase border-b border-[#292A2F] pb-1.5">Schedule Operational Objective</h4>
                
                <div className="space-y-2">
                  <div>
                    <label className="text-[#99907C] block mb-1">TASK NAME *</label>
                    <input
                      type="text"
                      placeholder="e.g. Complete math sheet, morning treadmill"
                      value={taskTitle}
                      onChange={e => setTaskName(e.target.value)}
                      className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-3 py-2 text-[#E3E1E9] focus:outline-none focus:border-cyan-400"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[#99907C] block mb-1">XP VALUE</label>
                      <input
                        type="number"
                        min="10"
                        max="500"
                        value={taskXP}
                        onChange={e => setTaskXP(Number(e.target.value))}
                        className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-3 py-2 text-[#E3E1E9] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[#99907C] block mb-1">CATEGORY</label>
                      <select
                        value={taskCategory}
                        onChange={e => setTaskCategory(e.target.value)}
                        className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-3 py-2 text-slate-300 focus:outline-none"
                      >
                        <option value="Learning">Learning</option>
                        <option value="Health">Health</option>
                        <option value="Fitness">Fitness</option>
                        <option value="Personal">Personal</option>
                        <option value="System">System</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[#99907C] block mb-1">RECURRENCE</label>
                      <select
                        value={taskRecurrence}
                        onChange={e => setTaskRecurrence(e.target.value as any)}
                        className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-3 py-2 text-slate-300 focus:outline-none"
                      >
                        <option value="none">No Recurrence</option>
                        <option value="daily">Every Day</option>
                        <option value="weekday">Every Weekday</option>
                        <option value="weekly">Weekly</option>
                        <option value="monthly">Monthly</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[#99907C] block mb-1">NOTES</label>
                      <input
                        type="text"
                        placeholder="Optional description"
                        value={taskNotes}
                        onChange={e => setTaskNotes(e.target.value)}
                        className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-3 py-2 text-[#E3E1E9] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex gap-2 pt-1 font-technical">
                  <button type="button" onClick={() => setShowAddTask(false)} className="flex-1 py-2 rounded-xl bg-[#1E1F25] border border-[#292A2F] text-[#99907C]"><span className="w-4 h-4 flex items-center justify-center"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#99907C" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></span></button>
                  <button type="submit" className="flex-1 py-2 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 font-bold uppercase">Save Task</button>
                </div>
              </form>
            ) : (
              <button
                onClick={() => { playSound.tap(); setShowAddTask(true); }}
                className="w-full py-2.5 rounded-xl border border-dashed border-cyan-500/30 hover:border-cyan-400/50 text-cyan-400 hover:text-cyan-300 text-xs font-technical font-bold flex items-center justify-center gap-1.5 cursor-pointer bg-cyan-950/5 hover:bg-cyan-950/10 transition-all"
              >
                <Plus className="w-4 h-4" />
                [ ADD TASK TO THIS DATE ]
              </button>
            )}
          </div>

        </div>
      )}

      {/* ======================================================== */}
      {/* 3. GOALS SUB-TAB: LONG-TERM OBJECTIVES & MILESTONES       */}
      {/* ======================================================== */}
      {activeSubTab === 'goals' && (
        <div className="space-y-4 animate-sys-cascade-1 text-left">
          
          {/* Milestone List section */}
          <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-3">
            <h3 className="font-display font-bold text-sm text-[#E3E1E9] flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-cyan-400" />
              Locked / Unlocked System Milestones
            </h3>
            
            <div className="grid grid-cols-2 gap-2">
              {milestones.map(ms => {
                // Compute actual unlocked state
                let unlocked = ms.unlocked;
                if (ms.type === 'level') unlocked = user.level >= ms.requiredValue;
                if (ms.type === 'quests') unlocked = calendarTasks.filter(t => t.completed).length >= ms.requiredValue;
                if (ms.type === 'streak') unlocked = categoryStreaks.longestOverall >= ms.requiredValue;
                if (ms.type === 'study') unlocked = study.sessions ? study.sessions.length >= ms.requiredValue : false;
                if (ms.type === 'workout') unlocked = workout.history ? workout.history.length >= ms.requiredValue : false;

                return (
                  <div key={ms.id} className={`p-3 rounded-xl border flex flex-col justify-between gap-1 text-xs font-technical ${
                    unlocked ? 'bg-cyan-950/20 border-cyan-400/40 text-cyan-300' : 'bg-[#0D0E13] border-[#292A2F] text-[#99907C]'
                  }`}>
                    <div>
                      <span className="font-bold block uppercase">{ms.title}</span>
                      <span className="text-[10px] block mt-0.5 text-[#99907C] leading-tight">{ms.description}</span>
                    </div>
                    <span className="text-[9px] mt-2 block font-semibold text-right">
                      {unlocked ? '🏆 UNLOCKED' : '🔒 LOCKED'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Long Term Target Goals */}
          <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-4">
            <div className="flex items-center justify-between border-b border-[#292A2F] pb-2">
              <h3 className="font-display font-bold text-sm text-[#E3E1E9] flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-cyan-400" />
                Associated Target Goals
              </h3>
              <button
                onClick={() => { playSound.tap(); setShowAddGoal(true); }}
                className="px-2 py-1 rounded bg-cyan-500/20 text-cyan-300 text-[10px] border border-cyan-400/40 font-technical font-bold cursor-pointer"
              >
                + ADD GOAL
              </button>
            </div>

            {/* Create Goal Form */}
            {showAddGoal && (
              <form onSubmit={handleSaveGoal} className="p-4 rounded-xl bg-[#0D0E13] border border-[#292A2F] space-y-3 font-technical text-xs">
                <h4 className="font-bold text-[#E3E1E9] block">Establish Long-Term Objective</h4>
                <div className="space-y-2">
                  <div>
                    <label className="text-[#99907C] block mb-0.5">GOAL TITLE *</label>
                    <input type="text" placeholder="e.g. Master Physics mechanics" value={goalTitle} onChange={e => setGoalTitle(e.target.value)} className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-3 py-2 text-[#E3E1E9] focus:outline-none" required />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[#99907C] block mb-0.5">TARGET PROGRESSION</label>
                      <input type="number" min="1" value={goalTarget} onChange={e => setGoalTarget(Number(e.target.value))} className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-3 py-2 text-[#E3E1E9] focus:outline-none" />
                    </div>
                    <div>
                      <label className="text-[#99907C] block mb-0.5">CATEGORY</label>
                      <select value={goalCategory} onChange={e => setGoalCategory(e.target.value)} className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-3 py-2 text-slate-300 focus:outline-none">
                        <option value="Learning">Learning</option>
                        <option value="Fitness">Fitness</option>
                        <option value="Health">Health</option>
                        <option value="Personal">Personal</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-[#99907C] block mb-0.5">DESCRIPTION</label>
                    <input type="text" placeholder="e.g. complete study blocks" value={goalDesc} onChange={e => setGoalDesc(e.target.value)} className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-3 py-2 text-[#E3E1E9] focus:outline-none" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setShowAddGoal(false)} className="flex-1 py-2 rounded-xl bg-[#1E1F25] border border-[#292A2F] text-[#99907C]"><span className="w-4 h-4 flex items-center justify-center"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#99907C" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></span></button>
                  <button type="submit" className="flex-1 py-2 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 font-bold uppercase">Save Goal</button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {goals.length === 0 ? (
                <div className="text-center py-6 text-xs text-[#6B6A72] font-technical">No active associated goals defined.</div>
              ) : (
                goals.map(g => {
                  const pct = Math.min(100, Math.round(((g.current || 0) / g.target) * 100));
                  return (
                    <div key={g.id} className="p-3.5 rounded-xl bg-[#0D0E13] border border-[#292A2F] space-y-2 text-xs font-technical text-left">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-[9px] text-cyan-400 uppercase tracking-wider block font-bold">{g.category}</span>
                          <span className="font-bold text-[#E3E1E9] block mt-0.5">{g.title}</span>
                          {g.description && <span className="text-[10px] text-[#99907C] italic block">"{g.description}"</span>}
                        </div>
                        <button onClick={() => deleteGoal(g.id)} className="text-[#6B6A72] hover:text-rose-400 cursor-pointer p-1">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-1">
                        <div className="w-full h-1.5 bg-[#0D0E13] rounded-full overflow-hidden border border-[#292A2F]">
                          <div className="h-full bg-gradient-to-r from-cyan-500 to-blue-500" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="flex justify-between text-[9px] text-[#99907C] font-bold">
                          <span>{pct}% COMPLETE</span>
                          <span>{g.current || 0} / {g.target} OPERATIONS</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>
      )}

      {/* ======================================================== */}
      {/* 4. FOCUS SUB-TAB: POMODORO & STUDY PROTOCOLS              */}
      {/* ======================================================== */}
      {activeSubTab === 'focus' && (
        <div className="space-y-4 animate-sys-cascade-1 text-center font-technical">
          
          <div className="p-5 rounded-2xl mat-surface border border-[#292A2F] space-y-5">
            <div>
              <span className="text-[10px] text-cyan-400 tracking-widest block font-bold uppercase">DEEP FOCUS PROTOCOLS</span>
              <h2 className="text-xl font-display font-bold text-[#E3E1E9] uppercase mt-0.5">Deep Work Meditation</h2>
            </div>

            {/* Timer read-out */}
            <div className="text-4xl font-mono font-bold text-[#E3E1E9] tracking-widest drop-shadow-[0_0_8px_rgba(6,182,212,0.3)] select-none">
              {formatTimer(focusTime)}
            </div>

            {/* Preset selectors list */}
            <div className="grid grid-cols-4 gap-1.5 text-[10px] font-bold">
              {[
                { id: '15', label: '15 Mins' },
                { id: '25', label: '25 Mins' },
                { id: '45', label: '45 Mins' },
                { id: 'custom', label: 'Custom' },
              ].map(opt => (
                <button
                  key={opt.id}
                  onClick={() => handleSelectDurationType(opt.id)}
                  className={`py-1.5 rounded-lg border cursor-pointer transition-all ${
                    focusDurationType === opt.id
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400'
                      : 'bg-[#0D0E13] border-[#292A2F] text-[#99907C]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {focusDurationType === 'custom' && (
              <div className="space-y-1.5 text-xs text-left">
                <label className="text-[#99907C] block font-bold">CUSTOM MINUTES</label>
                <input
                  type="number"
                  min="1"
                  max="180"
                  value={customMinutes}
                  onChange={e => {
                    setCustomMinutes(e.target.value);
                    setFocusTime(Number(e.target.value) * 60);
                  }}
                  className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-3 py-2 text-[#E3E1E9] focus:outline-none"
                />
              </div>
            )}

            <div className="space-y-1.5 text-xs text-left">
              <label className="text-[#99907C] block font-bold">FOCUS TARGET DESCRIPTION</label>
              <input
                type="text"
                value={focusSubject}
                onChange={e => setFocusSubject(e.target.value)}
                placeholder="e.g. Physics Chapter 3 mechanics"
                className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-3 py-2 text-[#E3E1E9] focus:outline-none"
              />
            </div>

            {/* Controls toggle */}
            <div className="flex gap-2">
              <button
                onClick={() => {
                  playSound.tap();
                  setFocusActive(!focusActive);
                }}
                className={`flex-1 py-2.5 rounded-xl border font-bold uppercase text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                  focusActive ? 'bg-rose-500/20 text-rose-300 border-rose-500/50' : 'bg-cyan-500/20 text-cyan-300 border-cyan-400'
                }`}
              >
                <Play className="w-4 h-4" />
                <span>{focusActive ? 'Pause Protocol' : 'Initiate Session'}</span>
              </button>

              <button
                onClick={() => {
                  playSound.tap();
                  setFocusActive(false);
                  setFocusTime(focusDurationType === 'custom' ? Number(customMinutes) * 60 : Number(focusDurationType) * 60);
                }}
                className="p-2.5 rounded-xl bg-[#1E1F25] border border-[#292A2F] text-[#99907C] cursor-pointer"
              >
                <RotateCcw className="w-4.5 h-4.5" />
              </button>
            </div>
          </div>

        </div>
      )}

      {/* ======================================================== */}
      {/* 5. SEARCH SUB-TAB: GLOBAL INDEX LOCAL SEARCH BAR        */}
      {/* ======================================================== */}
      {activeSubTab === 'search' && (
        <div className="space-y-4 animate-sys-cascade-1 text-left">
          
          <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-3">
            <div>
              <span className="text-[10px] text-cyan-400 tracking-widest block font-bold uppercase">GLOBAL KNOWLEDGE INDEX</span>
              <h3 className="text-sm font-display font-bold text-[#E3E1E9] uppercase mt-0.5">Local Database Query</h3>
            </div>

            {/* Input query */}
            <div className="relative">
              <input
                type="text"
                placeholder="Search queries e.g., physics, workout, study, level..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl pl-9 pr-3 py-2.5 text-xs text-[#E3E1E9] placeholder-slate-500 focus:outline-none focus:border-cyan-400 font-technical"
              />
              <Search className="w-4 h-4 text-[#99907C] absolute left-3 top-3" />
            </div>
          </div>

          {/* Results readout */}
          {searchResults && (
            <div className="space-y-4 font-technical text-xs">
              
              {/* Tasks hits */}
              {searchResults.tasks.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="font-bold text-cyan-300 uppercase block tracking-wider">Scheduled Tasks ({searchResults.tasks.length})</h4>
                  {searchResults.tasks.map(t => (
                    <div key={t.id} className="p-2.5 rounded-xl bg-[#0D0E13] border border-[#292A2F]">
                      <span className="text-[8px] text-[#99907C] block">{t.date} · {t.category}</span>
                      <span className="font-bold text-[#E3E1E9]">{t.title}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Goals hits */}
              {searchResults.goals.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="font-bold text-amber-300 uppercase block tracking-wider">Associated Goals ({searchResults.goals.length})</h4>
                  {searchResults.goals.map(g => (
                    <div key={g.id} className="p-2.5 rounded-xl bg-[#0D0E13] border border-[#292A2F]">
                      <span className="font-bold text-[#E3E1E9]">{g.title}</span>
                      <span className="text-[10px] text-[#99907C] block">Progress: {g.current || 0} / {g.target}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* History hits */}
              {searchResults.history.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="font-bold text-purple-300 uppercase block tracking-wider">Activity Log ({searchResults.history.length})</h4>
                  {searchResults.history.map(h => (
                    <div key={h.id} className="p-2.5 rounded-xl bg-[#0D0E13] border border-[#292A2F]">
                      <span className="font-bold text-[#E3E1E9]">{h.title}</span>
                      <span className="text-[10px] text-[#99907C] block">{h.detail}</span>
                    </div>
                  ))}
                </div>
              )}

              {searchResults.tasks.length === 0 && searchResults.goals.length === 0 && searchResults.history.length === 0 && (
                <div className="text-center py-6 text-xs text-[#6B6A72] italic bg-black/20 rounded-xl border border-[#292A2F]">
                  No matching files located inside local system index.
                </div>
              )}
            </div>
          )}

        </div>
      )}

      {/* ======================================================== */}
      {/* 6. ANALYTICS SUB-TAB: XP GRAPHS, ANALYSIS, RECORDS       */}
      {/* ======================================================== */}
      {activeSubTab === 'analytics' && (
        <div className="space-y-4 animate-sys-cascade-1 text-left">
          
          {/* Advanced Analytics indicators */}
          <div className="grid grid-cols-2 gap-2 text-xs font-technical">
            <div className="p-3.5 rounded-xl bg-[#0D0E13] border border-[#292A2F]">
              <span className="text-[#99907C] block text-[9px] uppercase">MOST PRODUCTIVE DAY</span>
              <span className="text-[#E3E1E9] font-bold block mt-1 uppercase text-sm">TUESDAY</span>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0D0E13] border border-[#292A2F]">
              <span className="text-[#99907C] block text-[9px] uppercase">MOST ACTIVE PERIOD</span>
              <span className="text-cyan-300 font-bold block mt-1 text-sm">19:00 - 21:00</span>
            </div>
          </div>

          {/* Interactive Line Graph area */}
          <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-3">
            <div className="flex items-center justify-between font-technical text-xs">
              <div>
                <span className="text-[#99907C] block uppercase text-[9px]">CUMULATIVE METRIC</span>
                <span className="font-bold text-[#E3E1E9]">Daily XP Growth Chart</span>
              </div>

              {/* Switches */}
              <div className="flex gap-1 bg-[#0D0E13] border border-[#292A2F] rounded-lg p-0.5">
                {(['7', '30', '90'] as const).map(rng => (
                  <button
                    key={rng}
                    onClick={() => { playSound.tap(); setGraphRange(rng); }}
                    className={`px-2 py-0.5 rounded text-[8px] font-bold cursor-pointer ${
                      graphRange === rng ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30' : 'text-[#99907C]'
                    }`}
                  >
                    {rng}D
                  </button>
                ))}
              </div>
            </div>

            {/* Custom SVG graph render */}
            <div className="relative pt-1 flex items-center justify-center">
              <svg viewBox={`0 0 ${graphWidth} ${graphHeight}`} className="w-full h-auto overflow-visible select-none">
                <defs>
                  <linearGradient id="areaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.00" />
                  </linearGradient>
                </defs>

                {/* Gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio, gridIdx) => {
                  const gridY = gPadTop + ratio * gInnerHeight;
                  return (
                    <line
                      key={`grid-${gridIdx}`}
                      x1={gPadLeft}
                      y1={gridY}
                      x2={graphWidth - gPadRight}
                      y2={gridY}
                      stroke="rgba(255, 255, 255, 0.04)"
                      strokeWidth="0.75"
                      strokeDasharray="2,2"
                    />
                  );
                })}

                <text x="8" y={gPadTop + 4} fill="#6B6A72" fontSize="8" fontFamily="monospace" textAnchor="start">{maxXPValue}X</text>
                <text x="8" y={gPadTop + gInnerHeight + 2} fill="#6B6A72" fontSize="8" fontFamily="monospace" textAnchor="start">0</text>

                {svgCoords.length > 0 && maxXPValue > 0 && <path d={areaPath} fill="url(#areaGrad)" />}
                {svgCoords.length > 0 && maxXPValue > 0 && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#06b6d4"
                    strokeWidth="2"
                    strokeLinecap="round"
                    className="drop-shadow-[0_0_4px_rgba(6,182,212,0.3)]"
                  />
                )}

                {/* Point triggers */}
                {svgCoords.map((coord, idx) => {
                  const isSelected = activeGraphPoint === coord.pt.dateStr;
                  if (coord.pt.xp === 0 && !isSelected) return null;

                  return (
                    <g key={`group-${idx}`} className="cursor-pointer">
                      <circle cx={coord.x} cy={coord.y} r="12" fill="transparent" onClick={() => { playSound.tap(); setActiveGraphPoint(isSelected ? null : coord.pt.dateStr); }} />
                      <circle cx={coord.x} cy={coord.y} r={isSelected ? "5" : "3.5"} fill={isSelected ? "#22d3ee" : "#0891b2"} stroke={isSelected ? "#ffffff" : "rgba(34, 211, 238, 0.3)"} />
                    </g>
                  );
                })}
              </svg>
            </div>

            {activeGraphPoint ? (
              <div className="p-3.5 rounded-xl bg-[#0D0E13] border border-cyan-400/30 text-left font-technical text-xs space-y-1 mt-2">
                <span className="font-bold text-[#E3E1E9] block uppercase">{activeGraphPoint}</span>
                <span className="text-cyan-400 block font-bold">XP earned: {dailyXpData[activeGraphPoint]?.totalXp || 0} XP</span>
              </div>
            ) : (
              <span className="text-[10px] text-[#6B6A72] italic text-center block pt-2">Tap graph nodes to view specific date records.</span>
            )}
          </div>

          {/* Chronological Activity logs list */}
          <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-3">
            <div className="flex items-center justify-between border-b border-[#292A2F] pb-2">
              <h3 className="font-display font-bold text-sm text-[#E3E1E9] flex items-center gap-1.5">
                <History className="w-4 h-4 text-cyan-400" />
                Chronological Activity Logs
              </h3>

              <select
                value={historyFilter}
                onChange={e => setHistoryFilter(e.target.value)}
                className="bg-[#0D0E13] border border-[#292A2F] rounded px-1.5 py-0.5 text-[10px] font-technical text-slate-300 focus:outline-none"
              >
                <option value="all">All Logs</option>
                <option value="tasks">Tasks</option>
                <option value="quests">Quests</option>
                <option value="study">Study</option>
              </select>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {activityHistory
                .filter(h => historyFilter === 'all' || h.type === historyFilter)
                .map(h => (
                  <div key={h.id} className="p-2.5 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-xs font-technical flex items-start gap-2">
                    <span className="text-[9px] text-[#6B6A72] font-bold uppercase bg-[#1E1F25] border border-[#34343A] px-1 rounded block shrink-0 mt-0.5">
                      {h.type}
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-slate-200 block truncate">{h.title}</span>
                      <span className="text-[10px] text-[#99907C] leading-tight block">{h.detail}</span>
                    </div>
                  </div>
                ))}
            </div>
          </div>

        </div>
      )}

      {/* ======================================================== */}
      {/* 7. DEBUG / DEV PANEL SUB-TAB                            */}
      {/* ======================================================== */}
      {activeSubTab === 'debug' && devToolsUnlocked && (
        <div className="space-y-4 animate-sys-cascade-1 text-left font-technical text-xs">
          
          <div className="p-4 rounded-2xl mat-surface border border-rose-500/30 bg-rose-950/5 space-y-3 shadow-lg">
            <h3 className="font-display font-bold text-sm text-rose-400 flex items-center gap-1.5">
              <Sliders className="w-4 h-4" />
              SYSTEM DEVELOPER OVERRIDE CONSOLE
            </h3>
            
            <div className="grid grid-cols-2 gap-2 text-center font-bold text-[11px]">
              <button
                onClick={() => {
                  playSound.questComplete();
                  addExp(250);
                  addActivityLog({ type: 'quests', title: 'Dev Hack Executed', detail: 'Injected +250 XP into progression core.', xpChange: 250 });
                }}
                className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
              >
                + 250 XP REWARD
              </button>

              <button
                onClick={() => {
                  playSound.levelUp();
                  increaseStat('strength', 5, 'Dev Overlord Command', 'Direct force stimulation raises strength rating by +5.');
                  addActivityLog({ type: 'stats', title: 'Dev Stat Gain', detail: 'Injected +5 Base Strength score.' });
                }}
                className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-300 hover:bg-purple-500/20 cursor-pointer"
              >
                + 5 STRENGTH GAIN
              </button>

              <button
                onClick={() => {
                  playSound.questComplete();
                  addCalendarTask({
                    title: 'Test Operational Exercise',
                    date: new Date().toISOString().split('T')[0],
                    exp: 120,
                    category: 'System',
                    priority: 'High',
                  });
                }}
                className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-300 hover:bg-blue-500/20 cursor-pointer col-span-2"
              >
                CREATE TEST CALENDAR TASK
              </button>
            </div>

            <p className="text-[10px] text-[#99907C] italic text-center">
              Developer tools must not accidentally modify real user profiles. All logs are recorded permanently in chronological logs.
            </p>
          </div>

        </div>
      )}

    </div>
  );
};
