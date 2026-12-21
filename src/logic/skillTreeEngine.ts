import skillsConfig from '../data/skills.json';
import {
  SkillId,
  SkillNode,
  SkillNodeView,
  SkillProgress,
  SkillState,
  SkillTreeDefinition,
  SkillTreeId,
  SkillTreeSummary,
} from '../types/skills';

interface ActivitySkillXpRule {
  skillId: SkillId;
  xp: number;
}

export const DEFAULT_SKILL_STATE: SkillState = {
  progress: {},
  unspentPoints: 0,
  totalPointsEarned: 0,
};

function getNodes(): SkillNode[] {
  return skillsConfig.nodes as SkillNode[];
}

function getTrees(): SkillTreeDefinition[] {
  return skillsConfig.trees as SkillTreeDefinition[];
}

function getActivityRules(): Record<string, ActivitySkillXpRule> {
  return skillsConfig.activitySkillXp as Record<string, ActivitySkillXpRule>;
}

export function getSkillPointsPerLevel(): number {
  return Number(skillsConfig.skillPointsPerPlayerLevel) || 1;
}

export function getAllSkillTrees(): SkillTreeDefinition[] {
  return getTrees();
}

export function getAllSkills(): SkillNode[] {
  return getNodes();
}

export function getSkillNode(skillId: SkillId): SkillNode | undefined {
  return getNodes().find(n => n.id === skillId);
}

export function getSkillProgress(state: SkillState, skillId: SkillId): SkillProgress {
  return state.progress[skillId] || { level: 0, xp: 0 };
}

function getXpRequiredForNextLevel(node: SkillNode, currentLevel: number): number {
  // Slight quadratic growth per tier level, clamped to stay predictable.
  return Math.round(node.xpPerLevel * (1 + currentLevel * 0.15));
}

/**
 * A node is unlocked when it has been explicitly unlocked with a skill point.
 * Level 0 progress means locked.
 */
function isNodeUnlocked(state: SkillState, node: SkillNode): boolean {
  return getSkillProgress(state, node.id).level > 0;
}

/**
 * Determine unmet prerequisites. A node with no prerequisites is never blocked.
 */
function getBlockedBy(
  state: SkillState,
  node: SkillNode,
  playerLevel: number
): SkillNodeView['blockedBy'] {
  const blocked: SkillNodeView['blockedBy'] = [];

  (node.prerequisites || []).forEach(req => {
    const currentLevel = getSkillProgress(state, req.skillId).level;
    if (currentLevel < req.level) {
      blocked.push({
        skillId: req.skillId,
        requiredLevel: req.level,
        currentLevel,
      });
    }
  });

  if (node.minPlayerLevel && playerLevel < node.minPlayerLevel) {
    blocked.push({
      skillId: `player-level-${node.minPlayerLevel}`,
      requiredLevel: node.minPlayerLevel,
      currentLevel: playerLevel,
    });
  }

  return blocked;
}

/**
 * Build a render-ready view of a single skill node.
 * Read-only: never mutates state.
 */
export function getSkillNodeView(
  state: SkillState,
  skillId: SkillId,
  playerLevel: number
): SkillNodeView | null {
  const node = getSkillNode(skillId);
  if (!node) return null;

  const progress = getSkillProgress(state, skillId);
  const unlocked = isNodeUnlocked(state, node);
  const maxed = progress.level >= node.maxLevel;
  const xpForNext = getXpRequiredForNextLevel(node, progress.level);
  const blockedBy = getBlockedBy(state, node, playerLevel);

  return {
    ...node,
    level: progress.level,
    xp: progress.xp,
    xpPerLevel: xpForNext,
    progressPercentage: maxed
      ? 100
      : Math.min(100, Math.max(0, Math.round((progress.xp / xpForNext) * 100))),
    isUnlocked: unlocked,
    isMaxed: maxed,
    blockedBy,
    canUnlock: !unlocked && blockedBy.length === 0 && state.unspentPoints > 0,
  };
}

export function getAllSkillNodeViews(state: SkillState, playerLevel: number): SkillNodeView[] {
  return getNodes()
    .map(n => getSkillNodeView(state, n.id, playerLevel))
    .filter((v): v is SkillNodeView => v !== null)
    .sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
}

export function getSkillTreeSummaries(state: SkillState, playerLevel: number): SkillTreeSummary[] {
  const views = getAllSkillNodeViews(state, playerLevel);

  return getTrees().map(tree => {
    const nodes = views.filter(v => v.tree === tree.id);
    const unlocked = nodes.filter(n => n.isUnlocked);
    const averageLevel = unlocked.length
      ? Math.round((unlocked.reduce((sum, n) => sum + n.level, 0) / unlocked.length) * 10) / 10
      : 0;

    return {
      tree,
      nodes,
      unlockedCount: unlocked.length,
      totalCount: nodes.length,
      averageLevel,
      totalSkillXp: unlocked.reduce((sum, n) => sum + n.xp, 0),
    };
  });
}

export interface SkillActionResult {
  success: boolean;
  message: string;
  state: SkillState;
  leveledUp: boolean;
}

