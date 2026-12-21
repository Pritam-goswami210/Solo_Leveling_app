// ---------------------------------------------------------------------------
// Smart notification engine.
//
// Deterministic: decides *whether* and *when* a notification should fire,
// based only on real saved state. It never invents progress.
//
// Design constraints:
//  - Helpful, not constant. Every category can be switched off individually.
//  - Quiet hours are respected absolutely unless explicitly overridden.
//  - Rate-limited, so opening the app repeatedly cannot spam the hunter.
//  - No web push / service worker: this is an in-app scheduler, so it adds
//    essentially nothing to the mobile bundle.
// ---------------------------------------------------------------------------

export type NotificationKind =
  | 'dailyBriefing'
  | 'questReminder'
  | 'deadlineWarning'
  | 'streakRisk'
  | 'levelUp'
  | 'achievement'
  | 'weeklyReport'
  | 'goalDeadline'
  | 'inactivity'
  | 'dungeonAvailable'
  | 'skillAvailable';

export type NotificationPriority = 'low' | 'normal' | 'high' | 'critical';

export interface NotificationSettings {
  dailyBriefing: boolean;
  questReminder: boolean;
  deadlineWarning: boolean;
  streakRisk: boolean;
  levelUp: boolean;
  achievement: boolean;
  weeklyReport: boolean;
  goalDeadline: boolean;
  inactivity: boolean;
  dungeonAvailable: boolean;
  skillAvailable: boolean;
  /** "HH:MM" 24h local time. */
  quietHoursStart: string;
  quietHoursEnd: string;
  /** "HH:MM" 24h local time for the daily briefing. */
  briefingTime: string;
  /** "HH:MM" 24h local time for the weekly report. */
  weeklyReportDay: string;
  /** Minimum minutes between any two notifications. */
  minIntervalMinutes: number;
  /** 1 = polite, 2 = normal, 3 = persistent. Caps how often we nudge. */
  frequencyLevel: 1 | 2 | 3;
  masterEnabled: boolean;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  dailyBriefing: true,
  questReminder: true,
  deadlineWarning: true,
  streakRisk: true,
  levelUp: true,
  achievement: true,
  weeklyReport: true,
  goalDeadline: true,
  inactivity: false,
  dungeonAvailable: false,
  skillAvailable: true,
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  briefingTime: '08:00',
  weeklyReportDay: 'Sunday',
  minIntervalMinutes: 30,
  frequencyLevel: 2,
  masterEnabled: true,
};

export interface ScheduledNotification {
  kind: NotificationKind;
  title: string;
  body: string;
  priority: NotificationPriority;
  /** Epoch ms at which this becomes eligible. */
  eligibleAt: number;
  reason: string;
}

export interface NotificationState {
  /** Last time each kind fired, epoch ms. */
  lastFired: Partial<Record<NotificationKind, number>>;
  /** Last time any notification fired, epoch ms. */
  lastAnyFired: number;
  /** Date strings (YYYY-MM-DD) on which a briefing was already sent. */
  briefingDates: string[];
  /** Date strings on which a weekly report was already sent. */
  reportDates: string[];
}

export const DEFAULT_NOTIFICATION_STATE: NotificationState = {
  lastFired: {},
  lastAnyFired: 0,
  briefingDates: [],
  reportDates: [],
};

export interface NotificationInput {
  now: number;
  settings: NotificationSettings;
  state: NotificationState;
  user: { name: string; level: number };
  todayStr: string;
  pendingTasks: number;
  completedToday: number;
  tasksDueToday: number;
  overdueTasks: number;
  currentStreak: number;
  lastActiveDate: string | null;
  unspentSkillPoints: number;
  lockedButAvailableSkills: number;
  newUnlockedDungeons: number;
  goalsOverdue: number;
  recentAchievement: string | null;
  justLeveledUpTo: number | null;
}

