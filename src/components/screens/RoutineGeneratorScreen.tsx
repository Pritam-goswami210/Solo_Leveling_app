import React, { useState, useEffect, useMemo } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import { apiFetch } from '../../config/api';
import {
  Sparkles,
  ArrowLeft,
  Calendar,
  Clock,
  Sunrise,
  Moon,
  Zap,
  CheckCircle2,
  Shield,
  Dumbbell,
  BookOpen,
  Coffee,
  Heart,
  Edit3,
  Check,
  AlertTriangle,
  AlertCircle,
  TrendingUp,
  Cpu,
  Layers,
  ChevronRight,
  Flame,
  Award,
  RefreshCw,
  X,
  Sliders,
  BarChart3,
  Activity,
  Compass,
  CheckCheck,
  CalendarDays,
  Target,
} from 'lucide-react';
import {
  RoutineProposal,
  RecommendedRoutineTask,
  RoutineBlock,
  WeeklyDayStructure,
  StatType,
  TaskCategory,
  PriorityLevel,
  AdaptiveRoutineRecommendation,
} from '../../types/system';
import {
  ScheduleConflict,
  detectRoutineConflicts,
  formatMinutesToTime,
  parseSingleTimeToMinutes,
} from '../../logic/routineConflictEngine';
import { calculateRoutinePerformance } from '../../logic/routinePerformanceEngine';

type GeneratorStage = 'user_data' | 'analyzing' | 'preview' | 'detailed_edit' | 'approved_success';
type TopScreenTab = 'planner' | 'performance';