/**
 * Unlock a skill node using one skill point.
 * Validates prerequisites and player level deterministically.
 */
export function unlockSkillNode(
  state: SkillState,
  skillId: SkillId,
  playerLevel: number
): SkillActionResult {
  const node = getSkillNode(skillId);
  if (!node) {
    return { success: false, message: 'Unknown skill.', state, leveledUp: false };
  }

  if (isNodeUnlocked(state, node)) {
    return { success: false, message: `${node.name} is already unlocked.`, state, leveledUp: false };
  }

  const blockedBy = getBlockedBy(state, node, playerLevel);
  if (blockedBy.length > 0) {
    const first = blockedBy[0];
    const source =
      first.skillId.startsWith('player-level-')
        ? `Player Level ${first.requiredLevel}`
        : `${getSkillNode(first.skillId)?.name || first.skillId} Lv.${first.requiredLevel}`;
    return {
      success: false,
      message: `${node.name} requires ${source} (currently Lv.${first.currentLevel}).`,
      state,
      leveledUp: false,
    };
  }

  if (state.unspentPoints <= 0) {
    return {
      success: false,
      message: 'No skill points available. Earn XP to level up and gain more.',
      state,
      leveledUp: false,
    };
  }

  const nowIso = new Date().toISOString();
  const next: SkillState = {
    ...state,
    unspentPoints: state.unspentPoints - 1,
    progress: {
      ...state.progress,
      [skillId]: {
        level: 1,
        xp: 0,
        unlockedAt: nowIso,
      },
    },
  };

  return {
    success: true,
    message: `${node.name} unlocked at Lv.1.`,
    state: next,
    leveledUp: false,
  };
}

/**
 * Award skill XP from a logged real-world activity.
 * Only awards to skills that are already unlocked, so the tree stays meaningful.
 */
export function awardSkillXp(
  state: SkillState,
  skillId: SkillId,
  amount: number
): SkillActionResult {
  const node = getSkillNode(skillId);
  if (!node) {
    return { success: false, message: 'Unknown skill.', state, leveledUp: false };
  }

  if (!isNodeUnlocked(state, node)) {
    return {
      success: false,
      message: `${node.name} is locked. Unlock it to start earning skill XP.`,
      state,
      leveledUp: false,
    };
  }

  const progress = getSkillProgress(state, skillId);
  if (progress.level >= node.maxLevel) {
    return { success: false, message: `${node.name} is already mastered.`, state, leveledUp: false };
  }

  let level = progress.level;
  let xp = progress.xp + Math.max(0, Math.round(amount));
  let leveledUp = false;

  // Roll over XP across level thresholds.
  while (level < node.maxLevel) {
    const required = getXpRequiredForNextLevel(node, level);
    if (xp < required) break;
    xp -= required;
    level += 1;
    leveledUp = true;
  }

  if (level >= node.maxLevel) {
    xp = 0;
  }

  const nowIso = new Date().toISOString();
  const next: SkillState = {
    ...state,
    progress: {
      ...state.progress,
      [skillId]: { level, xp, lastPractisedAt: nowIso },
    },
  };

  return {
    success: true,
    message: leveledUp
      ? `${node.name} reached Lv.${level}.`
      : `${node.name} gained ${Math.round(amount)} XP.`,
    state: next,
    leveledUp,
  };
}

/**
 * Award XP mapped from an activity rule key (e.g. 'strength_training').
 * Returns the unchanged state when no mapping or no unlocked skill applies.
 */
export function awardActivitySkillXp(
  state: SkillState,
  ruleKey: string,
  multiplier = 1
): SkillActionResult {
  const rule = getActivityRules()[ruleKey];
  if (!rule) {
    return { success: false, message: '', state, leveledUp: false };
  }

  return awardSkillXp(state, rule.skillId, rule.xp * multiplier);
}

/** Grant skill points earned from leveling up. */
export function grantSkillPoints(state: SkillState, points: number): SkillState {
  const earned = Math.max(0, Math.round(points));
  if (earned === 0) return state;
  return {
    ...state,
    unspentPoints: state.unspentPoints + earned,
    totalPointsEarned: state.totalPointsEarned + earned,
  };
}

/**
 * Respec: refund all skill points and reset skill progress.
 * totalPointsEarned is preserved so points cannot be farmed by respecing.
 */
export function respecAllSkills(state: SkillState): SkillActionResult {
  const refunded = Math.max(state.unspentPoints, state.totalPointsEarned);
  const next: SkillState = {
    progress: {},
    unspentPoints: refunded,
    totalPointsEarned: state.totalPointsEarned,
  };

  return {
    success: true,
    message: `All skills reset. ${refunded} skill point(s) refunded.`,
    state: next,
    leveledUp: false,
  };
}

/** Skills that have never been unlocked — candidates the hunter should focus on. */
export function getNeglectedSkills(state: SkillState, playerLevel: number): SkillNodeView[] {
  return getAllSkillNodeViews(state, playerLevel)
    .filter(v => !v.isUnlocked && v.blockedBy.length === 0)
    .sort((a, b) => a.tier - b.tier);
}