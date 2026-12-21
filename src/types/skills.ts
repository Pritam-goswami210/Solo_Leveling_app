import { StatType } from './system';

export type SkillTreeId =
  | 'body'
  | 'mind'
  | 'craft'
  | 'will';

export type SkillId = string;

export interface SkillNode {
  id: SkillId;
  name: string;
  tree: SkillTreeId;
  tier: number;
  description: string;
  /** Skill XP required to advance from `level` to `level + 1`. */
  xpPerLevel: number;
  maxLevel: number;
  /** Node ids that must reach at least `level` before this node unlocks. */
  prerequisites?: { skillId: SkillId; level: number }[];
  /** Minimum player level required before the node can be unlocked. */
  minPlayerLevel?: number;
  /** RPG attribute this skill trains when practised. */
  attribute: StatType;
  icon: string;
  /** Short label describing what each level grants. */
  levelEffects: string[];
}

export interface SkillTreeDefinition {
  id: SkillTreeId;
  name: string;
  subtitle: string;
  description: string;
  badgeColor: string;
  barColor: string;
}

/** Persisted per-skill progress for a single hunter. */
export interface SkillProgress {
  level: number;
  xp: number;
  unlockedAt?: string;
  lastPractisedAt?: string;
}

/** Full persisted skill state for a hunter. */
export interface SkillState {
  progress: Record<SkillId, SkillProgress>;
  /** Skill points available to spend on unlocking new nodes. */
  unspentPoints: number;
  /** Total skill points ever earned (never decreases, even after respec). */
  totalPointsEarned: number;
}

export interface SkillNodeView extends SkillNode {
  level: number;
  xp: number;
  xpPerLevel: number;
  /** 0-100 progress toward the next skill level. */
  progressPercentage: number;
  isUnlocked: boolean;
  isMaxed: boolean;
  /** Unmet prerequisites blocking this node. */
  blockedBy: { skillId: SkillId; requiredLevel: number; currentLevel: number }[];
  /** True when the node can be unlocked right now with a skill point. */
  canUnlock: boolean;
}

export interface SkillTreeSummary {
  tree: SkillTreeDefinition;
  nodes: SkillNodeView[];
  unlockedCount: number;
  totalCount: number;
  /** Average level across unlocked nodes in this tree. */
  averageLevel: number;
  totalSkillXp: number;
}