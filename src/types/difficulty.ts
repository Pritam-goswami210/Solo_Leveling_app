import { StatType } from './system';

export type DifficultyTierId =
  | 'tutorial'
  | 'basic'
  | 'intermediate'
  | 'advanced'
  | 'elite'
  | 'master'
  | 'endgame';

export type QuestType =
  | 'daily'
  | 'weekly'
  | 'side_quest'
  | 'training'
  | 'study'
  | 'health'
  | 'discipline'
  | 'personal'
  | 'boss_challenge';

export type AdaptiveState = 'overclocked' | 'balanced' | 'recovery';

export interface DifficultyTierInfo {
  id: DifficultyTierId;
  name: string;
  subtitle: string;
  minLevel: number;
  maxLevel: number;
  expMultiplier: number;
  dimensions: {
    taskComplexity: string;
    workoutTarget: string;
    workoutMinutes: number;
    studyMinutesDaily: number;
    habitCountRequired: number;
    streakRequirementText: string;
  };
}

export interface ExpBreakdown {
  baseExp: number;
  tierBonus: number;
  complexityBonus: number;
  adaptiveBonus: number;
  totalExp: number;
  explanation: string;
}

export interface QuestRequirementItem {
  id: string;
  text: string;
  completed: boolean;
  target?: number;
  current?: number;
  unit?: string;
}

export interface SystemQuest {
  id: string;
  title: string;
  description: string;
  questType: QuestType;
  category: 'Work' | 'Health' | 'Personal' | 'Learning' | 'System' | 'Fitness';
  difficulty: 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
  expReward: number;
  statReward: StatType;
  attributeBoost: StatType;
  requirements: QuestRequirementItem[];
  progressCurrent: number;
  progressTarget: number;
  progressUnit: string;
  completed: boolean;
  expBreakdown: ExpBreakdown;
  dueDateLabel?: string;
  repeatSchedule?: 'daily' | 'weekly' | 'none';
  streakRequirement?: number;
  minLevel?: number; // Minimum user level required to unlock this quest
  isElite?: boolean;
  isRecovery?: boolean;
}

export interface DifficultySystemState {
  currentTierId: DifficultyTierId;
  adaptiveState: AdaptiveState;
  completionRate7Days: number;
  streakShieldsAvailable: number;
  lastCalibrationDate: string;
  overclockStreakDays: number;
}
