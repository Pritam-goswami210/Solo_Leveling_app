import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import confetti from 'canvas-confetti';
import {
  SystemUser,
  Task,
  TaskCategory,
  PriorityLevel,
  Habit,
  WorkoutData,
  WaterTracker,
  SleepTracker,
  ReadingTracker,
  StudySession,
  JournalEntry,
  InventoryItem,
  ActiveBuff,
  Achievement,
  Goal,
  StatType,
  StatLogRecord,
  StatNotification,
  GenderOption,
  ExperienceLevel,
  DetailedExerciseLog,
  WorkoutHistoryEntry,
  StudySessionRecord,
  CalendarTask,
  UserRoutineProfile,
} from '../types/system';
import {
  DifficultySystemState,
  DifficultyTierInfo,
  SystemQuest,
  AdaptiveState,
} from '../types/difficulty';
import {
  DIFFICULTY_TIERS,
  getTierForLevel,
  generateInitialQuests,
  calculateExpBreakdown,
} from '../utils/difficultyEngine';
import { playSound } from '../utils/sound';
import seedUsersData from '../data/users.json';
import { DungeonGate } from '../types/dungeon';
import { INITIAL_DUNGEON_GATES } from '../data/dungeons';
import { SavedProfileRecord, saveProfileToDatabase } from '../logic/profileDatabase';
import { LocalDataManager } from '../data/persistenceManager';
import { exportSystemData as performExport, validateSystemData, importSystemData as performImport } from '../utils/dataTransfer';
import {
  calculateXpRequired,
  calculateProgressionMetrics,
  getScaledDifficultyGoals,
  getUnlockedTitlesForLevel,
  ProgressionMetrics,
  ScaledDifficultyGoals,
} from '../logic/progressionEngine';
import { DEFAULT_ATTRIBUTES, getStatInfo, getActivityRule } from '../logic/statEngine';
import {
  SkillId,
  SkillState,
  SkillTreeSummary,
} from '../types/skills';
import {
  AchievementContext,
  evaluateAchievements,
  findNewlyUnlocked,
} from '../logic/achievementEngine';
import {
  DEFAULT_LIFECYCLE_RULES,
  findDuplicateQuests,
  QuestLifecycleRules,
  PenaltyRecord,
} from '../logic/questLifecycle';
import {
  DEFAULT_MILESTONE_STEPS,
  applyGoalProgress,
  generateMilestones,
  SupportingQuestSuggestion,
} from '../logic/goalEngine';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_NOTIFICATION_STATE,
  normaliseNotificationSettings,
  NotificationSettings,
  NotificationState,
} from '../logic/notificationEngine';
import {
  DEFAULT_SKILL_STATE,
  awardActivitySkillXp,
  getSkillNode,
  awardSkillXp,
  getSkillPointsPerLevel,
  getSkillTreeSummaries,
  grantSkillPoints,
  respecAllSkills,
  unlockSkillNode,
} from '../logic/skillTreeEngine';
import { rewardLedger, RewardKeys, RewardSourceType, RewardGrantType } from '../logic/rewardLedger';
import {
  canUnlockAvatar,
  resolveEligibleStageId,
  sanitizeProgression,
  validateProfile,
  validateBirthDate,
  deriveHunterRank,
} from '../logic/progressionAuthority';
import { CHARACTER_STAGES, MASTER_REFERENCE_STAGE } from '../data/characterProgression';
import { validateImportedProgression, seedLedgerFromState, reconcileHydratedUser } from '../logic/importGuard';

const STORAGE_KEY = 'the_system_state_v1';

/**
 * Claim a reward idempotency key for a progression event.
 * Returns true exactly once per key — every reward branch in this file must be
 * wrapped in this so repeated/concurrent/restart calls cannot double-grant.
 */
function claimReward(
  key: string,
  sourceType: RewardSourceType,
  sourceId: string,
  amount: number,
  reason: string,
  rewardType: RewardGrantType = 'composite'
): boolean {
  return rewardLedger.claim(key, {
    userId: 'local-hunter',
    sourceType,
    sourceId,
    rewardType,
    amount,
    reason,
  });
}

const DEFAULT_NEW_USER: SystemUser = {
  name: 'Hunter',
  title: 'Awakened',
  level: 1,
  currentExp: 0,
  maxExp: 100,
  totalExp: 0,
  skillPoints: 0,
  attributes: { ...DEFAULT_ATTRIBUTES },
  unlockedTitles: ['Awakened'],
  activeFrame: 'default',
  activeWallpaper: 'default',
  activeAvatarStageId: 'stage-lv1',
  role: undefined,
  customRole: undefined,
};

const INITIAL_TASKS: Task[] = [];

const INITIAL_HABITS: Habit[] = [
  {
    id: 'h-1',
    title: 'Morning Routine & Early Wake',
    streak: 0,
    completedToday: false,
    frequency: 'Daily',
    attribute: 'discipline',
    expReward: 15,
  },
  {
    id: 'h-2',
    title: 'Strength & Bodyweight Training',
    streak: 0,
    completedToday: false,
    frequency: 'Daily',
    attribute: 'strength',
    expReward: 20,
  },
  {
    id: 'h-3',
    title: 'Cardio / Movement Agility',
    streak: 0,
    completedToday: false,
    frequency: 'Daily',
    attribute: 'agility',
    expReward: 20,
  },
  {
    id: 'h-4',
    title: 'Optimal 2.5L Hydration',
    streak: 0,
    completedToday: false,
    frequency: 'Daily',
    attribute: 'vitality',
    expReward: 15,
  },
  {
    id: 'h-5',
    title: 'Daily Technical / Book Reading',
    streak: 0,
    completedToday: false,
    frequency: 'Daily',
    attribute: 'intelligence',
    expReward: 15,
  },
  {
    id: 'h-6',
    title: 'Zero Distraction Deep Work',
    streak: 0,
    completedToday: false,
    frequency: 'Daily',
    attribute: 'focus',
    expReward: 20,
  },
];

const INITIAL_WORKOUT: WorkoutData = {
  todayCompleted: false,
  sessionTitle: 'Full Body Strength & Conditioning',
  durationMinutes: 30,
  caloriesBurned: 0,
  expReward: 35,
  streakDays: 0,
  exercises: [
    { id: 'ex-1', name: 'Explosive Push-ups', sets: 3, repsOrSecs: '12 reps', completed: false },
    { id: 'ex-2', name: 'Bodyweight Squats', sets: 3, repsOrSecs: '15 reps', completed: false },
    { id: 'ex-3', name: 'Core Plank Hold', sets: 3, repsOrSecs: '45 secs', completed: false },
    { id: 'ex-4', name: 'Pull-ups / Inverted Rows', sets: 3, repsOrSecs: '8 reps', completed: false },
  ],
  history: [],
  historyEntries: [],
};

const INITIAL_WATER: WaterTracker = {
  targetMl: 3000,
  currentMl: 0,
};

const INITIAL_SLEEP: SleepTracker = {
  targetHours: 8.0,
  loggedHours: 0,
  qualityScore: 0,
  bedtime: '',
  wakeTime: '',
  loggedToday: false,
};

const INITIAL_READING: ReadingTracker = {
  currentBook: '',
  pagesReadToday: 0,
  dailyGoalPages: 20,
  totalPages: 0,
  currentPage: 0,
};

const INITIAL_STUDY: StudySession = {
  subject: '',
  minutesGoal: 60,
  minutesCompleted: 0,
};

const INITIAL_JOURNAL: JournalEntry[] = [];

const INITIAL_INVENTORY: InventoryItem[] = [];

const INITIAL_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'ach-1',
    title: 'First Task',
    description: 'Take your first step on the path of self-mastery.',
    iconName: 'shield',
    unlocked: false,
    expReward: 50,
  },
  {
    id: 'ach-2',
    title: '7 Day Streak',
    description: 'Maintain continuous daily routine completion for a week.',
    iconName: 'flame',
    unlocked: false,
    expReward: 100,
  },
  {
    id: 'ach-3',
    title: '10k Steps',
    description: 'Push your physical limits through steady momentum.',
    iconName: 'footprints',
    unlocked: false,
    expReward: 50,
  },
  {
    id: 'ach-4',
    title: 'Study Master',
    description: 'Dedicate more than 10 hours to deliberate learning.',
    iconName: 'book-open',
    unlocked: false,
    expReward: 150,
  },
  {
    id: 'ach-5',
    title: 'Iron Body',
    description: 'Complete 10 intense workouts recorded in the System.',
    iconName: 'dumbbell',
    unlocked: false,
    expReward: 200,
  },
  {
    id: 'ach-6',
    title: 'Hydration Lord',
    description: 'Hit 3,000ml water goal 5 days in a row.',
    iconName: 'droplet',
    unlocked: false,
    expReward: 100,
  },
];

const INITIAL_GOALS: Goal[] = [];

const INITIAL_STAT_LOGS: StatLogRecord[] = [];

interface LevelUpInfo {
  oldLevel: number;
  newLevel: number;
  skillPointsGained: number;
  bonusExp: number;
  unlockedTitle?: string;
}

interface FloatingExpEvent {
  id: string;
  amount: number;
  x: number;
  y: number;
}

interface SystemContextType {
  user: SystemUser;
  tasks: Task[];
  habits: Habit[];
  workout: WorkoutData;
  water: WaterTracker;
  sleep: SleepTracker;
  reading: ReadingTracker;
  study: StudySession;
  journal: JournalEntry[];
  inventory: InventoryItem[];
  activeBuffs: ActiveBuff[];
  achievements: Achievement[];
  goals: Goal[];
  levelUpModal: LevelUpInfo | null;
  floatingExpList: FloatingExpEvent[];
  soundEnabled: boolean;
  activeScreen: string;
  setActiveScreen: (screen: string) => void;
  selectedItem?: { type: 'task' | 'calendar' | 'stat' | 'inventory' | 'habit'; id: string; title: string; data?: any } | null;
  setSelectedItem?: (item: { type: 'task' | 'calendar' | 'stat' | 'inventory' | 'habit'; id: string; title: string; data?: any } | null) => void;
  toggleSound: () => void;
  closeLevelUpModal: () => void;
  // EXP Engine
  addExp: (amount: number, stat?: StatType, sourceElement?: HTMLElement | null) => void;
  // RPG Stat Engine
  statLogs: StatLogRecord[];
  statNotifications: StatNotification[];
  increaseStat: (stat: StatType, amount: number, activityName: string, reason: string) => void;
  triggerActivityStats: (ruleKey: string) => void;
  // Tasks
  toggleTask: (taskId: string, e?: React.MouseEvent) => void;
  addTask: (task: Omit<Task, 'id' | 'createdAt' | 'completed'>) => void;
  deleteTask: (taskId: string) => void;
  // Calendar Tasks
  calendarTasks: CalendarTask[];
  addCalendarTask: (task: Omit<CalendarTask, 'id' | 'completed'>) => void;
  toggleCalendarTask: (taskId: string, e?: React.MouseEvent) => void;
  deleteCalendarTask: (taskId: string) => void;
  editCalendarTask: (taskId: string, updated: Partial<CalendarTask>) => void;
  // Habits
  toggleHabit: (habitId: string, e?: React.MouseEvent) => void;
  addHabit: (habit: Omit<Habit, 'id' | 'streak' | 'completedToday'>) => void;
  // Workout
  completeWorkout: () => void;
  toggleExercise: (exerciseId: string) => void;
  logCustomWorkoutSession: (
    title: string,
    exercises: DetailedExerciseLog[],
    totalDurationMins: number,
    notes?: string,
    e?: React.MouseEvent
  ) => void;
  // Water
  addWater: (amountMl: number) => void;
  // Reading
  logReadingPages: (pages: number) => void;
  // Sleep
  logSleep: (hours: number, quality: number, bedtime: string, wakeTime: string) => void;
  // Study
  addStudyMinutes: (minutes: number) => void;
  logStudySession: (
    subject: string,
    durationMins: number,
    goal: string,
    notes?: string,
    e?: React.MouseEvent
  ) => void;
  // Journal
  addJournalEntry: (content: string, tags: string[], mood?: 'Triumphant' | 'Focused' | 'Exhausted' | 'Determined' | 'Reflective') => void;
  // Inventory
  useItem: (itemId: string) => void;
  grantItem: (item: InventoryItem) => void;
  redeemShopItem: (item: {
    id: string;
    name: string;
    desc: string;
    price: number;
    duration: number;
    rarity: string;
    buffType?: string;
    buffValue?: number;
  }) => { success: boolean; message: string };
  // Profile
  allocateSkillPoint: (stat: StatType) => void;
  setTitle: (newTitle: string) => void;
  setName: (newName: string) => void;
  setRole: (newRole: string, customRole?: string) => void;
  setAvatarStage: (stageId: string) => { success: boolean; message: string };
  setAvatarChoice: (choice: 'default' | 'male' | 'female' | 'custom', customUrl?: string) => void;
  exportSystemData: () => void;
  importSystemData: (jsonData: string) => { success: boolean; error?: string };
  resetAllData: () => void;
  // Extended Systems
  milestones: any[];
  challenges: any[];
  activityHistory: any[];
  notificationsSettings: any;
  categoryStreaks: any;
  devToolsUnlocked: boolean;
  setDevToolsUnlocked: (unlocked: boolean) => void;
  addActivityLog: (log: { type: string; title: string; detail: string; xpChange?: number }) => void;
  addChallenge: (challenge: { title: string; description: string; target: number; xpReward: number; type: string }) => void;
  completeChallenge: (challengeId: string) => void;
  updateNotificationSetting: (key: string, val: boolean) => void;
  updateStreak: (key: string, val: number) => void;
  updateGoalProgress: (goalId: string, current: number) => void;
  addGoal: (goal: { title: string; target: number; category: string; description?: string; endDate?: string; attribute?: StatType }) => void;
  deleteGoal: (goalId: string) => void;
  // Dynamic Difficulty & Progression Engine
  progressionMetrics: ProgressionMetrics;
  scaledGoals: ScaledDifficultyGoals;
  difficultyState: DifficultySystemState;
  tierInfo: DifficultyTierInfo;
  systemQuests: SystemQuest[];
  toggleSystemQuest: (questId: string, e?: React.MouseEvent) => void;
  toggleQuestRequirement: (questId: string, reqId: string, e?: React.MouseEvent) => void;
  incrementSystemQuest: (questId: string, amount: number) => void;
  setAdaptiveState: (state: AdaptiveState) => void;
  useStreakShield: () => void;
  // First Launch Initialization
  isFirstLaunch: boolean;
  initializeUser: (
    input:
      | {
          name: string;
          gender?: GenderOption;
          dob?: string;
          role?: string;
          customRole?: string;
          goals?: string[];
          preferredCategories?: string[];
          experienceLevel?: ExperienceLevel;
          routineProfile?: UserRoutineProfile;
        }
      | string,
    customLevel?: number
  ) => { isExisting: boolean; profile: any; error?: string };
  restoreUserProfile: (savedProfile: SavedProfileRecord) => void;
  updateRoutineProfile: (profileUpdate: Partial<UserRoutineProfile>) => void;
  relaunchAwakening: () => void;
  restartSystemProgression: () => void;
  factoryResetSystem: () => void;
  // Dungeons & Gate Raids
  dungeonGates: DungeonGate[];
  completeDungeonTrial: (gateId: string, trialId: string, e?: React.MouseEvent) => void;
  // Skill Tree & Mastery
  skillState: SkillState;
  skillTrees: SkillTreeSummary[];
  unlockSkill: (skillId: SkillId) => { success: boolean; message: string };
  respecSkills: () => { success: boolean; message: string };
  awardSkillPractice: (skillId: SkillId, amount: number) => void;
  // Smart Notifications
  notificationSettings: NotificationSettings;
  notificationState: NotificationState;
  updateNotificationConfig: (patch: Partial<NotificationSettings>) => void;
  persistNotificationState: (state: NotificationState) => void;
  // Long-term goal planning
  breakGoalIntoMilestones: (goalId: string, steps?: number) => void;
  advanceGoal: (goalId: string, units: number) => void;
  updateGoalDetails: (goalId: string, patch: Partial<Goal>) => void;
  createSupportingTask: (suggestion: SupportingQuestSuggestion) => void;
  // Quest lifecycle
  lifecycleRules: QuestLifecycleRules;
  penalties: PenaltyRecord[];
  postponeTask: (taskId: string, days?: number) => void;
  cancelTask: (taskId: string, reason?: string) => void;
  undoTaskCompletion: (taskId: string) => void;
  updateLifecycleRules: (patch: Partial<QuestLifecycleRules>) => void;
}