function parseHHMM(value: string): number {
  const [h, m] = (value || '00:00').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

/** True when `now` falls inside the configured quiet hours (handles wrapping midnight). */
export function isQuietHours(now: number, settings: NotificationSettings): boolean {
  const d = new Date(now);
  const current = d.getHours() * 60 + d.getMinutes();
  const start = parseHHMM(settings.quietHoursStart);
  const end = parseHHMM(settings.quietHoursEnd);

  if (start === end) return false;

  // Quiet window wraps past midnight when start > end.
  return start > end ? current >= start || current < end : current >= start && current < end;
}

/**
 * Only `critical` notifications may cross quiet hours, and even then the
 * streak risk one waits until the quiet period ends unless it is critical.
 */
function bypassesQuietHours(kind: NotificationKind, priority: NotificationPriority): boolean {
  return kind === 'streakRisk' && priority === 'critical';
}

/** Per-frequency-level multipliers on how long we wait before repeating a kind. */
function getRepeatCooldownMinutes(kind: NotificationKind, frequencyLevel: 1 | 2 | 3): number {
  const base: Record<NotificationKind, number> = {
    dailyBriefing: 60 * 20,
    questReminder: 60 * 3,
    deadlineWarning: 60 * 4,
    streakRisk: 60 * 6,
    levelUp: 0,
    achievement: 0,
    weeklyReport: 60 * 24,
    goalDeadline: 60 * 12,
    inactivity: 60 * 48,
    dungeonAvailable: 60 * 12,
    skillAvailable: 60 * 8,
  };

  const multiplier = frequencyLevel === 1 ? 2 : frequencyLevel === 3 ? 0.5 : 1;
  return base[kind] * multiplier;
}

function isKindEnabled(kind: NotificationKind, settings: NotificationSettings): boolean {
  return settings.masterEnabled && settings[kind] === true;
}

/**
 * Evaluate every notification rule and return the candidates that are
 * currently eligible to fire. Pure: does not mutate `state`.
 */
export function evaluateNotifications(input: NotificationInput): ScheduledNotification[] {
  const {
    now,
    settings,
    state,
    user,
    todayStr,
    pendingTasks,
    completedToday,
    tasksDueToday,
    overdueTasks,
    currentStreak,
    lastActiveDate,
    unspentSkillPoints,
    lockedButAvailableSkills,
    newUnlockedDungeons,
    goalsOverdue,
    recentAchievement,
    justLeveledUpTo,
  } = input;

  const candidates: ScheduledNotification[] = [];
  const quiet = isQuietHours(now, settings);

  const push = (
    kind: NotificationKind,
    priority: NotificationPriority,
    title: string,
    body: string,
    reason: string
  ) => {
    if (!isKindEnabled(kind, settings)) return;

    // Quiet hours gate everything except a genuinely critical streak warning.
    if (quiet && !bypassesQuietHours(kind, priority)) return;

    // Global rate limit between any two notifications.
    if (state.lastAnyFired && now - state.lastAnyFired < settings.minIntervalMinutes * 60_000) {
      return;
    }

    // Per-kind cooldown.
    const last = state.lastFired[kind];
    if (last) {
      const cooldownMs = getRepeatCooldownMinutes(kind, settings.frequencyLevel) * 60_000;
      if (now - last < cooldownMs) return;
    }

    candidates.push({ kind, title, body, priority, eligibleAt: now, reason });
  };

  // --- Level up (highest priority, fires immediately) ------------------------
  if (justLeveledUpTo !== null) {
    push(
      'levelUp',
      'high',
      'LEVEL UP',
      `You reached Level ${justLeveledUpTo}${unspentSkillPoints > 0 ? `, with ${unspentSkillPoints} skill point to spend.` : '.'}`,
      'Level threshold crossed'
    );
  }

  // --- Achievement ----------------------------------------------------------
  if (recentAchievement) {
    push(
      'achievement',
      'normal',
      'ACHIEVEMENT UNLOCKED',
      recentAchievement,
      'Achievement condition satisfied'
    );
  }

  // --- Skill points waiting -------------------------------------------------
  if (unspentSkillPoints > 0 || lockedButAvailableSkills > 0) {
    push(
      'skillAvailable',
      'low',
      'SKILL POINTS AVAILABLE',
      unspentSkillPoints > 0
        ? `${unspentSkillPoints} skill point${unspentSkillPoints === 1 ? '' : 's'} unspent.`
        : `${lockedButAvailableSkills} skill${lockedButAvailableSkills === 1 ? ' is' : 's are'} ready to unlock.`,
      'Unspent progression currency'
    );
  }

  // --- Deadline warnings ----------------------------------------------------
  if (overdueTasks > 0) {
    push(
      'deadlineWarning',
      overdueTasks > 2 ? 'high' : 'normal',
      'OVERDUE OBJECTIVES',
      `${overdueTasks} objective${overdueTasks === 1 ? '' : 's'} past due. Reschedule or cancel them.`,
      'Objectives past their date'
    );
  }

  // --- Goal deadlines -------------------------------------------------------
  if (goalsOverdue > 0) {
    push(
      'goalDeadline',
      'normal',
      'GOAL DEADLINE PASSED',
      `${goalsOverdue} goal${goalsOverdue === 1 ? '' : 's'} past deadline. Consider adjusting or closing them.`,
      'Goal end date passed'
    );
  }

  // --- Streak at risk -------------------------------------------------------
  // Only meaningful late in the day: a morning warning is just noise.
  const hour = new Date(now).getHours();
  if (currentStreak >= 2 && tasksDueToday > 0 && completedToday === 0 && hour >= 17) {
    push(
      'streakRisk',
      'critical',
      'STREAK AT RISK',
      `Your ${currentStreak}-day streak breaks tonight with ${tasksDueToday} objective${tasksDueToday === 1 ? '' : 's'} untouched.`,
      'No activity recorded and objectives still open'
    );
  }

  // --- Quest reminder -------------------------------------------------------
  if (pendingTasks > 0 && tasksDueToday === 0 && completedToday > 0) {
    push(
      'questReminder',
      'low',
      'OPEN OBJECTIVES',
      `${pendingTasks} objective${pendingTasks === 1 ? '' : 's'} still open.`,
      'Unfinished objectives remain'
    );
  }

  // --- Daily briefing -------------------------------------------------------
  const briefingDue = !state.briefingDates.includes(todayStr);
  if (briefingDue && tasksDueToday + pendingTasks > 0) {
    const d = new Date(now);
    const minutesNow = d.getHours() * 60 + d.getMinutes();
    if (minutesNow >= parseHHMM(settings.briefingTime)) {
      push(
        'dailyBriefing',
        'normal',
        'DAILY BRIEFING',
        `${tasksDueToday} objective${tasksDueToday === 1 ? '' : 's'} due today, ${pendingTasks} still open.`,
        'Briefing time reached'
      );
    }
  }

  // --- Weekly report --------------------------------------------------------
  const todayName = new Date(now).toLocaleDateString('en-GB', { weekday: 'long' });
  if (!state.reportDates.includes(todayStr) && todayName === settings.weeklyReportDay) {
    push(
      'weeklyReport',
      'normal',
      'WEEKLY EVALUATION',
      'Your weekly performance report is ready in Analytics.',
      'Weekly report day'
    );
  }

  // --- Dungeon availability -------------------------------------------------
  if (newUnlockedDungeons > 0) {
    push(
      'dungeonAvailable',
      'normal',
      'DUNGEON UNLOCKED',
      `${newUnlockedDungeons} gate${newUnlockedDungeons === 1 ? '' : 's'} now available at your rank.`,
      'Rank gate threshold crossed'
    );
  }

  // --- Inactivity -----------------------------------------------------------
  if (lastActiveDate && lastActiveDate !== todayStr) {
    const daysSince = Math.floor(
      (now - new Date(lastActiveDate).getTime()) / (24 * 60 * 60 * 1000)
    );
    if (daysSince >= 3) {
      push(
        'inactivity',
        'low',
        'SYSTEM IDLE',
        `No activity recorded for ${daysSince} days. Start with one small objective.`,
        'Days since last recorded activity'
      );
    }
  }

  // Highest priority first, then earliest deadline.
  const priorityWeight: Record<NotificationPriority, number> = {
    critical: 0,
    high: 1,
    normal: 2,
    low: 3,
  };
  candidates.sort((a, b) => priorityWeight[a.priority] - priorityWeight[b.priority]);

  return candidates;
}

/**
 * Select at most one notification to show now, and return the updated state.
 * At most one per evaluation keeps the UI from stacking banners on mobile.
 */
export function consumeNotification(
  candidates: ScheduledNotification[],
  state: NotificationState,
  now: number
): { notification: ScheduledNotification | null; nextState: NotificationState } {
  if (candidates.length === 0) return { notification: null, nextState: state };

  const chosen = candidates[0];
  const todayStr = new Date(now).toISOString().split('T')[0];

  const briefingDates =
    chosen.kind === 'dailyBriefing' && !state.briefingDates.includes(todayStr)
      ? [...state.briefingDates, todayStr]
      : state.briefingDates;

  const reportDates =
    chosen.kind === 'weeklyReport' && !state.reportDates.includes(todayStr)
      ? [...state.reportDates, todayStr]
      : state.reportDates;

  return {
    notification: chosen,
    nextState: {
      lastFired: { ...state.lastFired, [chosen.kind]: now },
      lastAnyFired: now,
      briefingDates: briefingDates.slice(-14),
      reportDates: reportDates.slice(-8),
    },
  };
}

/** Merge persisted settings over defaults, tolerating partial older payloads. */
export function normaliseNotificationSettings(
  stored: Partial<NotificationSettings> | null | undefined
): NotificationSettings {
  return { ...DEFAULT_NOTIFICATION_SETTINGS, ...(stored || {}) };
}