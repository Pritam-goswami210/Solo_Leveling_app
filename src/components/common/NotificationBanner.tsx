import React, { useEffect, useRef, useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import {
  consumeNotification,
  evaluateNotifications,
  isQuietHours,
  NotificationInput,
  ScheduledNotification,
} from '../../logic/notificationEngine';
import {
  Bell,
  X,
  Flame,
  Trophy,
  Clock,
  AlertTriangle,
  Target,
  Sparkles,
  Skull,
  Brain,
  Sun,
  Zap,
  Moon,
} from 'lucide-react';

const KIND_ICONS: Record<string, React.ReactNode> = {
  levelUp: <Sparkles className="w-4 h-4" />,
  achievement: <Trophy className="w-4 h-4" />,
  skillAvailable: <Brain className="w-4 h-4" />,
  deadlineWarning: <Clock className="w-4 h-4" />,
  goalDeadline: <Target className="w-4 h-4" />,
  streakRisk: <Flame className="w-4 h-4" />,
  questReminder: <Bell className="w-4 h-4" />,
  dailyBriefing: <Sun className="w-4 h-4" />,
  weeklyReport: <Zap className="w-4 h-4" />,
  dungeonAvailable: <Skull className="w-4 h-4" />,
  inactivity: <AlertTriangle className="w-4 h-4" />,
};

const PRIORITY_TONES: Record<string, string> = {
  critical: 'border-[#FFB4AB]/60 bg-[#2A1015]/90 text-[#FFB4AB]',
  high: 'border-[#E3C46B]/50 bg-[#241F0E]/90 text-[#E3C46B]',
  normal: 'border-[#4D4635] bg-[#1E1F25]/90 text-[#F2CA50]',
  low: 'border-[#4D4635] bg-[#1A1B21]/90 text-on-surface',
};

/**
 * In-app System notification banner.
 *
 * Renders at most one banner at a time and evaluates on a slow interval, so it
 * costs nothing on a phone. It does not use web push, so no service worker or
 * extra permission prompt is required.
 */
export const NotificationBanner: React.FC = () => {
  const system = useSystem();
  const [visible, setVisible] = useState<ScheduledNotification | null>(null);
  const lastEvaluatedRef = useRef<number>(0);

  useEffect(() => {
    const evaluate = () => {
      const now = Date.now();
      // Do not re-evaluate more than once per 60s.
      if (now - lastEvaluatedRef.current < 60_000) return;
      lastEvaluatedRef.current = now;

      const settings = system.notificationSettings;
      const state = system.notificationState;

      const todayStr = new Date(now).toISOString().split('T')[0];

      const pendingTasks = (system.tasks || []).filter((t: any) => !t.completed).length;
      const tasksDueToday = (system.tasks || []).filter(
        (t: any) => !t.completed && (t.date === todayStr || !t.date)
      ).length;
      const overdueTasks = (system.tasks || []).filter(
        (t: any) => !t.completed && t.date && t.date < todayStr
      ).length;
      const completedToday = (system.tasks || []).filter((t: any) => {
        if (!t.completed) return false;
        const d = t.completedAt || t.completionTimestamp || t.date;
        return d === todayStr;
      }).length;

      const lockedAvailable = (system.skillTrees || [])
        .flatMap((t: any) => t.nodes)
        .filter((n: any) => n.canUnlock).length;

      const goalsOverdue = (system.goals || []).filter((g: any) => {
        const end = (g as any).endDate;
        return end && end < todayStr && !g.completed;
      }).length;

      // Most recent recorded activity date.
      const activityDates = [
        ...(system.activityHistory || []).map((h: any) => (h.timestamp || '').split('T')[0]),
        ...(system.tasks || [])
          .filter((t: any) => t.completed)
          .map((t: any) => t.completedAt || t.completionTimestamp || t.date || ''),
      ].filter(Boolean);
      const lastActiveDate = activityDates.length
        ? activityDates.sort().reverse()[0]
        : null;

      const input: NotificationInput = {
        now,
        settings,
        state,
        user: { name: system.user.name, level: system.user.level },
        todayStr,
        pendingTasks,
        completedToday,
        tasksDueToday,
        overdueTasks,
        currentStreak: system.categoryStreaks?.overall || 0,
        lastActiveDate,
        unspentSkillPoints: system.skillState?.unspentPoints || 0,
        lockedButAvailableSkills: lockedAvailable,
        newUnlockedDungeons: (system.dungeonGates || []).filter(
          (g: any) => !g.cleared && system.user.level >= g.minLevelRequired
        ).length,
        goalsOverdue,
        recentAchievement: null,
        justLeveledUpTo: null,
      };

      const candidates = evaluateNotifications(input);
      const { notification, nextState } = consumeNotification(candidates, state, now);

      if (notification) {
        system.persistNotificationState(nextState);
        setVisible(notification);
      }
    };

    // Evaluate shortly after mount, then every 60 seconds.
    const initial = setTimeout(evaluate, 3000);
    const interval = setInterval(evaluate, 60_000);
    return () => {
      clearTimeout(initial);
      clearInterval(interval);
    };
  }, [system]);

  // Auto-dismiss after a few seconds.
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setVisible(null), 7000);
    return () => clearTimeout(timer);
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="fixed top-[calc(env(safe-area-inset-top,0px)+72px)] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1rem)] max-w-md px-2 animate-sys-fade">
      <div
        className={`relative overflow-hidden rounded-xl border px-3.5 py-3 shadow-[0_0_24px_rgba(0,0,0,0.7)] backdrop-blur-xl ${
          PRIORITY_TONES[visible.priority] || PRIORITY_TONES.low
        }`}
      >
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#F2CA50] to-transparent opacity-70" />
        <div className="flex items-start gap-2.5">
          <div className="shrink-0 mt-0.5">{KIND_ICONS[visible.kind] || <Bell className="w-4 h-4" />}</div>
          <div className="min-w-0 flex-1">
            <p className="font-technical font-bold text-[10px] uppercase tracking-widest opacity-80">
              [SYSTEM NOTIFICATION]
            </p>
            <p className="text-xs font-body font-semibold mt-0.5 truncate">{visible.title}</p>
            <p className="text-[11px] font-body opacity-90 mt-0.5 leading-relaxed">
              {visible.body}
            </p>
          </div>
          <button
            onClick={() => setVisible(null)}
            className="shrink-0 p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5 opacity-70" />
          </button>
        </div>
      </div>
    </div>
  );
};

/** Small indicator showing whether the hunter is currently inside quiet hours. */
export const QuietHoursIndicator: React.FC = () => {
  const { notificationSettings } = useSystem();
  const [quiet, setQuiet] = useState(false);

  useEffect(() => {
    const check = () => setQuiet(isQuietHours(Date.now(), notificationSettings));
    check();
    const timer = setInterval(check, 60_000);
    return () => clearInterval(timer);
  }, [notificationSettings]);

  if (!quiet) return null;

  return (
    <span className="px-2 py-0.5 rounded-lg bg-slate-800/80 border border-[#292A2F] text-[9px] font-technical text-[#99907C] flex items-center gap-1">
      <Moon className="w-2.5 h-2.5" />
      Quiet Hours
    </span>
  );
};