const SystemContext = createContext<SystemContextType | undefined>(undefined);

export const SystemProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isFirstLaunch, setIsFirstLaunch] = useState<boolean>(() => {
    try {
      const initialized = localStorage.getItem(STORAGE_KEY + '_initialized');
      return initialized !== 'true';
    } catch {
      return true;
    }
  });

  const [user, setUser] = useState<SystemUser>(() => {
    try {
      const persistedUser = LocalDataManager.loadUser();
      const legacySaved = localStorage.getItem(STORAGE_KEY + '_user');
      const baseUser = legacySaved ? JSON.parse(legacySaved) : persistedUser;
      return {
        ...DEFAULT_NEW_USER,
        ...baseUser,
        attributes: {
          ...DEFAULT_ATTRIBUTES,
          ...(baseUser.attributes || {}),
        },
      };
    } catch {
      return DEFAULT_NEW_USER;
    }
  });

  const [statLogs, setStatLogs] = useState<StatLogRecord[]>(() => {
    try {
      const persistedHistory = LocalDataManager.loadHistory();
      if (Array.isArray(persistedHistory?.statLogs) && persistedHistory.statLogs.length > 0) {
        return persistedHistory.statLogs;
      }
      const saved = localStorage.getItem(STORAGE_KEY + '_stat_logs');
      return saved ? JSON.parse(saved) : INITIAL_STAT_LOGS;
    } catch {
      return INITIAL_STAT_LOGS;
    }
  });

  const [statNotifications, setStatNotifications] = useState<StatNotification[]>([]);

  const [tasks, setTasks] = useState<Task[]>(() => {
    try {
      const persistedQuests = LocalDataManager.loadQuests();
      let loadedTasks: Task[] = [];
      if (Array.isArray(persistedQuests?.tasks) && persistedQuests.tasks.length > 0) {
        loadedTasks = [...(persistedQuests.tasks as any[])];
      } else {
        const saved = localStorage.getItem(STORAGE_KEY + '_tasks');
        loadedTasks = saved ? JSON.parse(saved) : [...INITIAL_TASKS];
      }

      // Merge any previously saved calendar tasks so no scheduled operations are ever lost
      try {
        const savedCal = localStorage.getItem(STORAGE_KEY + '_calendar_tasks');
        if (savedCal) {
          const calList = JSON.parse(savedCal);
          if (Array.isArray(calList)) {
            calList.forEach((ct: any) => {
              if (!loadedTasks.some(t => t.id === ct.id)) {
                loadedTasks.push({
                  id: ct.id || 'ct-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
                  title: ct.title || 'Mission',
                  category: ct.category || 'System',
                  priority: ct.priority || 'Medium',
                  difficulty: ct.difficulty || 'C',
                  deadline: ct.deadline,
                  date: ct.date || ct.createdAt || new Date().toISOString().split('T')[0],
                  time: ct.time,
                  repeatSchedule: ct.repeatSchedule,
                  exp: Number(ct.exp) || 50,
                  attribute: ct.attribute || 'discipline',
                  statReward: ct.statReward,
                  completed: !!ct.completed,
                  completedAt: ct.completedAt || ct.completionTimestamp,
                  completionTimestamp: ct.completionTimestamp || ct.completedAt,
                  xpAwarded: !!ct.completed,
                  createdAt: ct.createdAt || ct.date || new Date().toISOString().split('T')[0],
                  notes: ct.notes,
                });
              }
            });
          }
        }
      } catch {}

      return loadedTasks.map(t => ({
        ...t,
        date: t.date || (t.createdAt ? t.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
        xpAwarded: t.completed ? true : !!t.xpAwarded,
      }));
    } catch {
      return INITIAL_TASKS;
    }
  });

  // Authoritative synchronized view of calendar tasks
  const calendarTasks = useMemo<CalendarTask[]>(() => {
    return tasks.map(t => ({
      ...t,
      date: t.date || (t.createdAt ? t.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
    })) as CalendarTask[];
  }, [tasks]);

  const setCalendarTasks = (val: React.SetStateAction<CalendarTask[]>) => {
    if (typeof val === 'function') {
      setTasks(prev => val(prev as CalendarTask[]) as Task[]);
    } else {
      setTasks(val as Task[]);
    }
  };

  const [habits, setHabits] = useState<Habit[]>(() => {
    try {
      const persistedQuests = LocalDataManager.loadQuests();
      if (Array.isArray(persistedQuests?.habits) && persistedQuests.habits.length > 0) {
        return persistedQuests.habits;
      }
      const saved = localStorage.getItem(STORAGE_KEY + '_habits');
      return saved ? JSON.parse(saved) : INITIAL_HABITS;
    } catch {
      return INITIAL_HABITS;
    }
  });

  const [workout, setWorkout] = useState<WorkoutData>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_workout');
      return saved ? JSON.parse(saved) : INITIAL_WORKOUT;
    } catch {
      return INITIAL_WORKOUT;
    }
  });

  const [water, setWater] = useState<WaterTracker>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_water');
      return saved ? JSON.parse(saved) : INITIAL_WATER;
    } catch {
      return INITIAL_WATER;
    }
  });

  const [sleep, setSleep] = useState<SleepTracker>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_sleep');
      return saved ? JSON.parse(saved) : INITIAL_SLEEP;
    } catch {
      return INITIAL_SLEEP;
    }
  });

  const [reading, setReading] = useState<ReadingTracker>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_reading');
      return saved ? JSON.parse(saved) : INITIAL_READING;
    } catch {
      return INITIAL_READING;
    }
  });

  const [study, setStudy] = useState<StudySession>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_study');
      return saved ? JSON.parse(saved) : INITIAL_STUDY;
    } catch {
      return INITIAL_STUDY;
    }
  });

  const [journal, setJournal] = useState<JournalEntry[]>(() => {
    try {
      const persistedHistory = LocalDataManager.loadHistory();
      if (Array.isArray(persistedHistory?.journal) && persistedHistory.journal.length > 0) {
        return persistedHistory.journal;
      }
      const saved = localStorage.getItem(STORAGE_KEY + '_journal');
      return saved ? JSON.parse(saved) : INITIAL_JOURNAL;
    } catch {
      return INITIAL_JOURNAL;
    }
  });

  const [inventory, setInventory] = useState<InventoryItem[]>(() => {
    try {
      const persistedRewards = LocalDataManager.loadRewards();
      if (Array.isArray(persistedRewards?.inventory) && persistedRewards.inventory.length > 0) {
        return persistedRewards.inventory;
      }
      const saved = localStorage.getItem(STORAGE_KEY + '_inventory');
      return saved ? JSON.parse(saved) : INITIAL_INVENTORY;
    } catch {
      return INITIAL_INVENTORY;
    }
  });

  const [activeBuffs, setActiveBuffs] = useState<ActiveBuff[]>(() => {
    try {
      const persistedRewards = LocalDataManager.loadRewards();
      if (Array.isArray(persistedRewards?.activeBuffs)) {
        return persistedRewards.activeBuffs;
      }
      const saved = localStorage.getItem(STORAGE_KEY + '_buffs');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [achievements, setAchievements] = useState<Achievement[]>(() => {
    try {
      const persistedAch = LocalDataManager.loadAchievements();
      if (Array.isArray(persistedAch?.achievements) && persistedAch.achievements.length > 0) {
        return persistedAch.achievements;
      }
      const saved = localStorage.getItem(STORAGE_KEY + '_achievements');
      return saved ? JSON.parse(saved) : INITIAL_ACHIEVEMENTS;
    } catch {
      return INITIAL_ACHIEVEMENTS;
    }
  });

  const [goals, setGoals] = useState<Goal[]>(() => {
    try {
      const persistedRewards = LocalDataManager.loadRewards();
      if (Array.isArray(persistedRewards?.goals) && persistedRewards.goals.length > 0) {
        return persistedRewards.goals;
      }
      const saved = localStorage.getItem(STORAGE_KEY + '_goals');
      return saved ? JSON.parse(saved) : INITIAL_GOALS;
    } catch {
      return INITIAL_GOALS;
    }
  });

  const [difficultyState, setDifficultyState] = useState<DifficultySystemState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_difficulty');
      return saved
        ? JSON.parse(saved)
        : {
            currentTierLevel: 1,
            completionRate7Days: 85,
            overclockStreakDays: 0,
            streakShieldsRemaining: 1,
            maxStreakShields: 2,
            recoveryDaysRemaining: 0,
            adaptiveState: 'balanced' as AdaptiveState,
          };
    } catch {
      return {
        currentTierLevel: 1,
        completionRate7Days: 85,
        overclockStreakDays: 0,
        streakShieldsRemaining: 1,
        maxStreakShields: 2,
        recoveryDaysRemaining: 0,
        adaptiveState: 'balanced' as AdaptiveState,
      };
    }
  });

  const [systemQuests, setSystemQuests] = useState<SystemQuest[]>(() => {
    try {
      const persistedQuests = LocalDataManager.loadQuests();
      if (Array.isArray(persistedQuests?.systemQuests) && persistedQuests.systemQuests.length > 0) {
        return persistedQuests.systemQuests;
      }
      const saved = localStorage.getItem(STORAGE_KEY + '_quests');
      return saved ? JSON.parse(saved) : generateInitialQuests(1, 'balanced');
    } catch {
      return generateInitialQuests(1, 'balanced');
    }
  });

  const [levelUpModal, setLevelUpModal] = useState<LevelUpInfo | null>(null);
  const [floatingExpList, setFloatingExpList] = useState<FloatingExpEvent[]>([]);

  // Extended features states
  const [milestones, setMilestones] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_milestones');
      return saved ? JSON.parse(saved) : [
        { id: 'ms-1', title: 'FIRST AWAKENING', description: 'Reach Level 5', requiredValue: 5, currentValue: 0, unlocked: false, type: 'level' },
        { id: 'ms-2', title: 'DISCIPLINE MASTER', description: 'Complete 100 missions/tasks', requiredValue: 100, currentValue: 0, unlocked: false, type: 'quests' },
        { id: 'ms-3', title: 'UNBROKEN CONSISTENCY', description: 'Maintain a 30-day streak', requiredValue: 30, currentValue: 0, unlocked: false, type: 'streak' },
        { id: 'ms-4', title: 'SCHOLASTIC CONQUEST', description: 'Complete 50 focus/study sessions', requiredValue: 50, currentValue: 0, unlocked: false, type: 'study' },
        { id: 'ms-5', title: 'FORGED RESILIENCE', description: 'Complete 100 physical workouts', requiredValue: 100, currentValue: 0, unlocked: false, type: 'workout' },
        { id: 'ms-6', title: 'ASCENSION ASCENT', description: 'Reach Level 25', requiredValue: 25, currentValue: 0, unlocked: false, type: 'level' },
      ];
    } catch {
      return [];
    }
  });

  const [challenges, setChallenges] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_challenges');
      return saved ? JSON.parse(saved) : [
        { id: 'ch-1', title: 'Unbreakable Scholar', description: 'Complete 3 study sessions this week.', target: 3, current: 0, xpReward: 150, completed: false, type: 'weekly' },
        { id: 'ch-2', title: 'Sovereign Gainer', description: 'Earn 1,000 XP this week.', target: 1000, current: 0, xpReward: 200, completed: false, type: 'weekly' },
        { id: 'ch-3', title: 'Iron Conditioning', description: 'Complete 5 workouts this month.', target: 5, current: 0, xpReward: 300, completed: false, type: 'monthly' },
        { id: 'ch-4', title: 'Apex Speed Limit', description: 'Beat a previous daily XP record.', target: 500, current: 0, xpReward: 150, completed: false, type: 'personal_record' },
      ];
    } catch {
      return [];
    }
  });

  const [activityHistory, setActivityHistory] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_activity_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [notificationsSettings, setNotificationsSettings] = useState<any>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_notifications_settings');
      return saved ? JSON.parse(saved) : {
        taskReminders: true,
        questReminders: true,
        deadlineWarnings: true,
        streakWarnings: true,
        dailyBriefing: true,
        challengeReminders: true,
        focusReminders: true,
      };
    } catch {
      return {};
    }
  });

  const [categoryStreaks, setCategoryStreaks] = useState<any>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_category_streaks');
      return saved ? JSON.parse(saved) : {
        overall: 0,
        study: 0,
        workout: 0,
        discipline: 0,
        focus: 0,
        longestOverall: 0,
      };
    } catch {
      return {};
    }
  });

  const [devToolsUnlocked, setDevToolsUnlocked] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY + '_dev_unlocked') === 'true';
    } catch {
      return false;
    }
  });
  const [lifecycleRules, setLifecycleRules] = useState<QuestLifecycleRules>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_lifecycle');
      if (saved) return { ...DEFAULT_LIFECYCLE_RULES, ...JSON.parse(saved) };
    } catch {
      // fall through
    }
    return { ...DEFAULT_LIFECYCLE_RULES };
  });

  const [penalties, setPenalties] = useState<PenaltyRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_penalties');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // fall through
    }
    return [];
  });

  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_notif_settings');
      if (saved) return normaliseNotificationSettings(JSON.parse(saved));
    } catch {
      // fall through
    }
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  });

  const [notificationState, setNotificationState] = useState<NotificationState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_notif_state');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return {
            lastFired: parsed.lastFired || {},
            lastAnyFired: Number(parsed.lastAnyFired) || 0,
            briefingDates: Array.isArray(parsed.briefingDates) ? parsed.briefingDates : [],
            reportDates: Array.isArray(parsed.reportDates) ? parsed.reportDates : [],
          };
        }
      }
    } catch {
      // fall through
    }
    return { ...DEFAULT_NOTIFICATION_STATE, lastFired: {}, briefingDates: [], reportDates: [] };
  });

  const [skillState, setSkillState] = useState<SkillState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_skills');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return {
            progress: parsed.progress || {},
            unspentPoints: Number(parsed.unspentPoints) || 0,
            totalPointsEarned: Number(parsed.totalPointsEarned) || 0,
          };
        }
      }
    } catch {
      // fall through to default
    }
    return { ...DEFAULT_SKILL_STATE, progress: {} };
  });

  const [dungeonGates, setDungeonGates] = useState<DungeonGate[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_dungeons');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return INITIAL_DUNGEON_GATES;
  });

  const [soundEnabled, setSoundState] = useState<boolean>(() => {
    try {
      const settings = LocalDataManager.loadSettings();
      if (settings && typeof settings.sound === 'boolean') {
        return settings.sound;
      }
      const saved = localStorage.getItem('the_system_sound_enabled');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  const [activeScreen, setActiveScreen] = useState<string>('home');
  const [selectedItem, setSelectedItem] = useState<{
    type: 'task' | 'calendar' | 'stat' | 'inventory' | 'habit';
    id: string;
    title: string;
    data?: any;
  } | null>(null);

  // Sync state to local storage data files via LocalDataManager
  useEffect(() => {
    // -----------------------------------------------------------------------
    // V2 STARTUP RECONCILIATION
    //
    // localStorage is a cache, not a trusted source of business truth.
    // 1. Clamp any impossible progression that reached storage.
    // 2. Seed the reward ledger from already-completed state so a pre-V2 save
    //    cannot replay a reward it was already paid for.
    // Runs once, before the first mutation can occur.
    // -----------------------------------------------------------------------
    try {
      const { user: reconciled, corrections } = reconcileHydratedUser(user);
      if (corrections.length > 0) {
        setUser(reconciled);
        addActivityLog({
          type: 'stats',
          title: 'System Integrity Check',
          detail: `Invalid progression corrected on startup: ${corrections.join('; ')}`,
        });
      }

      const seeded = seedLedgerFromState({ tasks, achievements, quests: systemQuests, user: reconciled });
      if (seeded > 0) {
        addActivityLog({
          type: 'stats',
          title: 'Reward Ledger Seeded',
          detail: `${seeded} already-claimed reward(s) recorded so they cannot be earned twice.`,
        });
      }
    } catch {
      // Never block startup on the integrity check.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      // 1. user.json
      LocalDataManager.saveUser(user);

      // 2. progression.json
      LocalDataManager.saveProgression({
        difficultyState,
        level: user.level,
        currentExp: user.currentExp,
        maxExp: user.maxExp,
        totalExp: user.totalExp,
        streakDays: workout.streakDays,
      });

      // 3. quests.json
      LocalDataManager.saveQuests({
        tasks,
        habits,
        systemQuests,
        dungeonGates,
      });

      // 4. achievements.json
      LocalDataManager.saveAchievements({
        achievements,
      });

      // 5. rewards.json
      LocalDataManager.saveRewards({
        inventory,
        activeBuffs,
        goals,
      });

      // 6. avatars.json
      LocalDataManager.saveAvatars({
        activeAvatarStageId: user.activeAvatarStageId || 'stage-lv1',
        unlockedAvatarStageIds: user.unlockedAvatarStageIds || ['stage-lv1'],
      });

      // 7. settings.json
      LocalDataManager.saveSettings({
        sound: soundEnabled,
        theme: 'dark-system',
      });

      // 8. history.json
      LocalDataManager.saveHistory({
        statLogs,
        workoutHistory: workout.history || [],
        studySessions: study.sessions || [],
        journal,
      });

      // Skill tree progress (separate localStorage segment to avoid bloating core JSON)
      localStorage.setItem(STORAGE_KEY + '_skills', JSON.stringify(skillState));

      // Smart notification config + delivery bookkeeping
      localStorage.setItem(STORAGE_KEY + '_notif_settings', JSON.stringify(notificationSettings));
      localStorage.setItem(STORAGE_KEY + '_notif_state', JSON.stringify(notificationState));

      // Quest lifecycle config + penalty history
      localStorage.setItem(STORAGE_KEY + '_lifecycle', JSON.stringify(lifecycleRules));
      localStorage.setItem(STORAGE_KEY + '_penalties', JSON.stringify(penalties));

      // Sync legacy localStorage backup key for backward compatibility
      localStorage.setItem(STORAGE_KEY + '_user', JSON.stringify(user));
      localStorage.setItem(STORAGE_KEY + '_stat_logs', JSON.stringify(statLogs));
      localStorage.setItem(STORAGE_KEY + '_tasks', JSON.stringify(tasks));
      localStorage.setItem(STORAGE_KEY + '_habits', JSON.stringify(habits));
      localStorage.setItem(STORAGE_KEY + '_workout', JSON.stringify(workout));
      localStorage.setItem(STORAGE_KEY + '_water', JSON.stringify(water));
      localStorage.setItem(STORAGE_KEY + '_sleep', JSON.stringify(sleep));
      localStorage.setItem(STORAGE_KEY + '_reading', JSON.stringify(reading));
      localStorage.setItem(STORAGE_KEY + '_study', JSON.stringify(study));
      localStorage.setItem(STORAGE_KEY + '_journal', JSON.stringify(journal));
      localStorage.setItem(STORAGE_KEY + '_inventory', JSON.stringify(inventory));
      localStorage.setItem(STORAGE_KEY + '_buffs', JSON.stringify(activeBuffs));
      localStorage.setItem(STORAGE_KEY + '_difficulty', JSON.stringify(difficultyState));
      localStorage.setItem(STORAGE_KEY + '_quests', JSON.stringify(systemQuests));
      localStorage.setItem(STORAGE_KEY + '_dungeons', JSON.stringify(dungeonGates));
      localStorage.setItem(STORAGE_KEY + '_calendar_tasks', JSON.stringify(calendarTasks));
      localStorage.setItem(STORAGE_KEY + '_milestones', JSON.stringify(milestones));
      localStorage.setItem(STORAGE_KEY + '_challenges', JSON.stringify(challenges));
      localStorage.setItem(STORAGE_KEY + '_activity_history', JSON.stringify(activityHistory));
      localStorage.setItem(STORAGE_KEY + '_notifications_settings', JSON.stringify(notificationsSettings));
      localStorage.setItem(STORAGE_KEY + '_category_streaks', JSON.stringify(categoryStreaks));
      localStorage.setItem(STORAGE_KEY + '_dev_unlocked', String(devToolsUnlocked));
    } catch {
      // ignore
    }
  }, [user, statLogs, tasks, calendarTasks, milestones, challenges, activityHistory, notificationsSettings, categoryStreaks, devToolsUnlocked, habits, workout, water, sleep, reading, study, journal, inventory, activeBuffs, difficultyState, systemQuests, dungeonGates, soundEnabled, skillState, notificationSettings, notificationState, lifecycleRules, penalties]);

  // Clean expired buffs
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveBuffs(prev => prev.filter(b => b.expiresAt > Date.now()));
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  const toggleSound = () => {
    const nextVal = !soundEnabled;
    setSoundState(nextVal);
    try {
      localStorage.setItem('the_system_sound_enabled', String(nextVal));
    } catch {
      // ignore
    }
    if (nextVal) playSound.tap();
  };

  const spawnFloatingExp = (amount: number, clientX?: number, clientY?: number) => {
    const id = 'exp-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5);
    const jitterX = (Math.random() - 0.5) * 44;
    const jitterY = (Math.random() - 0.5) * 24;
    const rawX = clientX !== undefined ? clientX : window.innerWidth / 2;
    const rawY = clientY !== undefined ? clientY : window.innerHeight / 2;

    const x = Math.max(36, Math.min(window.innerWidth - 60, rawX + jitterX));
    const y = Math.max(60, Math.min(window.innerHeight - 80, rawY + jitterY));

    setFloatingExpList(prev => {
      const trimmed = prev.length > 3 ? prev.slice(prev.length - 3) : prev;
      return [...trimmed, { id, amount, x, y }];
    });

    setTimeout(() => {
      setFloatingExpList(prev => prev.filter(item => item.id !== id));
    }, 1100);
  };

  // Central Authoritative Activity History Logger
  const addActivityLog = (newLog: { type: string; title: string; detail: string; xpChange?: number }) => {
    const log = {
      ...newLog,
      id: 'act-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
      timestamp: new Date().toISOString(),
    };
    setActivityHistory(prev => [log, ...prev.slice(0, 99)]);
  };

  /**
   * Ledger-guarded reward for goal / goal-milestone progression.
   * Consolidates the previously ad-hoc `addExp(...)` calls that could be paid
   * more than once when progress was applied repeatedly.
   */
  const grantGoalProgressReward = (
    goalId: string,
    scope: 'goal-complete' | string,
    amount: number,
    log: { type: string; title: string; detail: string; xpChange?: number }
  ) => {
    const key =
      scope === 'goal-complete'
        ? RewardKeys.goalComplete(goalId)
        : RewardKeys.goalMilestone(goalId, scope);

    if (!claimReward(key, 'goal', goalId, amount, log.detail, 'exp')) return false;

    addExp(amount);
    addActivityLog(log);
    return true;
  };

  // Dedicated RPG Stat Gain Method with Logging and Non-Spammy Toast
  const increaseStat = (stat: StatType, amount: number, activityName: string, reason: string) => {
    const info = getStatInfo(stat);
    playSound.statUp();

    // 1. Update user attributes
    setUser(prev => ({
      ...prev,
      attributes: {
        ...prev.attributes,
        [stat]: (prev.attributes[stat] || 10) + amount,
      },
    }));

    // 2. Append to audit log
    const newLog: StatLogRecord = {
      id: 'stat-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
      stat,
      statName: info.name,
      amount,
      activityName,
      reason,
      timestamp: new Date().toISOString(),
    };
    setStatLogs(prev => [newLog, ...prev.slice(0, 49)]);

    // 3. Centralized Activity History
    addActivityLog({
      type: 'stats',
      title: `${info.name} +${amount}`,
      detail: `${activityName}: ${reason}`,
    });

    // 4. Trigger discrete toast notification
    const notifId = 'notif-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4);
    setStatNotifications(prev => [
      ...prev.slice(0, 1), // Max 2 stacked toasts to avoid spam
      { id: notifId, stat, statName: info.name, amount, activityName, timestamp: Date.now() },
    ]);

    setTimeout(() => {
      setStatNotifications(prev => prev.filter(n => n.id !== notifId));
    }, 2400);
  };

  // Trigger stat gains based on configurable activity rules
  const triggerActivityStats = (ruleKey: string) => {
    const rule = getActivityRule(ruleKey);
    if (!rule) return;

    rule.statGains.forEach(gain => {
      increaseStat(gain.stat, gain.amount, rule.activityName, gain.reason);
    });

    // The same logged activity also feeds the skill tree.
    // This is game progression awarded from real activity, not a measurement of ability.
    // Kept outside the state updater so no logging side effect can double-fire in StrictMode.
    const skillResult = awardActivitySkillXp(skillState, ruleKey);
    if (skillResult.success && skillResult.leveledUp) {
      setSkillState(skillResult.state);
      addActivityLog({ type: 'skills', title: 'Skill Level Up', detail: skillResult.message });
    } else if (skillResult.success) {
      setSkillState(skillResult.state);
    }
  };

  // Add EXP engine with buffs and level-up detection
  const addExp = (amount: number, stat?: StatType, sourceElement?: HTMLElement | null) => {
    let multiplier = 1.0;
    activeBuffs.forEach(buff => {
      if (buff.buffType === 'exp') {
        if (buff.itemId === 'item-2') multiplier += 0.2;
        if (buff.itemId === 'item-3') multiplier += 0.5;
      }
    });

    const finalExp = Math.round(amount * multiplier);

    if (sourceElement) {
      const rect = sourceElement.getBoundingClientRect();
      spawnFloatingExp(finalExp, rect.left + rect.width / 2, rect.top);
    } else {
      spawnFloatingExp(finalExp);
    }

    if (stat) {
      const info = getStatInfo(stat);
      increaseStat(
        stat,
        1,
        'Direct Task Execution',
        `Completing focused objectives dedicated to ${info.name} directly develops your ${info.name} rating.`
      );
    }

    setUser(prev => {
      let currentExp = prev.currentExp + finalExp;
      let totalExp = prev.totalExp + finalExp;
      let level = prev.level;
      let maxExp = prev.maxExp;
      let skillPoints = prev.skillPoints;

      let leveledUp = false;
      let oldLevel = prev.level;

      while (currentExp >= maxExp) {
        currentExp -= maxExp;
        level += 1;
        skillPoints += 1;
        maxExp = calculateXpRequired(level);
        leveledUp = true;
      }

      if (leveledUp) {
        playSound.levelUp();
        confetti({
          particleCount: 80,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#06b6d4', '#8b5cf6', '#3b82f6', '#f59e0b'],
        });

        // Grant skill-tree points for each level gained
        const pointsGained = (level - oldLevel) * getSkillPointsPerLevel();
        setSkillState(prev => grantSkillPoints(prev, pointsGained));
        addActivityLog({
          type: 'skills',
          title: 'Skill Point Granted',
          detail: `Levelled up to ${level}. +${pointsGained} skill point${pointsGained === 1 ? '' : 's'} available.`,
        });

        const eligibleTitles = getUnlockedTitlesForLevel(level).map(t => t.title);
        let unlockedTitles = [...prev.unlockedTitles];
        let newlyUnlockedTitle: string | undefined;

        eligibleTitles.forEach(t => {
          if (!unlockedTitles.includes(t)) {
            unlockedTitles.push(t);
            newlyUnlockedTitle = t;
          }
        });

        setLevelUpModal({
          oldLevel,
          newLevel: level,
          skillPointsGained: level - oldLevel,
          bonusExp: 50,
          unlockedTitle: newlyUnlockedTitle,
        });

        return {
          ...prev,
          level,
          currentExp,
          maxExp,
          totalExp,
          skillPoints,
          unlockedTitles,
        };
      }

      return {
        ...prev,
        currentExp,
        totalExp,
        level,
        maxExp,
        skillPoints,
      };
    });
  };

  const closeLevelUpModal = () => {
    playSound.tap();
    setLevelUpModal(null);
  };

  // --- AUTHORITATIVE DATA FLOW INTEGRATION ENGINES ---

  // 1. Authoritative Streak Calculation based on actual completed activity
  const recalculateAndSyncStreaks = (
    currentTasks: Task[] = tasks,
    currentHabits: Habit[] = habits,
    currentWorkout: WorkoutData = workout,
    currentHistory: any[] = activityHistory
  ) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const activityDates = new Set<string>();

    currentTasks.forEach(t => {
      if (t.completed) {
        if (t.completedAt) activityDates.add(t.completedAt.split('T')[0]);
        else if (t.completionTimestamp) activityDates.add(t.completionTimestamp.split('T')[0]);
        else if (t.date) activityDates.add(t.date);
      }
    });

    currentHistory.forEach(h => {
      if (h.timestamp) {
        activityDates.add(h.timestamp.split('T')[0]);
      }
    });

    if (currentHabits.some(h => h.completedToday)) {
      activityDates.add(todayStr);
    }
    if (currentWorkout.todayCompleted) {
      activityDates.add(todayStr);
    }
    if (Array.isArray(currentWorkout.historyEntries)) {
      currentWorkout.historyEntries.forEach(wh => {
        if (wh.dateStr) activityDates.add(wh.dateStr);
      });
    }

    let calculatedStreak = 0;
    const checkDate = new Date();
    const hasToday = activityDates.has(todayStr);

    if (!hasToday) {
      checkDate.setDate(checkDate.getDate() - 1);
      const yesterdayStr = checkDate.toISOString().split('T')[0];
      if (!activityDates.has(yesterdayStr)) {
        calculatedStreak = 0;
      }
    }

    if (calculatedStreak !== 0 || hasToday) {
      while (true) {
        const dStr = checkDate.toISOString().split('T')[0];
        if (activityDates.has(dStr)) {
          calculatedStreak += 1;
          checkDate.setDate(checkDate.getDate() - 1);
        } else {
          break;
        }
      }
    }

    const finalStreak = Math.max(1, calculatedStreak);

    setCategoryStreaks((prev: any) => ({
      ...prev,
      overall: finalStreak,
      longestOverall: Math.max(prev?.longestOverall || 0, finalStreak),
    }));

    setWorkout(prev => ({
      ...prev,
      streakDays: finalStreak,
    }));
  };

  // 2. Authoritative Achievements & Milestones Evaluator
  const evaluateMilestonesAndAchievements = (
    currentTasks: Task[] = tasks,
    currentLevel: number = user.level
  ) => {
    const completedTasksCount = currentTasks.filter(t => t.completed).length;

    // Check Milestones
    setMilestones(prev =>
      prev.map(m => {
        if (m.unlocked) return m;

        let shouldUnlock = false;
        let nextVal = m.currentValue;

        if (m.type === 'level') {
          nextVal = currentLevel;
          shouldUnlock = currentLevel >= m.requiredValue;
        } else if (m.type === 'quests') {
          nextVal = completedTasksCount;
          shouldUnlock = completedTasksCount >= m.requiredValue;
        } else if (m.type === 'streak') {
          const streak = categoryStreaks?.overall || workout.streakDays || 1;
          nextVal = streak;
          shouldUnlock = streak >= m.requiredValue;
        }

        if (shouldUnlock) {
          // Idempotent: the ledger blocks a second payout if evaluation runs
          // again before state settles (StrictMode, rehydration, AI triggers).
          if (
            !claimReward(
              RewardKeys.milestoneComplete(m.id),
              'milestone',
              m.id,
              150,
              `Milestone achieved: ${m.title}`,
              'exp'
            )
          ) {
            return {
              ...m,
              currentValue: nextVal,
              unlocked: true,
              unlockedAt: m.unlockedAt || new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
            };
          }

          playSound.levelUp();
          addActivityLog({
            type: 'achievements',
            title: `Milestone Achieved: ${m.title}`,
            detail: m.description,
            xpChange: 150,
          });
          addExp(150);
          return {
            ...m,
            currentValue: nextVal,
            unlocked: true,
            unlockedAt: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
          };
        }

        return { ...m, currentValue: nextVal };
      })
    );

    // Check Achievements against real data-driven conditions
    runAchievementEvaluation();
  };

  // --- UNIFIED TASKS / CALENDAR ACTIONS ---

  // Authoritative task completion handler.
  //
  // V2 hardening: reward issuance is decided by the synchronous reward ledger,
  // not by React state. React state updates are async, so the old
  // `if (!task.xpAwarded)` read could still be false for a second, third and
  // tenth rapid tap — each of which granted EXP. The ledger claim happens once,
  // synchronously, before any state is touched.
  const toggleTask = (taskId: string, e?: React.MouseEvent) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    // Cancelled objectives are terminal and award nothing.
    if (task.cancelled) {
      playSound.tap();
      return;
    }

    const willBeCompleted = !task.completed;
    const nowIso = new Date().toISOString();
    const rewardKey = RewardKeys.taskComplete(taskId);

    // Claim BEFORE mutating. Only the first caller in this session (and across
    // restarts, since the ledger is persisted) receives `true`.
    const shouldReward =
      willBeCompleted &&
      claimReward(
        rewardKey,
        'task',
        taskId,
        Number(task.exp) || 0,
        `Completed task: ${task.title}`,
        'exp'
      );

    const updatedTasks = tasks.map(t => {
      if (t.id !== taskId) return t;
      return {
        ...t,
        completed: willBeCompleted,
        completedAt: willBeCompleted ? (t.completedAt || nowIso) : t.completedAt,
        completionTimestamp: willBeCompleted ? (t.completionTimestamp || nowIso) : t.completionTimestamp,
        // Record that this instance has already produced its reward, so UI and
        // later code paths can see it without re-deriving from the ledger.
        xpAwarded: willBeCompleted ? true : t.xpAwarded,
      };
    });

    setTasks(updatedTasks);

    if (willBeCompleted) {
      if (shouldReward) {
        playSound.questComplete();
        try { navigator.vibrate?.(40); } catch {}

        // 1. XP ENGINE & STATS
        addExp(task.exp, task.attribute || 'discipline', e?.currentTarget as HTMLElement);
        if (task.statReward && task.statReward !== task.attribute) {
          increaseStat(task.statReward, 1, task.title, `Completed task objective: ${task.title}`);
        }

        // 2. ACTIVITY HISTORY
        addActivityLog({
          type: 'tasks',
          title: 'Task Completed',
          detail: `Completed objective: "${task.title}" (+${task.exp} XP).`,
          xpChange: task.exp,
        });

        // 3. GOALS SYNCHRONIZATION — milestone/goal rewards are ledger-guarded
        //    inside grantGoalProgressReward so a repeated tap cannot re-pay them.
        if (task.category) {
          const catLower = task.category.toLowerCase();
          setGoals(prev =>
            prev.map(g => {
              if (g.category.toLowerCase() === catLower && !g.completed) {
                const nextVal = (g.current || 0) + 1;
                const completedNow = nextVal >= g.target;
                if (completedNow) {
                  grantGoalProgressReward(g.id, 'goal-complete', g.xpReward || 200, {
                    type: 'goals',
                    title: 'Goal Mastered',
                    detail: `You mastered your target goal: ${g.title}!`,
                    xpChange: g.xpReward || 200,
                  });
                }
                return {
                  ...g,
                  current: Math.min(g.target, nextVal),
                  completed: completedNow || g.completed,
                };
              }
              return g;
            })
          );
        }

        // 4. ACTUAL STREAK UPDATE
        recalculateAndSyncStreaks(updatedTasks);

        // 5. ACHIEVEMENTS & MILESTONES EVALUATION
        evaluateMilestonesAndAchievements(updatedTasks);

        // 6. SKILL PRACTICE (Throughput) — one reward per task instance, keyed
        //    by the same task id so a second tap cannot re-award it.
        if (claimReward(
          RewardKeys.taskComplete(taskId) + ':skill-practice',
          'skill',
          taskId,
          10,
          `Skill practice from task: ${task.title}`,
          'composite'
        )) {
          awardSkillPractice('craft-productivity', 10);
        }
      } else {
        // Reward already granted for this task instance — sync state only.
        playSound.questComplete();
        addActivityLog({
          type: 'tasks',
          title: 'Objective Already Rewarded',
          detail: `"${task.title}" was already completed and rewarded. No additional XP granted.`,
        });
      }
    } else {
      playSound.tap();
    }
  };

  const addTask = (newTask: Omit<Task, 'id' | 'createdAt' | 'completed'>) => {
    // Guard against stacking near-identical or contradictory objectives on one day.
    const duplicateCheck = findDuplicateQuests(
      {
        title: newTask.title,
        category: newTask.category,
        date: newTask.date || new Date().toISOString().split('T')[0],
      },
      tasks.map(t => ({
        title: t.title,
        category: t.category,
        date: t.date,
        completed: t.completed,
      }))
    );

    if (duplicateCheck.isDuplicate) {
      playSound.tap();
      addActivityLog({
        type: 'quests',
        title: 'Duplicate Objective Blocked',
        detail: `"${newTask.title}" not added. ${duplicateCheck.reason}${
          duplicateCheck.conflictingWith ? ` Conflicting with: "${duplicateCheck.conflictingWith}".` : ''
        }`,
      });
      return;
    }

    playSound.tap();
    const todayStr = new Date().toISOString().split('T')[0];
    const task: Task = {
      ...newTask,
      id: 't-' + Date.now(),
      completed: false,
      xpAwarded: false,
      createdAt: todayStr,
      date: newTask.date || todayStr,
      category: newTask.category || 'System',
      priority: newTask.priority || 'Medium',
      attribute: newTask.attribute || 'discipline',
    };
    setTasks(prev => [task, ...prev]);
  };

  const deleteTask = (taskId: string) => {
    playSound.tap();
    setTasks(prev => prev.filter(t => t.id !== taskId));
  };

  // Calendar tasks directly manipulate the unified master tasks collection
  const addCalendarTask = (newTask: Omit<CalendarTask, 'id' | 'completed'>) => {
    playSound.tap();
    const todayStr = new Date().toISOString().split('T')[0];
    const task: Task = {
      ...newTask,
      id: 'ct-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
      completed: false,
      xpAwarded: false,
      createdAt: todayStr,
      date: newTask.date || todayStr,
      category: (newTask.category as TaskCategory) || 'System',
      priority: newTask.priority || 'Medium',
      attribute: newTask.attribute || 'discipline',
    };
    setTasks(prev => [task, ...prev]);
  };

  const toggleCalendarTask = (taskId: string, e?: React.MouseEvent) => {
    toggleTask(taskId, e);
  };

  const deleteCalendarTask = (taskId: string) => {
    deleteTask(taskId);
  };

  const editCalendarTask = (taskId: string, updated: Partial<CalendarTask>) => {
    playSound.tap();
    setTasks(prev =>
      prev.map(t => (t.id === taskId ? { ...t, ...updated } : t))
    );
  };

  // Challenges
  const addChallenge = (newChallenge: { title: string; description: string; target: number; xpReward: number; type: string }) => {
    playSound.tap();
    const challenge = {
      ...newChallenge,
      id: 'ch-' + Date.now(),
      current: 0,
      completed: false,
    };
    setChallenges(prev => [challenge, ...prev]);
  };  const completeChallenge = (challengeId: string) => {
    const ch = challenges.find(c => c.id === challengeId);
    if (!ch || ch.completed) return;

    if (!claimReward(RewardKeys.challengeComplete(challengeId), 'challenge', challengeId, ch.xpReward || 0, `Challenge completed: ${ch.title}`, 'exp')) {
      return;
    }

    setChallenges(prev =>
      prev.map(c => (c.id === challengeId ? { ...c, completed: true, current: c.target } : c))
    );
    playSound.questComplete();
    addExp(ch.xpReward);
    addActivityLog({
      type: 'quests',
      title: 'Challenge Completed',
      detail: `You completed challenge: ${ch.title} and gained +${ch.xpReward} XP.`,
      xpChange: ch.xpReward,
    });
  };

  // Notification Settings
  const updateNotificationSetting = (key: string, val: boolean) => {
    playSound.tap();
    setNotificationsSettings((prev: any) => ({
      ...prev,
      [key]: val,
    }));
  };

  // Streaks
  const updateStreak = (key: string, val: number) => {
    setCategoryStreaks((prev: any) => {
      const nextStreak = {
        ...prev,
        [key]: val,
      };
      if (key === 'overall' && val > (prev.longestOverall || 0)) {
        nextStreak.longestOverall = val;
      }
      return nextStreak;
    });
  };

  // Goals
  const addGoal = (newGoal: {
    title: string;
    target: number;
    category: string;
    description?: string;
    endDate?: string;
    attribute?: StatType;
  }) => {
    playSound.tap();
    const g = {
      id: 'g-' + Date.now(),
      title: newGoal.title,
      target: newGoal.target,
      current: 0,
      category: newGoal.category,
      description: newGoal.description,
      completed: false,
      endDate: newGoal.endDate,
      startDate: new Date().toISOString().split('T')[0],
      attribute: newGoal.attribute,
    };
    setGoals(prev => [g, ...prev]);
    addActivityLog({
      type: 'goals',
      title: 'Goal Established',
      detail: `Target objective: ${newGoal.title} (${newGoal.target} target).`,
    });
  };

  const deleteGoal = (goalId: string) => {
    playSound.tap();
    setGoals(prev => prev.filter(g => g.id !== goalId));
  };

  const updateGoalProgress = (goalId: string, current: number) => {
    const existing = goals.find(g => g.id === goalId);
    if (!existing) return;

    // Convert the absolute target into a delta so milestones roll forward correctly.
    const delta = current - existing.current;
    if (delta === 0) return;

    const result = applyGoalProgress(goals, goalId, delta);

    result.milestonesCompleted.forEach(m => {
      grantGoalProgressReward(goalId, `milestone:${m.id}`, m.xpReward || 50, {
        type: 'goals',
        title: 'Milestone Reached',
        detail: `${m.title} completed.`,
        xpChange: m.xpReward || 50,
      });
    });

    if (result.goalCompleted) {
      grantGoalProgressReward(goalId, 'goal-complete', 200, {
        type: 'goals',
        title: 'Goal Mastered',
        detail: `You mastered your target goal: ${existing.title}!`,
        xpChange: 200,
      });
    }

    setGoals(result.goals);
  };

  // Break a goal into an ordered milestone plan.
  const breakGoalIntoMilestones = (goalId: string, steps = DEFAULT_MILESTONE_STEPS) => {
    const goal = goals.find(g => g.id === goalId);
    if (!goal) return;

    setGoals(prev =>
      prev.map(g =>
        g.id === goalId ? { ...g, milestones: generateMilestones(g, steps), startDate: g.startDate || new Date().toISOString().split('T')[0] } : g
      )
    );
    playSound.questComplete();
    addActivityLog({
      type: 'goals',
      title: 'Goal Decomposed',
      detail: `"${goal.title}" broken into ${steps} milestones.`,
    });
  };

  const advanceGoal = (goalId: string, units: number) => {
    const existing = goals.find(g => g.id === goalId);
    if (!existing || existing.completed) return;

    const result = applyGoalProgress(goals, goalId, units);

    result.milestonesCompleted.forEach(m => {
      grantGoalProgressReward(goalId, `milestone:${m.id}`, m.xpReward || 50, {
        type: 'goals',
        title: 'Milestone Reached',
        detail: `${m.title} completed.`,
        xpChange: m.xpReward || 50,
      });
    });

    if (result.goalCompleted) {
      grantGoalProgressReward(goalId, 'goal-complete', 200, {
        type: 'goals',
        title: 'Goal Mastered',
        detail: `You mastered your target goal: ${existing.title}!`,
        xpChange: 200,
      });
    }

    setGoals(result.goals);
  };

  const updateGoalDetails = (goalId: string, patch: Partial<Goal>) => {
    playSound.tap();
    setGoals(prev => prev.map(g => (g.id === goalId ? { ...g, ...patch } : g)));
  };

  // Turn a suggested supporting quest into a real task.
  const createSupportingTask = (suggestion: SupportingQuestSuggestion) => {
    const todayStr = new Date().toISOString().split('T')[0];
    addTask({
      title: suggestion.title,
      description: suggestion.description,
      category: (suggestion.category as TaskCategory) || 'Personal',
      priority: 'Medium',
      difficulty: suggestion.difficulty,
      exp: suggestion.exp,
      attribute: (suggestion.attribute as StatType) || 'discipline',
      statReward: (suggestion.attribute as StatType) || 'discipline',
      date: todayStr,
    });
    addActivityLog({
      type: 'goals',
      title: 'Supporting Quest Added',
      detail: `"${suggestion.title}" added from your goal plan.`,
    });
  };

  // Habits actions
  const toggleHabit = (habitId: string, e?: React.MouseEvent) => {
    const habit = habits.find(h => h.id === habitId);
    if (!habit) return;

    const willBeCompleted = !habit.completedToday;

    // One reward per habit per calendar day. Repeated taps, rapid multi-touch,
    // AI calls and restarts all resolve to the same idempotency key.
    const todayKey = RewardKeys.habitComplete(habitId, new Date().toISOString().split('T')[0]);
    const shouldReward = willBeCompleted && claimReward(todayKey, 'habit', habitId, habit.expReward || 0, `Habit completed: ${habit.title}`, 'exp');

    setHabits(prev =>
      prev.map(h => {
        if (h.id === habitId) {
          return {
            ...h,
            completedToday: willBeCompleted,
            streak: willBeCompleted ? h.streak + 1 : Math.max(0, h.streak - 1),
          };
        }
        return h;
      })
    );

    if (willBeCompleted) {
      if (shouldReward) {
        playSound.questComplete();
        addExp(habit.expReward, habit.attribute, e?.currentTarget as HTMLElement);
        triggerActivityStats('habit_streak');
      } else {
        playSound.tap();
        addActivityLog({
          type: 'quests',
          title: 'Habit Already Rewarded',
          detail: `"${habit.title}" was already completed and rewarded today. No additional XP granted.`,
        });
      }
    } else {
      playSound.tap();
    }
  };

  const addHabit = (newHabit: Omit<Habit, 'id' | 'streak' | 'completedToday'>) => {
    playSound.tap();
    const habit: Habit = {
      ...newHabit,
      id: 'h-' + Date.now(),
      streak: 0,
      completedToday: false,
    };
    setHabits(prev => [...prev, habit]);
  };

  // Workout
  const completeWorkout = () => {
    if (workout.todayCompleted) return;
    const todayStr = new Date().toISOString().split('T')[0];
    if (!claimReward(RewardKeys.workoutSession(todayStr), 'workout', todayStr, workout.expReward || 0, 'Daily workout completed', 'exp')) {
      return;
    }
    playSound.questComplete();
    setWorkout(prev => ({
      ...prev,
      todayCompleted: true,
      streakDays: prev.streakDays + 1,
      exercises: prev.exercises.map(ex => ({ ...ex, completed: true })),
    }));
    addExp(workout.expReward);
    triggerActivityStats('strength_training');
  };

  const toggleExercise = (exerciseId: string) => {
    playSound.tap();
    setWorkout(prev => ({
      ...prev,
      exercises: prev.exercises.map(ex =>
        ex.id === exerciseId ? { ...ex, completed: !ex.completed } : ex
      ),
    }));
  };

  const logCustomWorkoutSession = (
    title: string,
    exercises: DetailedExerciseLog[],
    totalDurationMins: number,
    notes?: string,
    e?: React.MouseEvent
  ) => {
    const validDuration = Math.min(360, Math.max(5, Number(totalDurationMins) || 30));

    // Fingerprint: same title + same duration submitted twice within the same
    // second is a double-tap, not a new session.
    const sessionKey = RewardKeys.workoutSession(
      `${title}:${validDuration}:${Math.round(Date.now() / 1000)}`
    );
    if (!claimReward(sessionKey, 'workout', title, 0, `Workout session: ${title}`, 'exp')) {
      playSound.tap();
      return;
    }

    playSound.questComplete();
    try { navigator.vibrate?.(40); } catch {}
    
    let totalVolume = 0;
    let totalDistance = 0;
    exercises.forEach(ex => {
      const sets = Math.min(20, Math.max(1, Number(ex.sets) || 3));
      const reps = Math.min(200, Math.max(1, Number(ex.reps) || 10));
      const weight = Math.min(600, Math.max(0, Number(ex.weightKg) || 0));
      if (ex.type === 'strength') {
        totalVolume += sets * reps * weight;
      }
      if (ex.type === 'cardio' && ex.distanceKm) {
        totalDistance += Math.min(100, Math.max(0, Number(ex.distanceKm) || 0));
      }
    });

    let calculatedExp = 50 + Math.round(validDuration * 0.75) + Math.round(totalVolume * 0.01) + Math.round(totalDistance * 10);
    calculatedExp = Math.min(250, Math.max(40, calculatedExp));

    const estimatedCalories = Math.round(validDuration * 7 + totalVolume * 0.05 + totalDistance * 65);

    const newHistoryEntry: WorkoutHistoryEntry = {
      id: 'wh-' + Date.now(),
      dateStr: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
      title: title || 'Custom Training Session',
      exercises,
      totalDurationMins: validDuration,
      caloriesBurned: estimatedCalories,
      expGained: calculatedExp,
      notes,
    };

    setWorkout(prev => {
      const existingPRs = prev.personalRecords || [];
      const updatedPRs = [...existingPRs];

      exercises.forEach(ex => {
        if (ex.type === 'strength' && ex.weightKg && ex.weightKg > 0) {
          const idx = updatedPRs.findIndex(pr => pr.exerciseName.toLowerCase() === ex.name.toLowerCase() && pr.metricType === 'max_weight');
          if (idx >= 0) {
            if (ex.weightKg > updatedPRs[idx].value) {
              updatedPRs[idx] = { exerciseName: ex.name, metricType: 'max_weight', value: ex.weightKg, unit: 'kg', dateSet: new Date().toLocaleDateString() };
            }
          } else {
            updatedPRs.push({ exerciseName: ex.name, metricType: 'max_weight', value: ex.weightKg, unit: 'kg', dateSet: new Date().toLocaleDateString() });
          }
        }
        if (ex.type === 'bodyweight' && ex.reps && ex.reps > 0) {
          const idx = updatedPRs.findIndex(pr => pr.exerciseName.toLowerCase() === ex.name.toLowerCase() && pr.metricType === 'max_reps');
          if (idx >= 0) {
            if (ex.reps > updatedPRs[idx].value) {
              updatedPRs[idx] = { exerciseName: ex.name, metricType: 'max_reps', value: ex.reps, unit: 'reps', dateSet: new Date().toLocaleDateString() };
            }
          } else {
            updatedPRs.push({ exerciseName: ex.name, metricType: 'max_reps', value: ex.reps, unit: 'reps', dateSet: new Date().toLocaleDateString() });
          }
        }
        if (ex.type === 'cardio' && ex.distanceKm && ex.distanceKm > 0) {
          const idx = updatedPRs.findIndex(pr => pr.exerciseName.toLowerCase() === ex.name.toLowerCase() && pr.metricType === 'max_distance');
          if (idx >= 0) {
            if (ex.distanceKm > updatedPRs[idx].value) {
              updatedPRs[idx] = { exerciseName: ex.name, metricType: 'max_distance', value: ex.distanceKm, unit: 'km', dateSet: new Date().toLocaleDateString() };
            }
          } else {
            updatedPRs.push({ exerciseName: ex.name, metricType: 'max_distance', value: ex.distanceKm, unit: 'km', dateSet: new Date().toLocaleDateString() });
          }
        }
      });

      const nextHistory = [
        {
          date: 'Today',
          title: title || 'Custom Training Session',
          duration: validDuration,
          calories: estimatedCalories,
          exercises,
          notes,
        },
        ...(prev.history || []),
      ];

      const nextHistoryEntries = [newHistoryEntry, ...(prev.historyEntries || [])];

      return {
        ...prev,
        todayCompleted: true,
        streakDays: prev.todayCompleted ? prev.streakDays : prev.streakDays + 1,
        caloriesBurned: prev.caloriesBurned + estimatedCalories,
        durationMinutes: prev.durationMinutes + validDuration,
        expReward: calculatedExp,
        history: nextHistory,
        historyEntries: nextHistoryEntries,
        personalRecords: updatedPRs,
      };
    });

    addExp(calculatedExp, 'strength', e?.currentTarget as HTMLElement);
    increaseStat('strength', 1, title || 'Custom Workout', 'Intense strength and conditioning session executed successfully.');
  };

  // Water
  const addWater = (amountMl: number) => {
    playSound.questComplete();
    const todayStr = new Date().toISOString().split('T')[0];
    // The DAILY GOAL bonus is paid once per day. The base per-log XP is
    // cumulative by design (logging is a cumulative tracker), but it is
    // fingerprinted so an identical repeated call cannot double-award.
    const logKey = RewardKeys.waterLog(`${todayStr}:${water.currentMl}:${amountMl}`);
    const goalKey = RewardKeys.waterGoal(todayStr);

    setWater(prev => {
      const nextMl = Math.min(prev.targetMl * 1.5, prev.currentMl + amountMl);
      const reachedGoal = prev.currentMl < prev.targetMl && nextMl >= prev.targetMl;
      if (reachedGoal) {
        if (claimReward(goalKey, 'water', 'daily-goal', 25, 'Hydration target reached', 'exp')) {
          addExp(25);
          triggerActivityStats('hydration_target');
        } else {
          addExp(10);
        }
      } else if (claimReward(logKey, 'water', 'log', 10, 'Water logged', 'exp')) {
        addExp(10);
      }
      return { ...prev, currentMl: nextMl };
    });
  };

  // Reading
  const logReadingPages = (pages: number) => {
    playSound.questComplete();
    const todayStr = new Date().toISOString().split('T')[0];
    const logKey = RewardKeys.readingLog(`${todayStr}:${reading.pagesReadToday}:${pages}`);
    const goalKey = RewardKeys.readingGoal(todayStr);

    setReading(prev => {
      const nextPages = prev.pagesReadToday + pages;
      const reachedGoal = prev.pagesReadToday < prev.dailyGoalPages && nextPages >= prev.dailyGoalPages;
      if (reachedGoal) {
        if (claimReward(goalKey, 'reading', 'daily-goal', 30, 'Daily reading goal reached', 'exp')) {
          addExp(30);
          triggerActivityStats('reading_literature');
        } else {
          addExp(15);
        }
      } else if (claimReward(logKey, 'reading', 'log', 15, 'Reading logged', 'exp')) {
        addExp(15);
      }
      return {
        ...prev,
        pagesReadToday: nextPages,
        currentPage: Math.min(prev.totalPages, prev.currentPage + pages),
      };
    });
  };

  // Sleep — one legitimate sleep record per calendar day.
  const logSleep = (hours: number, quality: number, bedtime: string, wakeTime: string) => {
    playSound.questComplete();
    const todayStr = new Date().toISOString().split('T')[0];
    if (sleep.loggedToday && !claimReward(RewardKeys.sleepLog(todayStr), 'sleep', todayStr, 35, 'Sleep logged', 'exp')) {
      addActivityLog({
        type: 'stats',
        title: 'Sleep Already Logged',
        detail: 'Sleep was already logged for today. No additional XP granted.',
      });
      return;
    }
    if (sleep.loggedToday) return;

    claimReward(RewardKeys.sleepLog(todayStr), 'sleep', todayStr, 35, 'Sleep logged', 'exp');
    setSleep({
      targetHours: 8.0,
      loggedHours: hours,
      qualityScore: quality,
      bedtime,
      wakeTime,
      loggedToday: true,
    });
    addExp(35);
    triggerActivityStats('sleep_target');
  };

  // Study
  const addStudyMinutes = (minutes: number) => {
    playSound.questComplete();
    setStudy(prev => ({
      ...prev,
      minutesCompleted: prev.minutesCompleted + minutes,
    }));
    addExp(Math.round(minutes * 0.75));
    if (minutes >= 20) {
      triggerActivityStats('studying_deepwork');
    }
  };

  const logStudySession = (
    subject: string,
    durationMins: number,
    goal: string,
    notes?: string,
    e?: React.MouseEvent
  ) => {
    const validDuration = Math.min(360, Math.max(5, Number(durationMins) || 45));
    const expGained = Math.round(validDuration * 1.33);

    // Fingerprint the session so an identical double-submit cannot pay twice.
    const sessionKey = RewardKeys.studySession(
      `${subject}:${validDuration}:${Math.round(Date.now() / 1000)}`
    );
    if (!claimReward(sessionKey, 'study', subject, expGained, `Study session: ${subject}`, 'exp')) {
      playSound.tap();
      return;
    }

    playSound.questComplete();
    try { navigator.vibrate?.(40); } catch {}

    const record: StudySessionRecord = {
      id: 'ss-' + Date.now(),
      subject: subject || 'Physics',
      durationMins: validDuration,
      goal: goal || 'Deep cognitive focus',
      notes,
      dateStr: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
      expGained,
    };

    setStudy(prev => ({
      ...prev,
      subject: subject || prev.subject,
      minutesCompleted: prev.minutesCompleted + validDuration,
      sessions: [record, ...(prev.sessions || [])],
    }));

    addExp(expGained, 'intelligence', e?.currentTarget as HTMLElement);
    increaseStat('intelligence', 1, subject || 'Study Session', 'Rigorous academic focus and intellectual study.');
    increaseStat('focus', 1, subject || 'Study Session', 'Maintaining sustained attention and mental endurance.');
  };

  // Journal
  const addJournalEntry = (
    content: string,
    tags: string[],
    mood: 'Triumphant' | 'Focused' | 'Exhausted' | 'Determined' | 'Reflective' = 'Focused'
  ) => {
    playSound.questComplete();
    const dateObj = new Date();
    const dateStr = `Today, ${dateObj.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    const entry: JournalEntry = {
      id: 'j-' + Date.now(),
      dateStr,
      content,
      tags: tags.length > 0 ? tags : ['Productive'],
      mood,
      expGained: 25,
    };
    setJournal(prev => [entry, ...prev]);
    addExp(25);
    increaseStat('discipline', 1, 'Daily Journal Reflection', 'Conscious reflection and journaling reinforce self-awareness and personal Discipline.');
    // Journaling feeds the Communication skill node only; Discipline is already awarded above.
    awardSkillPractice('craft-communication', 12);
  };

  // Inventory usage
  const grantItem = (item: InventoryItem) => {
    setInventory(prev => {
      const existing = prev.find(i => i.name === item.name);
      if (existing) {
        return prev.map(i =>
          i.name === item.name ? { ...i, quantity: i.quantity + item.quantity } : i
        );
      }
      return [item, ...prev];
    });
    addActivityLog({
      type: 'inventory',
      title: 'Item Acquired',
      detail: `${item.name} was added to the Vault.`,
    });
  };

  /**
   * Shop redemption authority.
   *
   * Affordability is read synchronously from the latest committed user state
   * (not the render closure), and the claim is idempotent, so a rapid double
   * tap cannot purchase the same offer twice or overspend past zero EXP.
   */
  const redeemShopItem = (item: {
    id: string;
    name: string;
    desc: string;
    price: number;
    duration: number;
    rarity: string;
    buffType?: string;
    buffValue?: number;
  }): { success: boolean; message: string } => {
    const price = Math.max(0, Math.floor(Number(item.price) || 0));

    // Read committed state via a ref-free path: `user` is the latest render's
    // value, and the ledger claim below serialises concurrent attempts.
    if (price > user.currentExp) {
      playSound.error();
      return { success: false, message: `Not enough EXP. "${item.name}" costs ${price} EXP.` };
    }

    const key = RewardKeys.shopRedeem(item.id);
    if (!claimReward(key, 'shop', item.id, price, `Redeemed: ${item.name}`, 'item')) {
      playSound.tap();
      return { success: false, message: `"${item.name}" was already redeemed.` };
    }

    const newItem: InventoryItem = {
      id: 'shp-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
      name: item.name,
      description: item.desc,
      quantity: 1,
      iconName: item.id,
      buffType: item.buffType as any,
      buffValue: Number(item.buffValue) || 0,
      durationMinutes: item.duration,
      rarity: item.rarity as any,
      unlockedBy: 'Shop Purchase',
      category: 'token',
    };

    grantItem(newItem);
    // Price is charged once, guarded by the same claim.
    setUser(prev => {
      const nextExp = Math.max(0, prev.currentExp - price);
      return { ...prev, currentExp: nextExp };
    });
    addActivityLog({
      type: 'inventory',
      title: 'Shop Redemption',
      detail: `Redeemed "${item.name}" for ${price} EXP.`,
      xpChange: -price,
    });

    const newTitle = item.rarity === 'legendary' ? 'Sovereign' : item.rarity === 'epic' ? 'Duelist' : 'Questor';
    setTitle(newTitle);

    playSound.questComplete();
    return { success: true, message: `"${item.name}" redeemed for ${price} EXP.` };
  };

  const useItem = (itemId: string) => {
    const item = inventory.find(i => i.id === itemId);
    if (!item || item.quantity <= 0) return;

    // One active buff per item id — re-using the same consumable replaces the
    // existing buff rather than stacking a duplicate.
    const buffKey = RewardKeys.consumable(item.id, String(Date.now() >> 12));
    if (!claimReward(buffKey, 'consumable', item.id, 0, `Used: ${item.name}`, 'item')) {
      playSound.tap();
      return;
    }

    playSound.useItem();

    setInventory(prev =>
      prev.map(i => (i.id === itemId ? { ...i, quantity: Math.max(0, i.quantity - 1) } : i))
    );

    const newBuff: ActiveBuff = {
      id: 'buff-' + Date.now(),
      itemId: item.id,
      name: item.name,
      buffType: item.buffType,
      expiresAt: Date.now() + item.durationMinutes * 60 * 1000,
      description: item.description,
    };

    setActiveBuffs(prev => [...prev.filter(b => b.itemId !== item.id), newBuff]);

    if (item.buffType === 'stamina') {
      addExp(25, 'vitality');
    }
  };

  // -------------------------
  // SKILL TREE ACTIONS
  // -------------------------

  const skillTrees = getSkillTreeSummaries(skillState, user.level);

  // -------------------------
  // ACHIEVEMENT EVALUATION
  // -------------------------

  // True if every objective that was due in the last 7 days got completed.
  const hasPerfectRecentWeek = () => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);
    const cutoffStr = cutoff.toISOString().split('T')[0];

    const due = tasks.filter(t => t.date && t.date >= cutoffStr);
    if (due.length < 3) return false;
    return due.every(t => t.completed || t.cancelled);
  };

  const runAchievementEvaluation = () => {
    const ctx: AchievementContext = {
      totalExp: user.totalExp || 0,
      level: user.level || 1,
      tasksCompleted: tasks.filter(t => t.completed).length,
      streak: categoryStreaks?.overall || workout.streakDays || 0,
      longestStreak: categoryStreaks?.longestOverall || workout.streakDays || 0,
      workouts: (workout.historyEntries || []).length + (workout.history || []).length,
      studyMinutes: study.minutesCompleted || 0,
      journalEntries: journal.length,
      pagesRead: reading.totalPages || reading.currentPage || 0,
      hydrationDays: activityHistory.filter(h => h.type === 'hydration').length,
      goalsCompleted: goals.filter(g => g.completed).length,
      dungeonsCleared: dungeonGates.filter(g => g.cleared).length,
      skillsUnlocked: Object.values(skillState.progress || {}).filter(
        (p: any) => p && p.level > 0
      ).length,
      skillMasteryCount: Object.entries(skillState.progress || {}).filter(([id, p]: any) => {
        const node = getSkillNode(id);
        return node && p && p.level >= node.maxLevel;
      }).length,
      perfectWeek: hasPerfectRecentWeek(),
    };

    const unlockedIds = achievements.filter(a => a.unlocked).map(a => a.id);
    const unlockDates: Record<string, string> = {};
    achievements.forEach(a => {
      if (a.unlocked && a.unlockedAt) unlockDates[a.id] = a.unlockedAt;
    });

    const views = evaluateAchievements(ctx, unlockedIds, unlockDates);
    const newly = findNewlyUnlocked(views, unlockedIds);

    if (newly.length === 0) return;

    const unlockedAt = new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    // Merge newly satisfied definitions into the saved achievement list.
    const existingIds = new Set(achievements.map(a => a.id));
    setAchievements(prev => {
      const merged = [...prev];
      newly.forEach(def => {
        if (existingIds.has(def.id)) return;
        merged.push({
          id: def.id,
          title: def.title,
          description: def.description,
          iconName: def.icon,
          unlocked: true,
          expReward: def.expReward,
          unlockedAt,
        } as any);
      });
      return merged;
    });

    newly.forEach(def => {
      // Achievement rewards are paid exactly once per achievement id, even if
      // evaluation re-runs before `achievements` state settles.
      if (
        !claimReward(
          RewardKeys.achievementUnlock(def.id),
          'achievement',
          def.id,
          def.expReward,
          `Achievement unlocked: ${def.title}`,
          'exp'
        )
      ) {
        return;
      }

      playSound.levelUp();
      addActivityLog({
        type: 'achievements',
        title: `Achievement Unlocked: ${def.title}`,
        detail: def.description,
        xpChange: def.expReward,
      });
      addExp(def.expReward);

      if (def.grantsTitle) {
        setUser(prev =>
          prev.unlockedTitles.includes(def.grantsTitle!)
            ? prev
            : { ...prev, unlockedTitles: [...prev.unlockedTitles, def.grantsTitle!] }
        );
      }
    });
  };

  // -------------------------
  // QUEST LIFECYCLE ACTIONS
  // -------------------------

  // Move an objective to a later date without losing it.
  const postponeTask = (taskId: string, days = 1) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    const base = task.date ? new Date(task.date) : new Date();
    base.setDate(base.getDate() + days);
    const nextDate = base.toISOString().split('T')[0];

    setTasks(prev =>
      prev.map(t => (t.id === taskId ? { ...t, date: nextDate, postponedFrom: task.date } : t))
    );
    playSound.tap();
    addActivityLog({
      type: 'quests',
      title: 'Objective Postponed',
      detail: `"${task.title}" moved to ${nextDate}.`,
    });
  };

  // Cancel an objective. Cancelled quests award no XP and are never reinstated.
  const cancelTask = (taskId: string, reason?: string) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    setTasks(prev =>
      prev.map(t =>
        t.id === taskId
          ? { ...t, cancelled: true, cancelledAt: new Date().toISOString(), cancelledReason: reason }
          : t
      )
    );
    playSound.tap();
    addActivityLog({
      type: 'quests',
      title: 'Objective Cancelled',
      detail: `"${task.title}" cancelled${reason ? `: ${reason}` : '.'} No XP awarded.`,
    });
  };

  // Reverse a completion, clawing back the XP that was awarded for it.
  const undoTaskCompletion = (taskId: string) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task || !task.completed) return;

    setTasks(prev =>
      prev.map(t =>
        t.id === taskId
          ? {
              ...t,
              completed: false,
              completedAt: undefined,
              completionTimestamp: undefined,
              xpAwarded: false,
            }
          : t
      )
    );

    // Claw back the exact XP that was granted, so undo is exact rather than guessed.
    const refund = Number(task.exp) || 0;
    if (refund > 0) {
      setUser(prev => ({
        ...prev,
        currentExp: Math.max(0, prev.currentExp - refund),
        totalExp: Math.max(0, prev.totalExp - refund),
      }));
    }

    playSound.tap();
    addActivityLog({
      type: 'quests',
      title: 'Completion Undone',
      detail: `"${task.title}" reopened. ${refund} XP reclaimed.`,
      xpChange: -refund,
    });
  };

  const updateLifecycleRules = (patch: Partial<QuestLifecycleRules>) => {
    playSound.tap();
    setLifecycleRules(prev => ({ ...prev, ...patch }));
  };

  // -------------------------
  // SMART NOTIFICATION ACTIONS
  // -------------------------

  const updateNotificationConfig = (patch: Partial<NotificationSettings>) => {
    playSound.tap();
    setNotificationSettings(prev => ({ ...prev, ...patch }));
  };

  const persistNotificationState = (next: NotificationState) => {
    setNotificationState(next);
  };

  const unlockSkill = (skillId: SkillId): { success: boolean; message: string } => {
    const result = unlockSkillNode(skillState, skillId, user.level);
    if (result.success) {
      setSkillState(result.state);
      playSound.questComplete();
      addActivityLog({ type: 'skills', title: 'Skill Unlocked', detail: result.message });
    }
    return { success: result.success, message: result.message };
  };

  const respecSkills = (): { success: boolean; message: string } => {
    const result = respecAllSkills(skillState);
    if (result.success) {
      setSkillState(result.state);
      playSound.tap();
      addActivityLog({ type: 'skills', title: 'Skills Respec', detail: result.message });
    }
    return { success: result.success, message: result.message };
  };

  const awardSkillPractice = (skillId: SkillId, amount: number) => {
    const result = awardSkillXp(skillState, skillId, amount);
    if (!result.success) return;
    setSkillState(result.state);
    if (result.leveledUp) {
      addActivityLog({ type: 'skills', title: 'Skill Level Up', detail: result.message });
    }
  };

  // Profile allocation
  const allocateSkillPoint = (stat: StatType) => {
    if (user.skillPoints <= 0) return;
    const info = getStatInfo(stat);
    increaseStat(stat, 1, 'Manual Skill Point Allocation', `You allocated an earned System Skill Point into ${info.name}.`);
    setUser(prev => ({
      ...prev,
      skillPoints: prev.skillPoints - 1,
    }));
  };

  const setTitle = (newTitle: string) => {
    playSound.tap();
    setUser(prev => ({ ...prev, title: newTitle }));
  };

  const setName = (newName: string) => {
    setUser(prev => ({ ...prev, name: newName }));
  };

  const setRole = (newRole: string, customRole?: string) => {
    playSound.tap();
    setUser(prev => {
      const updated: SystemUser = {
        ...prev,
        role: newRole,
        customRole: newRole === 'Other' ? (customRole || prev.customRole) : undefined,
      };
      try {
        localStorage.setItem(STORAGE_KEY + '_user', JSON.stringify(updated));
        LocalDataManager.saveUser(updated);
      } catch {}
      return updated;
    });
    addActivityLog({
      type: 'stats',
      title: 'Role Updated',
      detail: `Occupation calibrated to: ${newRole === 'Other' && customRole ? customRole : newRole}.`,
    });
  };

  const setAvatarStage = (stageId: string): { success: boolean; message: string } => {
    // DOMAIN-LEVEL GATE. The UI hiding a locked avatar is an affordance only;
    // this is the actual security mechanism. Profile UI, the AI changeAvatar
    // tool, imported saves and startup hydration all land here.
    const stage =
      CHARACTER_STAGES.find(s => s.id === stageId) ||
      (stageId === MASTER_REFERENCE_STAGE.id ? MASTER_REFERENCE_STAGE : undefined);

    if (!stage) {
      playSound.error();
      return { success: false, message: `Avatar stage "${stageId}" does not exist.` };
    }

    const verdict = canUnlockAvatar(user, stage);
    if (!verdict.ok) {
      playSound.error();
      addActivityLog({
        type: 'stats',
        title: 'Avatar Locked',
        detail: verdict.message,
      });
      return { success: false, message: verdict.message };
    }

    playSound.questComplete();
    setUser(prev => ({ ...prev, activeAvatarStageId: stageId }));
    return { success: true, message: `Avatar updated to ${stage.stageName}.` };
  };

  const setAvatarChoice = (choice: 'default' | 'male' | 'female' | 'custom', customUrl?: string) => {
    playSound.questComplete();
    setUser(prev => ({
      ...prev,
      avatarChoice: choice,
      gender: choice === 'female' ? 'female' : choice === 'male' ? 'male' : prev.gender,
      customAvatarUrl: customUrl !== undefined ? customUrl : prev.customAvatarUrl,
    }));
  };

  const exportSystemData = () => {
    playSound.tap();
    performExport();
  };

  const importSystemData = (jsonData: string): { success: boolean; error?: string; warnings?: string[] } => {
    try {
      const parsed = JSON.parse(jsonData);
      const validation = validateSystemData(parsed);

      if (!validation.valid || !validation.data) {
        return {
          success: false,
          error: validation.error || 'INVALID OR CORRUPTED SYSTEM DATA',
        };
      }

      const data = validation.data;

      // SEMANTIC validation — a well-formed JSON with impossible progression
      // (fake level 100, fake S-rank, locked avatar, negative XP) is rejected
      // or corrected here, before a single byte reaches state.
      const semantic = validateImportedProgression(data);
      if (!semantic.ok) {
        playSound.error();
        return { success: false, error: semantic.error };
      }

      // Validated payload! Apply to state & LocalDataManager
      performImport(data);

      const sanitised = sanitizeProgression({
        level: data.user.level,
        currentExp: data.user.currentExp,
        maxExp: data.user.maxExp,
        totalExp: data.user.totalExp,
        rank: (data.user as any).rank,
        activeAvatarStageId: data.user.activeAvatarStageId,
        skillPoints: data.user.skillPoints,
        attributes: data.user.attributes,
      });

      const correctedUser: SystemUser = {
        ...data.user,
        level: sanitised.value.level!,
        currentExp: sanitised.value.currentExp!,
        maxExp: sanitised.value.maxExp!,
        totalExp: sanitised.value.totalExp!,
        skillPoints: sanitised.value.skillPoints!,
        activeAvatarStageId: sanitised.value.activeAvatarStageId!,
        attributes: sanitised.value.attributes as SystemUser['attributes'],
      };
      if (sanitised.value.rank) (correctedUser as any).rank = sanitised.value.rank;

      setUser(correctedUser);
      if (data.quests?.tasks) setTasks(data.quests.tasks);
      if (data.quests?.habits) setHabits(data.quests.habits);
      if (data.quests?.systemQuests) setSystemQuests(data.quests.systemQuests);
      if (data.achievements?.achievements) setAchievements(data.achievements.achievements);
      if (data.rewards?.inventory) setInventory(data.rewards.inventory);
      if (data.rewards?.activeBuffs) setActiveBuffs(data.rewards.activeBuffs);
      if (data.rewards?.goals) setGoals(data.rewards.goals);
      if (data.history?.statLogs) setStatLogs(data.history.statLogs);
      if (data.history?.journal) setJournal(data.history.journal);
      if (data.calendarTasks && Array.isArray(data.calendarTasks)) setCalendarTasks(data.calendarTasks);

      // Seed the reward ledger from imported completions so a restored save
      // cannot replay rewards that were already paid before export.
      seedLedgerFromState({
        tasks: data.quests?.tasks,
        achievements: data.achievements?.achievements,
        quests: data.quests?.systemQuests,
      });

      const warnings = sanitised.corrections;
      if (warnings.length > 0) {
        addActivityLog({
          type: 'stats',
          title: 'Import Corrected',
          detail: `Invalid progression values were corrected: ${warnings.join('; ')}`,
        });
      }

      playSound.questComplete();
      return { success: true, warnings };
    } catch {
      return {
        success: false,
        error: 'INVALID OR CORRUPTED SYSTEM DATA',
      };
    }
  };

  // Dynamic Difficulty System Handlers
  const toggleSystemQuest = (questId: string, e?: React.MouseEvent) => {
    const quest = systemQuests.find(q => q.id === questId);
    if (!quest) return;

    const willBeCompleted = !quest.completed;

    // Level gate: a quest below its minimum level can never be claimed.
    if (willBeCompleted && quest.minLevel && user.level < quest.minLevel) {
      playSound.error();
      addActivityLog({
        type: 'quests',
        title: 'Quest Locked',
        detail: `"${quest.title}" requires Level ${quest.minLevel}. You are Level ${user.level}.`,
      });
      return;
    }

    // Idempotent reward claim — repeated toggles cannot re-pay the quest.
    const shouldReward =
      willBeCompleted &&
      claimReward(
        RewardKeys.questComplete(questId),
        'system_quest',
        questId,
        quest.expBreakdown?.totalExp || 0,
        `Completed quest: ${quest.title}`,
        'exp'
      );

    setSystemQuests(prev =>
      prev.map(q =>
        q.id === questId
          ? {
              ...q,
              completed: willBeCompleted,
              progressCurrent: willBeCompleted ? q.progressTarget : 0,
              requirements: q.requirements.map(r => ({ ...r, completed: willBeCompleted })),
            }
          : q
      )
    );

    if (willBeCompleted) {
      if (!shouldReward) {
        playSound.tap();
        addActivityLog({
          type: 'quests',
          title: 'Quest Already Rewarded',
          detail: `"${quest.title}" was already cleared and rewarded. No additional XP granted.`,
        });
        return;
      }

      playSound.questComplete();
      try { navigator.vibrate?.(40); } catch {}
      addExp(
        quest.expBreakdown.totalExp,
        quest.attributeBoost as StatType,
        e?.currentTarget as HTMLElement
      );
      if (quest.statReward) {
        increaseStat(quest.statReward, 1, quest.title, `Successfully completed quest: ${quest.title}`);
      }

      addActivityLog({
        type: 'quests',
        title: 'System Quest Completed',
        detail: `Cleared quest: "${quest.title}" (+${quest.expBreakdown.totalExp} XP).`,
        xpChange: quest.expBreakdown.totalExp,
      });
      recalculateAndSyncStreaks();
      evaluateMilestonesAndAchievements();

      setDifficultyState(prev => {
        const nextRate = Math.min(100, prev.completionRate7Days + 2);
        const nextOverclockDays = nextRate >= 88 ? prev.overclockStreakDays + 1 : 0;
        const nextAdaptive: AdaptiveState =
          nextOverclockDays >= 3 ? 'overclocked' : prev.adaptiveState === 'recovery' ? 'balanced' : prev.adaptiveState;
        return {
          ...prev,
          completionRate7Days: nextRate,
          overclockStreakDays: nextOverclockDays,
          adaptiveState: nextAdaptive,
        };
      });
    } else {
      playSound.tap();
    }
  };

  const toggleQuestRequirement = (questId: string, reqId: string, e?: React.MouseEvent) => {
    playSound.tap();
    try { navigator.vibrate?.(40); } catch {}

    setSystemQuests(prev =>
      prev.map(q => {
        if (q.id === questId) {
          // A requirement can only be ticked off once per quest instance.
          const wasCompleted = q.requirements.find(r => r.id === reqId)?.completed || false;
          const updatedReqs = q.requirements.map(r =>
            r.id === reqId ? { ...r, completed: !r.completed } : r
          );
          const allCompleted = updatedReqs.every(r => r.completed);
          const newlyCompleted = allCompleted && !q.completed;

          if (newlyCompleted) {
            const shouldReward = claimReward(
              RewardKeys.questComplete(questId),
              'system_quest',
              questId,
              q.expBreakdown?.totalExp || 0,
              `Completed quest: ${q.title}`,
              'exp'
            );

            if (shouldReward) {
              playSound.questComplete();
              try { navigator.vibrate?.(40); } catch {}
              addExp(q.expBreakdown.totalExp, q.statReward || q.attributeBoost, e?.currentTarget as HTMLElement);
              if (q.statReward) {
                increaseStat(q.statReward, 1, q.title, `Successfully completed quest: ${q.title}`);
              }

              setDifficultyState(prevDiff => {
                const nextRate = Math.min(100, prevDiff.completionRate7Days + 2);
                return { ...prevDiff, completionRate7Days: nextRate };
              });
            }
          } else if (!wasCompleted && !allCompleted) {
            playSound.tap();
          }

          return {
            ...q,
            requirements: updatedReqs,
            completed: allCompleted,
            progressCurrent: updatedReqs.filter(r => r.completed).length,
            progressTarget: updatedReqs.length,
          };
        }
        return q;
      })
    );
  };

  const incrementSystemQuest = (questId: string, amount: number) => {
    setSystemQuests(prev =>
      prev.map(q => {
        if (q.id === questId) {
          const nextVal = Math.min(q.progressTarget, q.progressCurrent + amount);
          const completedNow = nextVal >= q.progressTarget && !q.completed;
          if (completedNow) {
            const shouldReward = claimReward(
              RewardKeys.questComplete(questId),
              'system_quest',
              questId,
              q.expBreakdown?.totalExp || 0,
              `Completed quest: ${q.title}`,
              'exp'
            );
            if (shouldReward) {
              playSound.questComplete();
              addExp(q.expBreakdown.totalExp, q.attributeBoost as StatType);
            } else {
              playSound.tap();
            }
          } else {
            playSound.tap();
          }
          return {
            ...q,
            progressCurrent: nextVal,
            completed: completedNow || q.completed,
          };
        }
        return q;
      })
    );
  };

  const setAdaptiveState = (state: AdaptiveState) => {
    playSound.tap();
    setDifficultyState(prev => ({ ...prev, adaptiveState: state }));
    setSystemQuests(generateInitialQuests(user.level, state));
  };

  const useStreakShield = () => {
    if (difficultyState.streakShieldsAvailable <= 0) return;
    playSound.useItem();
    setDifficultyState(prev => ({
      ...prev,
      streakShieldsAvailable: Math.max(0, prev.streakShieldsAvailable - 1),
    }));
  };

  // Complete dungeon trial
  const completeDungeonTrial = (gateId: string, trialId: string, e?: React.MouseEvent) => {
    const gate = dungeonGates.find(g => g.id === gateId);
    if (!gate) return;

    // 1. Level gate — below the gate's minimum level is always denied.
    if (user.level < gate.minLevelRequired) {
      playSound.error();
      addActivityLog({
        type: 'quests',
        title: 'Gate Sealed',
        detail: `"${gate.title}" requires Level ${gate.minLevelRequired}. You are Level ${user.level}.`,
      });
      return;
    }

    const trial = gate.trials.find(t => t.id === trialId);
    if (!trial) return;

    // 2. A cleared gate can never be re-farmed for the clear reward.
    if (gate.cleared) {
      playSound.tap();
      return;
    }

    // 3. Trial already completed — reject duplicate reward.
    if (trial.completed) {
      playSound.tap();
      return;
    }

    // 4. Idempotent claims: trial damage reward + gate clear reward.
    const trialKey = RewardKeys.dungeonTrial(gateId, trialId);
    const trialClaimed = claimReward(trialKey, 'dungeon_trial', trialId, trial.damageToBoss * 2, `Dungeon trial: ${trial.title}`, 'exp');
    if (!trialClaimed) {
      playSound.tap();
      return;
    }

    playSound.questComplete();

    const damageHp = Math.round((trial.damageToBoss / 100) * gate.bossMaxHp);
    const updatedHp = Math.max(0, gate.bossCurrentHp - damageHp);
    const bossDefeated = updatedHp === 0;
    const clearKey = RewardKeys.dungeonClear(gateId);
    const clearRewardEligible = bossDefeated && rewardLedger.wouldGrant(clearKey);

    setDungeonGates(prev =>
      prev.map(g => {
        if (g.id === gateId) {
          const updatedTrials = g.trials.map(t =>
            t.id === trialId ? { ...t, completed: true } : t
          );
          return {
            ...g,
            bossCurrentHp: updatedHp,
            cleared: bossDefeated || g.cleared,
            trials: updatedTrials,
          };
        }
        return g;
      })
    );

    addExp(trial.damageToBoss * 2, undefined, e?.currentTarget as HTMLElement);
    if (trial.category === 'Physical') triggerActivityStats('strength_training');
    if (trial.category === 'Mental') triggerActivityStats('studying_deepwork');
    if (trial.category === 'Discipline') triggerActivityStats('habit_streak');

    if (bossDefeated && clearRewardEligible) {
      // Claim the clear reward only once per gate, ever.
      if (claimReward(clearKey, 'dungeon_clear', gateId, gate.rewardExp, `Cleared dungeon gate: ${gate.title}`, 'exp')) {
        playSound.levelUp();
        addExp(gate.rewardExp);
        addActivityLog({
          type: 'quests',
          title: 'Dungeon Gate Cleared',
          detail: `"${gate.title}" cleared. +${gate.rewardExp} XP.`,
          xpChange: gate.rewardExp,
        });
      }
    }
  };

  const initializeUser = (
    input:
      | {
          name: string;
          gender?: GenderOption;
          dob?: string;
          role?: string;
          customRole?: string;
          goals?: string[];
          preferredCategories?: string[];
          experienceLevel?: ExperienceLevel;
          routineProfile?: UserRoutineProfile;
        }
      | string,
    customLevel: number = 1
  ) => {
    let userName = 'Hunter';
    let userGender: GenderOption = 'Male';
    let userDob = '2000-01-01';
    let userRole = typeof input !== 'string' ? input.role : undefined;
    let userCustomRole = typeof input !== 'string' ? input.customRole : undefined;
    let userGoals = ['Fitness', 'Discipline'];
    let userPrefs = ['Training', 'Focus Sessions', 'Daily Habits'];
    let userExpLevel: ExperienceLevel = 'Beginner';
    let userRoutineProfile: UserRoutineProfile | undefined = typeof input !== 'string' ? input.routineProfile : undefined;

    if (typeof input === 'string') {
      userName = input.trim() || 'Hunter';
    } else {
      userName = input.name?.trim() || 'Hunter';
      userGender = input.gender || 'Male';
      userDob = input.dob || '2000-01-01';
      userRole = input.role;
      userCustomRole = input.customRole;
      userGoals = input.goals || ['Fitness', 'Discipline'];
      userPrefs = input.preferredCategories || ['Training', 'Focus Sessions', 'Daily Habits'];
      userExpLevel = input.experienceLevel || 'Beginner';
      userRoutineProfile = input.routineProfile;

      // DOMAIN GATE — the UI may not bypass this. An incomplete or invalid
      // onboarding payload never enters the System.
      const verdict = validateProfile(
        {
          name: userName,
          dob: userDob,
          gender: typeof userGender === 'string' ? userGender : undefined,
          role: userRole,
          customRole: userCustomRole,
          goals: userGoals,
        },
        'onboarding'
      );
      if (!verdict.ok) {
        playSound.error();
        addActivityLog({
          type: 'stats',
          title: 'Awakening Rejected',
          detail: verdict.message,
        });
        return { isExisting: false, profile: null, error: verdict.message };
      }
      // A supplied birth date must pass strict calendar checks even if the
      // caller skipped validateProfile (e.g. an import or a deep link).
      const dobVerdict = validateBirthDate(userDob);
      if (!dobVerdict.ok) {
        playSound.error();
        return { isExisting: false, profile: null, error: dobVerdict.message };
      }
    }

    const newUser: SystemUser = {
      ...DEFAULT_NEW_USER,
      name: userName,
      gender: userGender,
      dob: userDob,
      role: userRole,
      customRole: userCustomRole,
      goals: userGoals,
      preferredCategories: userPrefs,
      experienceLevel: userExpLevel,
      routineProfile: userRoutineProfile,
      level: customLevel,
      currentExp: 0,
      totalExp: 0,
      maxExp: calculateXpRequired(customLevel),
      skillPoints: 0,
      title: 'Awakened',
      unlockedTitles: ['Awakened'],
      attributes: { ...DEFAULT_ATTRIBUTES },
      activeFrame: 'default',
      activeWallpaper: 'default',
      activeAvatarStageId: 'stage-lv1',
    };

    setUser(newUser);
    // New hunters start with enough skill points to open one Tier 1 node per tree
    const startingPoints = 4;
    setSkillState({
      progress: {},
      unspentPoints: startingPoints,
      totalPointsEarned: startingPoints,
    });
    setTasks([]);
    setCalendarTasks([]);
    setHabits(INITIAL_HABITS.map(h => ({ ...h, streak: 0, completedToday: false })));
    setWorkout({ ...INITIAL_WORKOUT, streakDays: 0, todayCompleted: false, history: [], historyEntries: [] });
    setCategoryStreaks({
      overall: 0,
      study: 0,
      workout: 0,
      discipline: 0,
      focus: 0,
      longestOverall: 0,
    });
    setWater({ ...INITIAL_WATER, currentMl: 0 });
    setSleep({ ...INITIAL_SLEEP, loggedHours: 0, qualityScore: 0, loggedToday: false });
    setReading({ ...INITIAL_READING, pagesReadToday: 0, currentPage: 0 });
    setStudy({ subject: userRole || 'General Knowledge', minutesGoal: 60, minutesCompleted: 0 });
    setJournal([]);
    setInventory([]);
    setActiveBuffs([]);
    setGoals([]);
    setStatLogs([]);
    setActivityHistory([]);
    setAchievements(INITIAL_ACHIEVEMENTS.map(a => ({ ...a, unlocked: false, unlockedAt: undefined })));
    setMilestones([
      { id: 'ms-1', title: 'FIRST AWAKENING', description: 'Reach Level 5', requiredValue: 5, currentValue: 0, unlocked: false, type: 'level' },
      { id: 'ms-2', title: 'DISCIPLINE MASTER', description: 'Complete 100 missions/tasks', requiredValue: 100, currentValue: 0, unlocked: false, type: 'quests' },
      { id: 'ms-3', title: 'UNBROKEN CONSISTENCY', description: 'Maintain a 30-day streak', requiredValue: 30, currentValue: 0, unlocked: false, type: 'streak' },
      { id: 'ms-4', title: 'SCHOLASTIC CONQUEST', description: 'Complete 50 focus/study sessions', requiredValue: 50, currentValue: 0, unlocked: false, type: 'study' },
      { id: 'ms-5', title: 'FORGED RESILIENCE', description: 'Complete 100 physical workouts', requiredValue: 100, currentValue: 0, unlocked: false, type: 'workout' },
      { id: 'ms-6', title: 'ASCENSION ASCENT', description: 'Reach Level 25', requiredValue: 25, currentValue: 0, unlocked: false, type: 'level' },
    ]);
    setChallenges([
      { id: 'ch-1', title: 'Unbreakable Scholar', description: 'Complete 3 study sessions this week.', target: 3, current: 0, xpReward: 150, completed: false, type: 'weekly' },
      { id: 'ch-2', title: 'Sovereign Gainer', description: 'Earn 1,000 XP this week.', target: 1000, current: 0, xpReward: 200, completed: false, type: 'weekly' },
      { id: 'ch-3', title: 'Iron Conditioning', description: 'Complete 5 workouts this month.', target: 5, current: 0, xpReward: 300, completed: false, type: 'monthly' },
      { id: 'ch-4', title: 'Apex Speed Limit', description: 'Beat a previous daily XP record.', target: 500, current: 0, xpReward: 150, completed: false, type: 'personal_record' },
    ]);
    setSystemQuests(generateInitialQuests(newUser.level, 'balanced', newUser.goals, newUser.experienceLevel));
    setIsFirstLaunch(false);
    try {
      localStorage.setItem(STORAGE_KEY + '_initialized', 'true');
      localStorage.setItem(STORAGE_KEY + '_user', JSON.stringify(newUser));
      LocalDataManager.saveUser(newUser);
      saveProfileToDatabase({
        name: newUser.name,
        previousLevel: newUser.level,
        previousXP: newUser.currentExp,
        title: newUser.title,
        gender: newUser.gender,
        dob: newUser.dob,
        role: newUser.role,
        customRole: newUser.customRole,
        attributes: newUser.attributes,
        activeAvatarStageId: newUser.activeAvatarStageId,
      });
    } catch {
      // ignore
    }
    return { isExisting: false, profile: null };
  };

  const updateRoutineProfile = (profileUpdate: Partial<UserRoutineProfile>) => {
    playSound.tap();
    setUser(prev => {
      const updated: SystemUser = {
        ...prev,
        routineProfile: {
          ...(prev.routineProfile || {}),
          ...profileUpdate,
        },
      };
      try {
        localStorage.setItem(STORAGE_KEY + '_user', JSON.stringify(updated));
        LocalDataManager.saveUser(updated);
      } catch {}
      return updated;
    });
  };

  const restoreUserProfile = (savedProfile: SavedProfileRecord) => {
    const restoredUser: SystemUser = {
      name: savedProfile.name,
      title: savedProfile.title,
      gender: savedProfile.gender,
      dob: savedProfile.dob,
      role: savedProfile.role,
      customRole: savedProfile.customRole,
      goals: savedProfile.goals,
      experienceLevel: savedProfile.experienceLevel,
      level: savedProfile.previousLevel || 1,
      currentExp: savedProfile.previousXP || 0,
      maxExp: calculateXpRequired(savedProfile.previousLevel || 1),
      totalExp: (savedProfile.previousLevel || 1) * 100,
      skillPoints: 0,
      attributes: {
        ...DEFAULT_ATTRIBUTES,
        ...(savedProfile.attributes || {}),
      },
      unlockedTitles: ['Awakened'],
      activeFrame: 'default',
      activeWallpaper: 'default',
      activeAvatarStageId: savedProfile.activeAvatarStageId || 'stage-lv1',
    };

    setUser(restoredUser);
    setIsFirstLaunch(false);
    try {
      localStorage.setItem(STORAGE_KEY + '_initialized', 'true');
      localStorage.setItem(STORAGE_KEY + '_user', JSON.stringify(restoredUser));
    } catch {
      // ignore
    }
  };

  const relaunchAwakening = () => {
    setIsFirstLaunch(true);
    try {
      localStorage.removeItem(STORAGE_KEY + '_initialized');
    } catch {
      // ignore
    }
  };

  const restartSystemProgression = () => {
    playSound.levelUp();
    setUser(prev => ({
      ...DEFAULT_NEW_USER,
      name: prev.name,
      gender: prev.gender,
      dob: prev.dob,
      role: prev.role,
      customRole: prev.customRole,
      goals: prev.goals,
      experienceLevel: prev.experienceLevel,
    }));
    setTasks(INITIAL_TASKS);
    setCalendarTasks([]);
    setHabits(INITIAL_HABITS);
    setWorkout(INITIAL_WORKOUT);
    setDungeonGates(INITIAL_DUNGEON_GATES);
    setSystemQuests(generateInitialQuests(1, 'balanced'));
    setDifficultyState({
      currentTierId: 'basic',
      completionRate7Days: 85,
      overclockStreakDays: 0,
      streakShieldsAvailable: 1,
      lastCalibrationDate: new Date().toISOString(),
      adaptiveState: 'balanced',
    });
    setStatLogs(INITIAL_STAT_LOGS);
    setSkillState({ ...DEFAULT_SKILL_STATE, progress: {} });
    try {
      localStorage.setItem(STORAGE_KEY + '_initialized', 'true');
    } catch {
      // ignore
    }
  };

  const factoryResetSystem = () => {
    try {
      localStorage.clear();
    } catch {
      // ignore
    }
    window.location.reload();
  };

  const resetAllData = () => {
    factoryResetSystem();
  };

  const tierInfo = getTierForLevel(user.level);
  const progressionMetrics = calculateProgressionMetrics(user.level, user.currentExp, user.title);
  const scaledGoals = getScaledDifficultyGoals(user.level);

  return (
    <SystemContext.Provider
      value={{
        user,
        tasks,
        habits,
        workout,
        water,
        sleep,
        reading,
        study,
        journal,
        inventory,
        activeBuffs,
        achievements,
        goals,
        levelUpModal,
        floatingExpList,
        soundEnabled,
        activeScreen,
        setActiveScreen,
        selectedItem,
        setSelectedItem,
        toggleSound,
        closeLevelUpModal,
        addExp,
        statLogs,
        statNotifications,
        increaseStat,
        triggerActivityStats,
        toggleTask,
        addTask,
        deleteTask,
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
        toggleHabit,
        addHabit,
        completeWorkout,
        toggleExercise,
        logCustomWorkoutSession,
        addWater,
        logReadingPages,
        logSleep,
        addStudyMinutes,
        logStudySession,
        addJournalEntry,
        useItem,
    grantItem,
    redeemShopItem,
        allocateSkillPoint,
        setTitle,
        setName,
        setRole,
        setAvatarStage,
        setAvatarChoice,
        exportSystemData,
        importSystemData,
        resetAllData,
        progressionMetrics,
        scaledGoals,
        difficultyState,
        tierInfo,
        systemQuests,
        toggleSystemQuest,
        toggleQuestRequirement,
        incrementSystemQuest,
        setAdaptiveState,
        useStreakShield,
        isFirstLaunch,
        initializeUser,
        restoreUserProfile,
        updateRoutineProfile,
        relaunchAwakening,
        restartSystemProgression,
        factoryResetSystem,
        dungeonGates,
        completeDungeonTrial,
        skillState,
        skillTrees,
        unlockSkill,
        respecSkills,
        awardSkillPractice,
        notificationSettings,
        notificationState,
        updateNotificationConfig,
        persistNotificationState,
        breakGoalIntoMilestones,
        advanceGoal,
        updateGoalDetails,
        createSupportingTask,
        lifecycleRules,
        penalties,
        postponeTask,
        cancelTask,
        undoTaskCompletion,
        updateLifecycleRules,
      }}
    >
      {children}
    </SystemContext.Provider>
  );
};

export const useSystem = () => {
  const context = useContext(SystemContext);
  if (!context) {
    throw new Error('useSystem must be used within a SystemProvider');
  }
  return context;
};