export const RoutineGeneratorScreen: React.FC = () => {
  const {
    user,
    tasks,
    calendarTasks,
    habits,
    categoryStreaks,
    addTask,
    updateRoutineProfile,
    addActivityLog,
    setActiveScreen,
  } = useSystem();

  const [topTab, setTopTab] = useState<TopScreenTab>('planner');
  const [stage, setStage] = useState<GeneratorStage>('user_data');
  const [activeTab, setActiveTab] = useState<'timeline' | 'weekly' | 'tasks'>('timeline');
  const [loadingStep, setLoadingStep] = useState<string>('Initializing System Neural Core...');

  // Dismissed adaptive recommendations state
  const [dismissedRecIds, setDismissedRecIds] = useState<string[]>([]);

  // Editable User Data Context state
  const routineProfile = user.routineProfile || {};
  const [role, setRole] = useState(user.role || routineProfile.role || 'College Student');
  const [field, setField] = useState(routineProfile.field || 'Computer Science & Mathematics');
  const [wakeTime, setWakeTime] = useState(routineProfile.wakeTime || '06:30');
  const [sleepTime, setSleepTime] = useState(routineProfile.sleepTime || '23:00');
  const [productiveWindow, setProductiveWindow] = useState(
    routineProfile.preferredProductiveTime || 'Morning Prime (09:00 - 13:00)'
  );
  const [availableFreeTime, setAvailableFreeTime] = useState(
    routineProfile.availableFreeTime || '2 - 4 hours'
  );
  const [fixedCommitments, setFixedCommitments] = useState(
    routineProfile.fixedCommitments || '09:00 - 17:00 Lectures / Study'
  );
  const [responsibilities, setResponsibilities] = useState(
    routineProfile.importantResponsibilities || 'Coursework, Exam Prep & Physical Conditioning'
  );
  const [constraints, setConstraints] = useState(
    routineProfile.constraints || 'Afternoon energy dip'
  );

  // Proposal State
  const [proposal, setProposal] = useState<RoutineProposal | null>(null);
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTaskTitle, setEditingTaskTitle] = useState<string>('');
  const [changingTimeTaskId, setChangingTimeTaskId] = useState<string | null>(null);
  const [customNewTime, setCustomNewTime] = useState<string>('19:00');

  // Active Conflicts detected
  const [conflicts, setConflicts] = useState<ScheduleConflict[]>([]);

  // Compute Routine Performance Telemetry
  const performanceData = useMemo(() => {
    return calculateRoutinePerformance({
      tasks,
      calendarTasks,
      routineStreak: categoryStreaks?.overall || 1,
      dismissedRecommendationIds: dismissedRecIds,
    });
  }, [tasks, calendarTasks, categoryStreaks, dismissedRecIds]);

  // Calculate live conflicts whenever proposal or selectedTaskIds change
  useEffect(() => {
    if (!proposal) {
      setConflicts([]);
      return;
    }

    const proposedActiveTasks = proposal.recommendedTasks.filter(t => selectedTaskIds.includes(t.id));
    const detected = detectRoutineConflicts({
      proposedTasks: proposedActiveTasks,
      existingTasks: tasks,
      existingCalendarTasks: calendarTasks,
      fixedCommitments,
      sleepTime,
      wakeTime,
    });

    setConflicts(detected);
  }, [proposal, selectedTaskIds, tasks, calendarTasks, fixedCommitments, sleepTime, wakeTime]);

  // Handle Triggering AI Routine Analysis
  const handleGenerateRoutine = async () => {
    playSound.tap();
    setStage('analyzing');

    const analysisSteps = [
      'Scanning Hunter specialization & domain parameters...',
      'Computing circadian sleep & energy restoration curve...',
      'Synthesizing deep focus intervals & strategic breaks...',
      'Cross-referencing active calendar tasks & fixed commitments...',
      'Engineering physical conditioning & recovery protocol...',
      'Calibrating gamified quest matrices & RPG stat rewards...',
      'Validating proposal balance & conflict detection...',
    ];

    let stepIdx = 0;
    const interval = setInterval(() => {
      if (stepIdx < analysisSteps.length) {
        setLoadingStep(analysisSteps[stepIdx]);
        stepIdx++;
      }
    }, 400);

    const payload = {
      userData: {
        role,
        field,
        mainGoals: user.goals || ['Study', 'Fitness', 'Discipline'],
        wakeTime,
        sleepTime,
        preferredProductiveTime: productiveWindow,
        availableFreeTime,
        fixedCommitments,
        importantResponsibilities: responsibilities,
        constraints,
        currentHabits: habits.map(h => h.title),
        existingTasks: tasks.map(t => ({ title: t.title, category: t.category, priority: t.priority, time: t.time })),
        calendarCount: calendarTasks.length,
        level: user.level,
        roleSpecificDetails: routineProfile.studentDetails ||
          routineProfile.developerDetails ||
          routineProfile.teacherDetails ||
          routineProfile.athleteDetails ||
          routineProfile.jobSeekerDetails ||
          routineProfile.freelancerDetails ||
          routineProfile.customRoleDetails || {},
      },
    };

    try {
      const res = await apiFetch('/api/routine/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      clearInterval(interval);

      if (data.routine) {
        setProposal(data.routine);
        setSelectedTaskIds((data.routine.recommendedTasks || []).map((t: RecommendedRoutineTask) => t.id));
        playSound.questComplete();
        setStage('preview');
      } else {
        throw new Error('No routine returned');
      }
    } catch (err) {
      console.error('Routine synthesis fallback error:', err);
      clearInterval(interval);
      setTimeout(() => {
        playSound.questComplete();
        setStage('preview');
      }, 700);
    }
  };

  // Toggle Task Selection
  const handleToggleTaskSelection = (taskId: string) => {
    playSound.tap();
    setSelectedTaskIds(prev =>
      prev.includes(taskId) ? prev.filter(id => id !== taskId) : [...prev, taskId]
    );
  };

  // Save Task Title Edit
  const handleSaveTaskEdit = (taskId: string) => {
    if (!proposal || !editingTaskTitle.trim()) {
      setEditingTaskId(null);
      return;
    }
    playSound.tap();
    setProposal(prev => {
      if (!prev) return null;
      return {
        ...prev,
        recommendedTasks: prev.recommendedTasks.map(t =>
          t.id === taskId ? { ...t, title: editingTaskTitle.trim() } : t
        ),
      };
    });
    setEditingTaskId(null);
  };

  // Handle Changing Task Time for Conflict Resolution
  const handleChangeTaskTime = (taskId: string, newTimeStr: string) => {
    if (!proposal || !newTimeStr) return;
    playSound.tap();
    setProposal(prev => {
      if (!prev) return null;
      return {
        ...prev,
        recommendedTasks: prev.recommendedTasks.map(t =>
          t.id === taskId ? { ...t, scheduledTime: newTimeStr } : t
        ),
      };
    });
    setChangingTimeTaskId(null);
  };

  // Handle Resolution Action on a Conflict
  const handleResolveConflict = (conflict: ScheduleConflict, action: 'change_time' | 'keep_existing' | 'skip_new' | 'edit') => {
    playSound.tap();
    if (action === 'skip_new' || action === 'keep_existing') {
      setSelectedTaskIds(prev => prev.filter(id => id !== conflict.proposedTaskId));
    } else if (action === 'change_time') {
      setChangingTimeTaskId(conflict.proposedTaskId);
      const currentMin = parseSingleTimeToMinutes(conflict.proposedTime) || 18 * 60;
      setCustomNewTime(formatMinutesToTime(currentMin + 60));
    } else if (action === 'edit') {
      setStage('detailed_edit');
    }
  };

  // Adaptive Recommendation Actions
  const handleAcceptAdaptiveRecommendation = (rec: AdaptiveRoutineRecommendation) => {
    playSound.levelUp();

    // 1. Update preferred productive / evening window in routine profile
    updateRoutineProfile({
      preferredProductiveTime: `Evening Prime (${rec.suggestedNewTime})`,
    });

    // 2. Log adaptive optimization to activity history
    addActivityLog({
      type: 'routine',
      title: 'Routine Calibrated',
      detail: `Adapted ${rec.taskPatternName} schedule to ${rec.suggestedNewTime} based on completion telemetry.`,
      xpChange: 35,
    });

    // 3. Mark recommendation as resolved/dismissed
    setDismissedRecIds(prev => [...prev, rec.id]);
  };

  const handleDismissAdaptiveRecommendation = (recId: string) => {
    playSound.tap();
    setDismissedRecIds(prev => [...prev, recId]);
  };

  // User Approval Action (Creates Real Tasks into Existing Unified Task Engine)
  const handleApproveRoutine = () => {
    if (!proposal) return;
    playSound.levelUp();

    const todayStr = new Date().toISOString().split('T')[0];
    const tasksToCreate = proposal.recommendedTasks.filter(t => selectedTaskIds.includes(t.id));

    // 1. Create each approved task into the existing unified Task Engine
    tasksToCreate.forEach(t => {
      addTask({
        title: t.title,
        description: t.description,
        category: t.category,
        priority: t.priority,
        difficulty: t.difficulty,
        exp: t.expReward,
        attribute: t.statReward?.stat || 'discipline',
        statReward: t.statReward?.stat,
        date: t.date || todayStr,
        time: t.scheduledTime,
      });
    });

    // 2. Update user routine profile in context
    updateRoutineProfile({
      role,
      field,
      wakeTime,
      sleepTime,
      preferredProductiveTime: productiveWindow,
      availableFreeTime,
      fixedCommitments,
      importantResponsibilities: responsibilities,
      constraints,
    });

    // 3. Log to activity history
    addActivityLog({
      type: 'routine',
      title: 'Routine Protocol Activated',
      detail: `Approved personalized routine: ${tasksToCreate.length} active quests applied cleanly to calendar.`,
      xpChange: 50,
    });

    setStage('approved_success');
  };

  // Calculate total XP for selected tasks in preview
  const totalSelectedXp = useMemo(() => {
    if (!proposal) return 95;
    return proposal.recommendedTasks
      .filter(t => selectedTaskIds.includes(t.id))
      .reduce((sum, t) => sum + (t.expReward || 0), 0);
  }, [proposal, selectedTaskIds]);

  const focusSummary = useMemo(() => {
    const goals = user.goals || ['Study', 'Fitness', 'Discipline'];
    return goals.slice(0, 3).join(' + ');
  }, [user.goals]);

  const getAttributeColor = (attr?: StatType) => {
    switch (attr) {
      case 'strength': return 'text-red-400 bg-red-950/40 border-red-500/30';
      case 'agility': return 'text-emerald-400 bg-emerald-950/40 border-emerald-500/30';
      case 'vitality': return 'text-green-400 bg-green-950/40 border-green-500/30';
      case 'discipline': return 'text-amber-400 bg-amber-950/40 border-amber-500/30';
      case 'intelligence': return 'text-cyan-400 bg-cyan-950/40 border-cyan-500/30';
      case 'focus': return 'text-purple-400 bg-purple-950/40 border-purple-500/30';
      default: return 'text-cyan-400 bg-cyan-950/40 border-cyan-500/30';
    }
  };

  const getBlockIcon = (type: string) => {
    switch (type) {
      case 'morning': return <Sunrise className="w-4 h-4 text-amber-400" />;
      case 'work_study': return <BookOpen className="w-4 h-4 text-cyan-400" />;
      case 'exercise': return <Dumbbell className="w-4 h-4 text-red-400" />;
      case 'break': return <Coffee className="w-4 h-4 text-emerald-400" />;
      case 'personal': return <Heart className="w-4 h-4 text-pink-400" />;
      case 'evening':
      case 'wind_down': return <Moon className="w-4 h-4 text-indigo-400" />;
      default: return <Clock className="w-4 h-4 text-cyan-400" />;
    }
  };

  return (
    <div className="w-full px-4 py-4 space-y-4 animate-sys-fade pb-24 text-left select-none">
      {/* TOP HEADER & NAVIGATION HUD */}
      <div className="flex items-center justify-between border-b border-[#292A2F] pb-3">
        <button
          onClick={() => {
            playSound.tap();
            setActiveScreen('home');
          }}
          className="p-2 rounded-xl mat-surface border border-[#292A2F] text-slate-300 hover:text-[#E3E1E9] flex items-center gap-1.5 text-xs font-technical cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-cyan-400" />
          <span>Exit Routine</span>
        </button>

        {/* Tab Selector: Planner vs Performance Telemetry */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0D0E13] border border-[#292A2F] font-technical text-[10px] font-bold">
          <button
            onClick={() => {
              playSound.tap();
              setTopTab('planner');
            }}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
              topTab === 'planner'
                ? 'bg-[#D4AF37] text-[#3C2F00] shadow-sm'
                : 'text-[#99907C] hover:text-[#E3E1E9]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>AI PLANNER</span>
          </button>
          <button
            onClick={() => {
              playSound.tap();
              setTopTab('performance');
            }}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
              topTab === 'performance'
                ? 'bg-[#D4AF37] text-[#3C2F00] shadow-sm'
                : 'text-[#99907C] hover:text-[#E3E1E9]'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>TELEMETRY</span>
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* VIEW A: ROUTINE PERFORMANCE & TELEMETRY TRACKING        */}
      {/* ======================================================== */}
      {topTab === 'performance' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Performance Hero Banner */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-cyan-950/40 via-slate-900/60 to-black/80 border border-cyan-500/30 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-wider font-bold flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4" />
                ROUTINE PERFORMANCE TELEMETRY
              </span>
              <span className="text-[10px] font-technical text-emerald-400 font-bold bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-500/30">
                {performanceData.completionRate}% Completion Rate
              </span>
            </div>
            <h2 className="text-lg font-display font-bold text-[#E3E1E9] tracking-wide">
              BEHAVIORAL ADAPTATION LOGS
            </h2>
            <p className="text-xs text-[#99907C] font-body leading-relaxed">
              The System tracks your planned vs actual completions to optimize future routine windows without overwriting commitments.
            </p>
          </div>

          {/* Core Metrics 4-Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-technical text-xs">
            <div className="p-3 rounded-2xl mat-surface border border-[#292A2F] space-y-1">
              <span className="text-[9px] text-[#99907C] uppercase font-bold flex items-center gap-1">
                <CalendarDays className="w-3 h-3 text-cyan-400" /> Planned Quests
              </span>
              <div className="text-xl font-bold text-[#E3E1E9] tabular-nums">
                {performanceData.totalPlanned}
              </div>
              <span className="text-[9px] text-[#99907C]">Total Scheduled</span>
            </div>

            <div className="p-3 rounded-2xl mat-surface border border-emerald-500/30 bg-emerald-950/10 space-y-1">
              <span className="text-[9px] text-emerald-400 uppercase font-bold flex items-center gap-1">
                <CheckCheck className="w-3 h-3 text-emerald-400" /> Completed
              </span>
              <div className="text-xl font-bold text-emerald-300 tabular-nums">
                {performanceData.totalCompleted}
              </div>
              <span className="text-[9px] text-emerald-400/80">Success Rate {performanceData.completionRate}%</span>
            </div>

            <div className="p-3 rounded-2xl mat-surface border border-amber-500/30 bg-amber-950/10 space-y-1">
              <span className="text-[9px] text-amber-400 uppercase font-bold flex items-center gap-1">
                <Clock className="w-3 h-3 text-amber-400" /> Rescheduled
              </span>
              <div className="text-xl font-bold text-amber-300 tabular-nums">
                {performanceData.totalRescheduled}
              </div>
              <span className="text-[9px] text-amber-400/80">Time Shifted</span>
            </div>

            <div className="p-3 rounded-2xl mat-surface border border-purple-500/30 bg-purple-950/10 space-y-1">
              <span className="text-[9px] text-purple-400 uppercase font-bold flex items-center gap-1">
                <Zap className="w-3 h-3 text-purple-400" /> XP Earned
              </span>
              <div className="text-xl font-bold text-purple-300 tabular-nums">
                +{performanceData.totalXpEarned}
              </div>
              <span className="text-[9px] text-purple-400/80">Routine Progress</span>
            </div>
          </div>

          {/* Secondary Progress Metrics */}
          <div className="grid grid-cols-2 gap-2 font-technical text-xs">
            <div className="p-3.5 rounded-2xl mat-surface border border-[#292A2F] flex items-center justify-between">
              <div>
                <span className="text-[9px] text-[#99907C] uppercase font-bold block">Routine Streak</span>
                <span className="text-base font-bold text-orange-400 flex items-center gap-1">
                  <Flame className="w-4 h-4 fill-orange-400" />
                  {performanceData.routineStreak} DAYS
                </span>
              </div>
              <span className="text-[10px] text-cyan-300 bg-cyan-950/60 px-2 py-1 rounded-lg border border-cyan-500/30">
                Active Streak
              </span>
            </div>

            <div className="p-3.5 rounded-2xl mat-surface border border-[#292A2F] flex items-center justify-between">
              <div>
                <span className="text-[9px] text-[#99907C] uppercase font-bold block">Goal Milestones</span>
                <span className="text-base font-bold text-cyan-300 flex items-center gap-1">
                  <Target className="w-4 h-4 text-cyan-400" />
                  {performanceData.goalProgressContribution} Advanced
                </span>
              </div>
              <span className="text-[10px] text-emerald-300 bg-emerald-950/60 px-2 py-1 rounded-lg border border-emerald-500/30">
                On Track
              </span>
            </div>
          </div>

          {/* ---------------- PROACTIVE ADAPTIVE RECOMMENDATIONS ---------------- */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between border-b border-[#292A2F] pb-2">
              <h3 className="text-xs font-display font-bold text-[#E3E1E9] uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span>ADAPTIVE ROUTINE RECOMMENDATIONS</span>
              </h3>
              <span className="text-[10px] font-technical text-cyan-400 font-bold">
                {performanceData.recommendations.length} Active Directives
              </span>
            </div>

            {performanceData.recommendations.length === 0 ? (
              <div className="p-5 text-center mat-surface rounded-2xl border border-[#292A2F] space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                <h4 className="text-xs font-display font-bold text-[#E3E1E9]">Routine Windows Calibrated</h4>
                <p className="text-[11px] text-[#99907C] font-body max-w-xs mx-auto">
                  Your execution timestamps align smoothly with planned schedules. No time shift adjustments required.
                </p>
              </div>
            ) : (
              performanceData.recommendations.map(rec => (
                <div
                  key={rec.id}
                  className="p-4 rounded-2xl bg-gradient-to-br from-cyan-950/60 via-slate-900/90 to-purple-950/40 border border-cyan-400/50 shadow-[0_0_20px_rgba(6,182,212,0.2)] space-y-3 font-technical text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <span className="text-[9px] text-cyan-400 uppercase font-bold tracking-wider flex items-center gap-1">
                        <TrendingUp className="w-3 h-3" />
                        SYSTEM BEHAVIORAL SHIFT DETECTED
                      </span>
                      <h4 className="text-xs font-bold text-[#E3E1E9] font-display">
                        {rec.taskPatternName}
                      </h4>
                    </div>
                    <span className="text-[9px] text-slate-300 bg-black/60 px-2 py-0.5 rounded border border-[#292A2F]">
                      {rec.occurrencesCount} Observations
                    </span>
                  </div>

                  {/* Recommendation Quote */}
                  <div className="p-3 rounded-xl bg-black/60 border border-cyan-500/30 text-cyan-200 text-xs font-body italic leading-relaxed">
                    "{rec.message}"
                  </div>

                  {/* 3 MANDATORY BUTTONS: [ YES, UPDATE ] [ KEEP CURRENT ] [ NOT NOW ] */}
                  <div className="grid grid-cols-3 gap-2 pt-1 font-technical text-[10px] font-bold">
                    <button
                      onClick={() => handleAcceptAdaptiveRecommendation(rec)}
                      className="py-2 px-2 rounded-xl bg-[#D4AF37] hover:bg-[#F2CA50] text-[#3C2F00] uppercase tracking-wider flex items-center justify-center gap-1 shadow-sm transition-all cursor-pointer font-bold"
                    >
                      <Check className="w-3 h-3 stroke-[3]" />
                      <span>YES, UPDATE</span>
                    </button>

                    <button
                      onClick={() => handleDismissAdaptiveRecommendation(rec.id)}
                      className="py-2 px-2 rounded-xl bg-[#1E1F25] hover:bg-white/10 text-slate-300 hover:text-[#E3E1E9] border border-[#292A2F] uppercase tracking-wider flex items-center justify-center gap-1 transition-all cursor-pointer"
                    >
                      <span>KEEP CURRENT</span>
                    </button>

                    <button
                      onClick={() => handleDismissAdaptiveRecommendation(rec.id)}
                      className="py-2 px-2 rounded-xl bg-[#0D0E13] hover:bg-black/60 text-[#99907C] hover:text-slate-300 border border-[#292A2F] uppercase tracking-wider flex items-center justify-center gap-1 transition-all cursor-pointer"
                    >
                      <span>NOT NOW</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* VIEW B: ROUTINE GENERATOR & REVIEW STAGES                */}
      {/* ======================================================== */}
      {topTab === 'planner' && (
        <>
          {/* ---------------- 1. STAGE: USER DATA CONTEXT INSPECTION ---------------- */}
          {stage === 'user_data' && (
            <div className="space-y-4 animate-in fade-in duration-300">
              {/* Hero Banner */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-cyan-950/40 via-slate-900/60 to-black/80 border border-cyan-500/30 space-y-2">
                <div className="flex items-center gap-2 text-cyan-300">
                  <Cpu className="w-4 h-4 text-cyan-400" />
                  <span className="text-[10px] font-technical uppercase font-bold tracking-widest">
                    Adaptive Routine Protocol
                  </span>
                </div>
                <h1 className="text-xl font-display font-black text-[#E3E1E9] tracking-wide">
                  PERSONALIZED ROUTINE GENERATOR
                </h1>
                <p className="text-xs text-[#99907C] font-body leading-relaxed">
                  The System examines your specialization, temporal boundaries, circadian sleep schedule, and current workload to synthesize a calibrated daily routine with conflict detection.
                </p>
              </div>

              {/* Context Matrix Fields */}
              <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-3 font-technical text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-[#292A2F]">
                  <span className="text-[11px] font-bold text-[#E3E1E9] uppercase flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-cyan-400" />
                    Hunter Calibration Context
                  </span>
                  <span className="text-[10px] text-cyan-400">Level {user.level} {user.title}</span>
                </div>

                {/* Role & Field */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9px] text-[#99907C] uppercase font-bold">Role / Specialization</label>
                    <input
                      type="text"
                      value={role}
                      onChange={e => setRole(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] text-[#99907C] uppercase font-bold">Field / Domain</label>
                    <input
                      type="text"
                      value={field}
                      onChange={e => setField(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>

                {/* Sleep & Wake */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9px] text-[#99907C] uppercase font-bold flex items-center gap-1">
                      <Sunrise className="w-3 h-3 text-amber-400" /> Wake Time
                    </label>
                    <input
                      type="time"
                      value={wakeTime}
                      onChange={e => setWakeTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-technical focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] text-[#99907C] uppercase font-bold flex items-center gap-1">
                      <Moon className="w-3 h-3 text-indigo-400" /> Sleep Time
                    </label>
                    <input
                      type="time"
                      value={sleepTime}
                      onChange={e => setSleepTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-technical focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>

                {/* Productive Window & Free Time */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9px] text-[#99907C] uppercase font-bold">Peak Focus Window</label>
                    <input
                      type="text"
                      value={productiveWindow}
                      onChange={e => setProductiveWindow(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] text-[#99907C] uppercase font-bold">Daily Free Time</label>
                    <input
                      type="text"
                      value={availableFreeTime}
                      onChange={e => setAvailableFreeTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>

                {/* Commitments & Responsibilities */}
                <div className="space-y-1">
                  <label className="text-[9px] text-[#99907C] uppercase font-bold">Fixed Commitments & Schedule</label>
                  <input
                    type="text"
                    value={fixedCommitments}
                    onChange={e => setFixedCommitments(e.target.value)}
                    placeholder="e.g. 09:00 - 17:00 Lectures / Office"
                    className="w-full px-2.5 py-1.5 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] text-[#99907C] uppercase font-bold">Important Responsibilities</label>
                  <input
                    type="text"
                    value={responsibilities}
                    onChange={e => setResponsibilities(e.target.value)}
                    placeholder="e.g. Coursework, exam prep, fitness"
                    className="w-full px-2.5 py-1.5 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] text-[#99907C] uppercase font-bold">Primary Constraints / Bottlenecks</label>
                  <input
                    type="text"
                    value={constraints}
                    onChange={e => setConstraints(e.target.value)}
                    placeholder="e.g. Afternoon fatigue, commute time"
                    className="w-full px-2.5 py-1.5 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                  />
                </div>

                {/* Current Workload Live Summary */}
                <div className="p-2.5 rounded-xl bg-[#0D0E13] border border-[#292A2F] grid grid-cols-3 gap-2 text-center text-[10px]">
                  <div>
                    <span className="text-[#99907C] block text-[9px] uppercase">ACTIVE TASKS</span>
                    <span className="text-cyan-300 font-bold">{tasks.length}</span>
                  </div>
                  <div>
                    <span className="text-[#99907C] block text-[9px] uppercase">DAILY HABITS</span>
                    <span className="text-emerald-400 font-bold">{habits.length}</span>
                  </div>
                  <div>
                    <span className="text-[#99907C] block text-[9px] uppercase">CALENDAR QUESTS</span>
                    <span className="text-purple-400 font-bold">{calendarTasks.length}</span>
                  </div>
                </div>
              </div>

              {/* CTA Generate */}
              <button
                onClick={handleGenerateRoutine}
                className="w-full py-4 rounded-2xl bg-[#D4AF37] text-[#3C2F00] hover:bg-cyan-400 font-technical text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(6,182,212,0.35)] cursor-pointer active:scale-[0.99] transition-all"
              >
                <Sparkles className="w-4 h-4 fill-slate-950" />
                <span>Synthesize AI Routine Proposal</span>
              </button>
            </div>
          )}

          {/* ---------------- 2. STAGE: AI ANALYSIS IN PROGRESS ---------------- */}
          {stage === 'analyzing' && (
            <div className="py-16 space-y-6 text-center animate-in fade-in duration-300">
              <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
                <div className="absolute inset-0 rounded-full border-2 border-cyan-500/20 border-t-cyan-400 animate-spin" />
                <div className="absolute inset-2 rounded-full border border-purple-500/20 border-b-purple-400 animate-spin [animation-duration:3s]" />
                <Cpu className="w-10 h-10 text-cyan-400 animate-pulse" />
              </div>

              <div className="space-y-2">
                <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest font-bold animate-pulse block">
                  System Neural Synthesis
                </span>
                <h2 className="text-lg font-display font-black text-[#E3E1E9]">
                  ENGINEERING HUNTER ROUTINE
                </h2>
                <p className="text-xs text-cyan-200/80 font-technical max-w-xs mx-auto">
                  &gt; {loadingStep}
                </p>
              </div>
            </div>
          )}

          {/* ---------------- 3. STAGE: HIGH-IMPACT ROUTINE PREVIEW & CONFLICT CHECK ---------------- */}
          {stage === 'preview' && proposal && (
            <div className="space-y-4 animate-in fade-in duration-300">
              {/* Main Preview Card matching requested template */}
              <div className="p-5 rounded-3xl bg-gradient-to-br from-cyan-950/60 via-slate-900/90 to-black border border-cyan-400/50 shadow-[0_0_30px_rgba(6,182,212,0.2)] space-y-4">
                {/* Header Badge */}
                <div className="flex items-center justify-between border-b border-[#292A2F] pb-3">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-technical text-cyan-400 font-bold uppercase tracking-widest flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5" />
                      PERSONALIZED ROUTINE READY
                    </span>
                    <h2 className="text-lg font-display font-bold text-[#E3E1E9] uppercase tracking-wide">
                      {role}
                    </h2>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 text-xs font-technical font-bold">
                    Level {user.level}
                  </span>
                </div>

                {/* Focus Tags */}
                <div className="space-y-1">
                  <span className="text-[10px] font-technical uppercase text-[#99907C] font-bold tracking-wider block">
                    Focus Areas:
                  </span>
                  <div className="text-xs font-technical font-semibold text-cyan-300">
                    {focusSummary}
                  </div>
                </div>

                {/* Today's Plan Summary */}
                <div className="space-y-2 pt-1 border-t border-[#292A2F]">
                  <span className="text-[10px] font-technical uppercase text-[#99907C] font-bold tracking-wider flex items-center justify-between">
                    <span>Today's Plan ({selectedTaskIds.length} Objectives):</span>
                    <span className="text-emerald-400 text-[11px] font-bold">
                      Est. XP: {totalSelectedXp} XP
                    </span>
                  </span>

                  <div className="space-y-1.5 font-technical text-xs max-h-48 overflow-y-auto pr-1">
                    {proposal.recommendedTasks
                      .filter(t => selectedTaskIds.includes(t.id))
                      .map(t => (
                        <div
                          key={t.id}
                          className="p-2.5 rounded-xl bg-[#0D0E13] border border-[#292A2F] flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className="text-cyan-400 font-bold text-[11px] shrink-0">
                              {t.scheduledTime || 'Flex'}
                            </span>
                            <span className="text-[#E3E1E9] font-medium truncate">
                              {t.title}
                            </span>
                          </div>
                          <span className="text-[10px] text-emerald-300 font-bold shrink-0 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-500/30">
                            +{t.expReward} XP
                          </span>
                        </div>
                      ))}
                  </div>
                </div>

                {/* Estimated XP Pill */}
                <div className="p-3 rounded-2xl bg-cyan-950/40 border border-cyan-500/30 flex items-center justify-between font-technical text-xs">
                  <span className="text-slate-300 font-bold uppercase">Estimated Daily XP:</span>
                  <span className="text-cyan-300 font-black text-sm tabular-nums flex items-center gap-1">
                    <Zap className="w-4 h-4 fill-cyan-400 text-cyan-400" />
                    {totalSelectedXp} XP
                  </span>
                </div>
              </div>

              {/* ---------------- CONFLICT DETECTION WARNING BOX ---------------- */}
              {conflicts.length > 0 && (
                <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/60 space-y-3 shadow-[0_0_20px_rgba(245,158,11,0.2)] animate-pulse">
                  <div className="flex items-center gap-2 text-amber-300">
                    <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                    <span className="text-xs font-technical font-black uppercase tracking-widest">
                      SYSTEM WARNING: SCHEDULE CONFLICTS DETECTED ({conflicts.length})
                    </span>
                  </div>
                  <p className="text-[11px] text-[#E3E1E9] font-body">
                    The System detected overlapping commitments with your existing calendar, tasks, or sleep boundaries. Never silently overwrite an existing commitment.
                  </p>

                  <div className="space-y-2.5 pt-1">
                    {conflicts.map(conf => (
                      <div
                        key={conf.id}
                        className="p-3 rounded-xl bg-black/60 border border-amber-500/40 space-y-2 font-technical text-xs"
                      >
                        <div className="grid grid-cols-2 gap-2 text-[11px] pb-1 border-b border-[#292A2F]">
                          <div>
                            <span className="text-[#99907C] block text-[9px] uppercase font-bold">Existing Commitment:</span>
                            <span className="text-amber-200 font-bold block truncate">{conf.existingSourceTitle}</span>
                            <span className="text-[10px] text-[#99907C]">{conf.existingSourceTime}</span>
                          </div>
                          <div>
                            <span className="text-[#99907C] block text-[9px] uppercase font-bold">Proposed Routine Task:</span>
                            <span className="text-cyan-300 font-bold block truncate">{conf.proposedTaskTitle}</span>
                            <span className="text-[10px] text-[#99907C]">{conf.proposedTime}</span>
                          </div>
                        </div>

                        <p className="text-[10px] text-amber-300/90 font-body">
                          ⚠️ {conf.description}
                        </p>

                        {/* Inline Change Time Picker if active */}
                        {changingTimeTaskId === conf.proposedTaskId && (
                          <div className="flex items-center gap-2 p-2 rounded-lg bg-black/80 border border-cyan-400">
                            <span className="text-[10px] text-slate-300 uppercase font-bold">Reschedule to:</span>
                            <input
                              type="time"
                              value={customNewTime}
                              onChange={e => setCustomNewTime(e.target.value)}
                              className="px-2 py-1 rounded bg-black border border-[#34343A] text-[#E3E1E9] text-xs font-technical focus:outline-none focus:border-cyan-400"
                            />
                            <button
                              onClick={() => handleChangeTaskTime(conf.proposedTaskId, customNewTime)}
                              className="px-2.5 py-1 bg-[#D4AF37] text-[#3C2F00] font-bold rounded text-[10px] uppercase"
                            >
                              Save Slot
                            </button>
                          </div>
                        )}

                        {/* Conflict Resolution Action Options */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                          <button
                            onClick={() => handleResolveConflict(conf, 'change_time')}
                            className="py-1.5 px-2 rounded-lg bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-200 font-technical text-[10px] font-bold uppercase transition-all cursor-pointer"
                          >
                            [ CHANGE TIME ]
                          </button>
                          <button
                            onClick={() => handleResolveConflict(conf, 'keep_existing')}
                            className="py-1.5 px-2 rounded-lg bg-[#1E1F25] hover:bg-white/10 border border-[#292A2F] text-slate-300 font-technical text-[10px] font-bold uppercase transition-all cursor-pointer"
                          >
                            [ KEEP EXISTING ]
                          </button>
                          <button
                            onClick={() => handleResolveConflict(conf, 'skip_new')}
                            className="py-1.5 px-2 rounded-lg bg-amber-950/80 hover:bg-amber-900 border border-amber-500/40 text-amber-200 font-technical text-[10px] font-bold uppercase transition-all cursor-pointer"
                          >
                            [ SKIP NEW TASK ]
                          </button>
                          <button
                            onClick={() => handleResolveConflict(conf, 'edit')}
                            className="py-1.5 px-2 rounded-lg bg-purple-950/80 hover:bg-purple-900 border border-purple-500/40 text-purple-200 font-technical text-[10px] font-bold uppercase transition-all cursor-pointer"
                          >
                            [ EDIT ROUTINE ]
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ---------------- 4 MANDATORY ACTION BUTTONS ---------------- */}
              <div className="space-y-2 pt-2">
                {/* 1. APPLY ROUTINE BUTTON */}
                <button
                  disabled={selectedTaskIds.length === 0}
                  onClick={handleApproveRoutine}
                  className={`w-full py-4 rounded-2xl font-technical text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(6,182,212,0.4)] cursor-pointer transition-all ${
                    selectedTaskIds.length > 0
                      ? 'bg-[#D4AF37] text-[#3C2F00] hover:bg-cyan-400 active:scale-[0.99]'
                      : 'bg-[#1E1F25] text-[#99907C] border border-[#292A2F] cursor-not-allowed'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>[ APPLY ROUTINE ]</span>
                </button>

                {/* 2. EDIT BUTTON */}
                <button
                  onClick={() => {
                    playSound.tap();
                    setStage('detailed_edit');
                  }}
                  className="w-full py-3 rounded-2xl bg-[#1E1F25] hover:bg-white/10 text-cyan-300 hover:text-[#E3E1E9] border border-cyan-500/30 font-technical text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Sliders className="w-4 h-4" />
                  <span>[ EDIT FULL PROTOCOL ]</span>
                </button>

                {/* 3. REGENERATE & 4. CANCEL BUTTONS */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleGenerateRoutine}
                    className="py-3 rounded-2xl bg-purple-950/60 hover:bg-purple-900 text-purple-200 border border-purple-500/40 font-technical text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>[ REGENERATE ]</span>
                  </button>

                  <button
                    onClick={() => {
                      playSound.tap();
                      setActiveScreen('home');
                    }}
                    className="py-3 rounded-2xl bg-[#0D0E13] hover:bg-red-950/40 text-[#99907C] hover:text-red-300 border border-[#292A2F] hover:border-red-500/30 font-technical text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>[ CANCEL ]</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ---------------- 4. STAGE: DETAILED ROUTINE EDITING ---------------- */}
          {stage === 'detailed_edit' && proposal && (
            <div className="space-y-4 animate-in fade-in duration-300">
              {/* Sub-tab Navigation */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0D0E13] border border-[#292A2F] font-technical text-xs">
                <button
                  onClick={() => {
                    playSound.tap();
                    setActiveTab('timeline');
                  }}
                  className={`py-2 rounded-lg text-center font-bold transition-all cursor-pointer ${
                    activeTab === 'timeline'
                      ? 'bg-[#D4AF37] text-[#3C2F00] shadow-sm'
                      : 'text-[#99907C] hover:text-[#E3E1E9]'
                  }`}
                >
                  Timeline
                </button>
                <button
                  onClick={() => {
                    playSound.tap();
                    setActiveTab('weekly');
                  }}
                  className={`py-2 rounded-lg text-center font-bold transition-all cursor-pointer ${
                    activeTab === 'weekly'
                      ? 'bg-[#D4AF37] text-[#3C2F00] shadow-sm'
                      : 'text-[#99907C] hover:text-[#E3E1E9]'
                  }`}
                >
                  Weekly
                </button>
                <button
                  onClick={() => {
                    playSound.tap();
                    setActiveTab('tasks');
                  }}
                  className={`py-2 rounded-lg text-center font-bold transition-all cursor-pointer ${
                    activeTab === 'tasks'
                      ? 'bg-[#D4AF37] text-[#3C2F00] shadow-sm'
                      : 'text-[#99907C] hover:text-[#E3E1E9]'
                  }`}
                >
                  Quests ({selectedTaskIds.length})
                </button>
              </div>

              {/* TAB 1: DAILY TIMELINE */}
              {activeTab === 'timeline' && (
                <div className="space-y-3 animate-in fade-in duration-200">
                  {[
                    { title: '🌅 Morning Prime Protocol', blocks: proposal.blocks?.morningRoutine || [] },
                    { title: '⚡ Work & Study Execution Blocks', blocks: proposal.blocks?.workStudyBlocks || [] },
                    { title: '☕ Strategic Breaks & Recovery', blocks: proposal.blocks?.breaksAndRecovery || [] },
                    { title: '🏋️ Physical Conditioning Routine', blocks: proposal.blocks?.exerciseRoutine || [] },
                    { title: '🌿 Personal Leisure & Discretionary', blocks: proposal.blocks?.personalLeisureTime || [] },
                    { title: '🌙 Evening & Wind-Down Protocol', blocks: proposal.blocks?.eveningRoutine || [] },
                  ].map(section => (
                    <div key={section.title} className="space-y-2">
                      <h3 className="text-[11px] font-technical uppercase font-bold text-cyan-300/90 tracking-wider">
                        {section.title}
                      </h3>
                      <div className="space-y-2">
                        {section.blocks.map(block => (
                          <div
                            key={block.id}
                            className="p-3 rounded-xl mat-surface border border-[#292A2F] space-y-1.5 transition-all hover:border-[#34343A]"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                {getBlockIcon(block.blockType)}
                                <span className="text-xs font-bold text-[#E3E1E9] font-display">
                                  {block.title}
                                </span>
                              </div>
                              <span className="text-[10px] font-technical text-cyan-400 font-bold px-2 py-0.5 rounded-md bg-cyan-950/40 border border-cyan-500/20">
                                {block.timeWindow}
                              </span>
                            </div>

                            <p className="text-[11px] text-[#99907C] font-body leading-relaxed">
                              {block.description}
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              {block.productivityTechnique && (
                                <span className="text-[9px] font-technical text-purple-300 bg-purple-950/40 border border-purple-500/30 px-2 py-0.5 rounded">
                                  {block.productivityTechnique}
                                </span>
                              )}
                              {block.targetAttribute && (
                                <span
                                  className={`text-[9px] font-technical px-2 py-0.5 rounded border capitalize ${getAttributeColor(
                                    block.targetAttribute
                                  )}`}
                                >
                                  +{block.targetAttribute}
                                </span>
                              )}
                              {block.habitsAnchored?.map(h => (
                                <span
                                  key={h}
                                  className="text-[9px] font-technical text-emerald-300 bg-emerald-950/40 border border-emerald-500/30 px-2 py-0.5 rounded"
                                >
                                  ⚓ {h}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* TAB 2: WEEKLY MATRIX */}
              {activeTab === 'weekly' && (
                <div className="space-y-2 animate-in fade-in duration-200">
                  {(proposal.weeklyStructure || []).map((day: WeeklyDayStructure) => (
                    <div
                      key={day.dayName}
                      className="p-3 rounded-xl mat-surface border border-[#292A2F] flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#E3E1E9] font-display uppercase">
                            {day.dayName}
                          </span>
                          <span
                            className={`text-[9px] font-technical px-2 py-0.5 rounded-full border uppercase font-bold ${
                              day.intensity === 'High'
                                ? 'text-red-400 bg-red-950/40 border-red-500/30'
                                : day.intensity === 'Medium'
                                ? 'text-amber-400 bg-amber-950/40 border-amber-500/30'
                                : 'text-emerald-400 bg-emerald-950/40 border-emerald-500/30'
                            }`}
                          >
                            {day.intensity} Intensity
                          </span>
                        </div>
                        <div className="text-[11px] font-technical text-cyan-300 font-semibold">
                          {day.focusTheme}
                        </div>
                        <p className="text-[10px] text-[#99907C] font-body">
                          {day.keyBlocksSummary}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* TAB 3: RECOMMENDED GAMIFIED TASKS */}
              {activeTab === 'tasks' && (
                <div className="space-y-3 animate-in fade-in duration-200">
                  <div className="text-[11px] font-technical text-[#99907C] flex items-center justify-between">
                    <span>Select or edit proposed routine tasks:</span>
                    <span className="text-cyan-400 font-bold">
                      {selectedTaskIds.length} / {proposal.recommendedTasks?.length || 0} Active
                    </span>
                  </div>

                  {(proposal.recommendedTasks || []).map((t: RecommendedRoutineTask) => {
                    const isSelected = selectedTaskIds.includes(t.id);
                    const isEditing = editingTaskId === t.id;

                    return (
                      <div
                        key={t.id}
                        className={`p-3.5 rounded-xl border transition-all ${
                          isSelected
                            ? 'mat-surface border-cyan-400/60 shadow-[0_0_12px_rgba(6,182,212,0.15)]'
                            : 'bg-[#0D0E13] border-[#292A2F] opacity-60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            onClick={() => handleToggleTaskSelection(t.id)}
                            className="flex items-start gap-2.5 text-left flex-1 cursor-pointer"
                          >
                            <div
                              className={`w-4 h-4 rounded-md border mt-0.5 flex items-center justify-center transition-colors shrink-0 ${
                                isSelected
                                  ? 'bg-cyan-500 border-cyan-400 text-[#3C2F00]'
                                  : 'border-white/30'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>

                            <div className="space-y-1">
                              {isEditing ? (
                                <div
                                  className="flex items-center gap-2"
                                  onClick={e => e.stopPropagation()}
                                >
                                  <input
                                    type="text"
                                    value={editingTaskTitle}
                                    onChange={e => setEditingTaskTitle(e.target.value)}
                                    autoFocus
                                    className="px-2 py-1 rounded bg-black border border-cyan-400 text-[#E3E1E9] text-xs font-body focus:outline-none"
                                  />
                                  <button
                                    onClick={() => handleSaveTaskEdit(t.id)}
                                    className="px-2 py-1 bg-[#D4AF37] text-[#3C2F00] rounded text-[10px] font-bold"
                                  >
                                    Save
                                  </button>
                                </div>
                              ) : (
                                <h4 className="text-xs font-bold text-[#E3E1E9] font-display">
                                  {t.title}
                                </h4>
                              )}
                              <p className="text-[11px] text-[#99907C] font-body leading-relaxed">
                                {t.description}
                              </p>
                            </div>
                          </button>

                          {!isEditing && (
                            <button
                              onClick={() => {
                                playSound.tap();
                                setEditingTaskId(t.id);
                                setEditingTaskTitle(t.title);
                              }}
                              className="p-1 rounded text-[#99907C] hover:text-cyan-300 transition-colors"
                              title="Edit Task Title"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {/* Task Badges */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 mt-2 border-t border-[#292A2F] font-technical text-[9px]">
                          <span className="px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 font-bold border border-cyan-500/30">
                            Rank {t.difficulty}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 font-bold border border-emerald-500/30">
                            +{t.expReward} EXP
                          </span>
                          {t.statReward && (
                            <span
                              className={`px-1.5 py-0.5 rounded border capitalize ${getAttributeColor(
                                t.statReward.stat
                              )}`}
                            >
                              +{t.statReward.amount} {t.statReward.stat}
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 rounded bg-[#1E1F25] text-slate-300">
                            {t.category}
                          </span>
                          {t.scheduledTime && (
                            <span className="px-1.5 py-0.5 rounded bg-[#1E1F25] text-slate-300 flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" />
                              {t.scheduledTime}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Return to Preview Button */}
              <button
                onClick={() => {
                  playSound.tap();
                  setStage('preview');
                }}
                className="w-full py-3.5 rounded-2xl bg-[#D4AF37] text-[#3C2F00] font-technical text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <span>Return to Preview & Approve</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* ---------------- 5. STAGE: APPROVED & APPLIED SUCCESS ---------------- */}
          {stage === 'approved_success' && (
            <div className="py-8 space-y-6 text-center animate-in fade-in zoom-in-95 duration-300">
              <div className="w-16 h-16 rounded-2xl bg-cyan-950/60 border border-cyan-400 flex items-center justify-center mx-auto shadow-[0_0_24px_rgba(6,182,212,0.4)]">
                <CheckCircle2 className="w-8 h-8 text-cyan-400" />
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest font-bold block">
                  Protocol Initialized
                </span>
                <h2 className="text-2xl font-display font-black text-[#E3E1E9]">
                  ROUTINE ACTIVATED
                </h2>
                <p className="text-xs text-[#99907C] font-body max-w-xs mx-auto">
                  Your personalized system schedule and approved quests have been loaded into your Command Center and Daily Tasks matrix without conflicting commitments.
                </p>
              </div>

              <div className="space-y-2 pt-4">
                <button
                  onClick={() => {
                    playSound.tap();
                    setActiveScreen('calendar');
                  }}
                  className="w-full py-3.5 rounded-2xl bg-[#D4AF37] text-[#3C2F00] hover:bg-cyan-400 font-technical text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(6,182,212,0.3)] cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  <span>View In Daily Command Center</span>
                </button>

                <button
                  onClick={() => {
                    playSound.tap();
                    setActiveScreen('tasks');
                  }}
                  className="w-full py-3 rounded-2xl bg-[#1E1F25] hover:bg-white/10 text-slate-300 hover:text-[#E3E1E9] border border-[#292A2F] font-technical text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  <span>View Active Tasks List</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
