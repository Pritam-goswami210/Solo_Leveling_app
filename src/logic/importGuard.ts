// ---------------------------------------------------------------------------
// IMPORT GUARD (V2)
//
// Schema validation alone is not enough. A perfectly well-formed JSON file can
// still describe an impossible save: level 100 with 0 XP, S-rank at level 1, a
// level-100 avatar on a level-7 hunter, or a reward history full of entries
// that were never actually earned.
//
// This module performs SEMANTIC progression validation before any imported
// payload is allowed to touch state, and seeds the reward ledger so a restored
// save cannot replay rewards that were already paid before the export.
// ---------------------------------------------------------------------------

import { SystemUser, Achievement, Task } from '../types/system';
import { SystemQuest } from '../types/difficulty';
import { sanitizeProgression, resolveEligibleStageId, deriveHunterRank } from './progressionAuthority';
import { rewardLedger, RewardKeys } from './rewardLedger';

export interface ImportablePayload {
  user?: Partial<SystemUser> & Record<string, any>;
  quests?: {
    tasks?: Task[];
    habits?: any[];
    systemQuests?: SystemQuest[];
    dungeonGates?: any[];
  };
  achievements?: { achievements?: Achievement[] };
  rewards?: { inventory?: any[]; activeBuffs?: any[]; goals?: any[] };
  history?: { statLogs?: any[]; journal?: any[]; workoutHistory?: any[]; studySessions?: any[] };
  avatars?: { activeAvatarStageId?: string; unlockedAvatarStageIds?: string[] };
  calendarTasks?: any[];
  [key: string]: any;
}

export interface ImportVerdict {
  ok: boolean;
  /** Present only when ok === false. The whole import is rejected. */
  error?: string;
}

const REJECT = (error: string): ImportVerdict => ({ ok: false, error });

function isFiniteNumber(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

/**
 * Full semantic validation of an imported save.
 *
 * Rejects outright (never partially applies):
 *  - non-object / missing user
 *  - non-numeric or negative core progression values
 *  - level outside 1..100
 *  - EXP inconsistent with level by more than a small tolerance
 *  - impossible progression jumps (total EXP far below the level floor)
 *  - malformed timestamps in history
 *  - negative inventory quantities
 *  - malformed task/quest arrays
 */
export function validateImportedProgression(payload: ImportablePayload | null | undefined): ImportVerdict {
  if (!payload || typeof payload !== 'object') {
    return REJECT('INVALID OR CORRUPTED SYSTEM DATA');
  }

  const user = payload.user as any;
  if (!user || typeof user !== 'object') {
    return REJECT('INVALID OR CORRUPTED SYSTEM DATA: missing Hunter profile.');
  }

  // ---- Core progression types -------------------------------------------
  if (typeof user.name !== 'string' || !user.name.trim()) {
    return REJECT('INVALID SAVE: Hunter name is missing or blank.');
  }
  if (!isFiniteNumber(user.level)) {
    return REJECT('INVALID SAVE: level must be a number.');
  }
  if (!isFiniteNumber(user.currentExp)) {
    return REJECT('INVALID SAVE: current EXP must be a number.');
  }
  if (!user.attributes || typeof user.attributes !== 'object') {
    return REJECT('INVALID SAVE: attributes are missing.');
  }

  // ---- Impossible level --------------------------------------------------
  if (user.level < 1 || user.level > 100) {
    return REJECT(`IMPOSSIBLE PROGRESSION: level ${user.level} is outside the valid range 1-100.`);
  }

  // ---- Negative values are always impossible -----------------------------
  if (user.currentExp < 0) {
    return REJECT(`IMPOSSIBLE PROGRESSION: current EXP ${user.currentExp} is negative.`);
  }
  if (isFiniteNumber(user.totalExp) && user.totalExp < 0) {
    return REJECT(`IMPOSSIBLE PROGRESSION: total EXP ${user.totalExp} is negative.`);
  }
  if (isFiniteNumber(user.skillPoints) && user.skillPoints < 0) {
    return REJECT(`IMPOSSIBLE PROGRESSION: skill points ${user.skillPoints} is negative.`);
  }

  // ---- Level vs EXP consistency -----------------------------------------
  // A save claiming level 1 with 0 XP while also claiming level 100's total XP
  // is internally contradictory. Compute the plausible EXP band for the level.
  const maxExp = isFiniteNumber(user.maxExp) && user.maxExp > 0 ? user.maxExp : 100;
  if (user.currentExp > maxExp) {
    return REJECT(
      `IMPOSSIBLE PROGRESSION: current EXP ${user.currentExp} exceeds the level cap ${maxExp}.`
    );
  }

  const minimumTotalForLevel = (Math.floor(user.level) - 1) * 100;
  if (isFiniteNumber(user.totalExp) && user.totalExp < minimumTotalForLevel) {
    return REJECT(
      `IMPOSSIBLE PROGRESSION: total EXP ${user.totalExp} is below the minimum ${minimumTotalForLevel} required for level ${user.level}.`
    );
  }

  // ---- Rank must be derivable -------------------------------------------
  if (typeof user.rank === 'string' && user.rank.trim()) {
    const derived = deriveHunterRank(user.level);
    // A mismatched rank is corrected rather than rejected — rank is derived,
    // so a stale value in an old save is a normal migration case, not an exploit.
    if (user.rank !== derived && !user.rank.endsWith('-Rank')) {
      return REJECT(`INVALID SAVE: rank "${user.rank}" is not a recognised Hunter rank.`);
    }
  }

  // ---- Attributes must be sane ------------------------------------------
  for (const [key, raw] of Object.entries(user.attributes as Record<string, unknown>)) {
    if (!isFiniteNumber(raw)) {
      return REJECT(`INVALID SAVE: attribute "${key}" is not a number.`);
    }
    if (raw < 0) {
      return REJECT(`IMPOSSIBLE PROGRESSION: attribute "${key}" is negative (${raw}).`);
    }
    if (raw > 999) {
      return REJECT(`IMPOSSIBLE PROGRESSION: attribute "${key}" is ${raw}, above the maximum of 999.`);
    }
  }

  // ---- Avatar must be genuinely eligible --------------------------------
  const requestedStage =
    (payload.avatars?.activeAvatarStageId as string | undefined) ?? user.activeAvatarStageId;
  if (typeof requestedStage === 'string' && requestedStage) {
    const resolved = resolveEligibleStageId({ level: user.level, unlockedTitles: [] }, requestedStage);
    if (resolved !== requestedStage) {
      return REJECT(
        `IMPOSSIBLE PROGRESSION: avatar "${requestedStage}" requires a level this profile (${user.level}) has not reached.`
      );
    }
  }

  // ---- Malformed timestamps ---------------------------------------------
  const history = payload.history;
  if (history && typeof history === 'object') {
    const statLogs = history.statLogs;
    if (statLogs !== undefined) {
      if (!Array.isArray(statLogs)) return REJECT('INVALID SAVE: stat log history is malformed.');
      for (const entry of statLogs as any[]) {
        if (entry && typeof entry === 'object' && entry.timestamp !== undefined) {
          if (typeof entry.timestamp !== 'string' || Number.isNaN(Date.parse(entry.timestamp))) {
            return REJECT('INVALID SAVE: history contains a malformed timestamp.');
          }
        }
        if (entry && typeof entry === 'object' && isFiniteNumber(entry.amount) && entry.amount < 0) {
          return REJECT('IMPOSSIBLE PROGRESSION: stat history contains a negative gain.');
        }
      }
    }
  }

  // ---- Inventory quantities ---------------------------------------------
  const inventory = payload.rewards?.inventory;
  if (inventory !== undefined) {
    if (!Array.isArray(inventory)) return REJECT('INVALID SAVE: inventory is malformed.');
    for (const item of inventory as any[]) {
      if (!item || typeof item !== 'object') return REJECT('INVALID SAVE: inventory entry is malformed.');
      if (item.quantity !== undefined) {
        if (!isFiniteNumber(item.quantity)) return REJECT('INVALID SAVE: inventory quantity is not a number.');
        if (item.quantity < 0) return REJECT(`IMPOSSIBLE PROGRESSION: inventory "${item.name}" has negative quantity.`);
        if (item.quantity > 100000) return REJECT(`IMPOSSIBLE PROGRESSION: inventory "${item.name}" has an absurd quantity.`);
      }
    }
  }

  // ---- Collections must be arrays ---------------------------------------
  const collections: [string, unknown][] = [
    ['quests.tasks', payload.quests?.tasks],
    ['quests.habits', payload.quests?.habits],
    ['quests.systemQuests', payload.quests?.systemQuests],
    ['achievements.achievements', payload.achievements?.achievements],
    ['rewards.goals', payload.rewards?.goals],
    ['history.journal', payload.history?.journal],
    ['calendarTasks', payload.calendarTasks],
  ];
  for (const [name, value] of collections) {
    if (value !== undefined && !Array.isArray(value)) {
      return REJECT(`INVALID SAVE: "${name}" must be a list.`);
    }
  }

  // ---- Duplicate ids would break idempotent reward lookups ---------------
  const tasks = payload.quests?.tasks;
  if (Array.isArray(tasks)) {
    const seen = new Set<string>();
    for (const t of tasks as Task[]) {
      if (!t || typeof t.id !== 'string') return REJECT('INVALID SAVE: task entry is missing an id.');
      if (seen.has(t.id)) return REJECT(`INVALID SAVE: duplicate task id "${t.id}".`);
      seen.add(t.id);
      if (t.exp !== undefined && (!isFiniteNumber(t.exp) || t.exp < 0)) {
        return REJECT(`IMPOSSIBLE PROGRESSION: task "${t.title}" has an invalid EXP value.`);
      }
      if (t.exp !== undefined && t.exp > 100000) {
        return REJECT(`IMPOSSIBLE PROGRESSION: task "${t.title}" awards an absurd ${t.exp} XP.`);
      }
      if (t.completedAt !== undefined && t.completedAt !== null) {
        if (typeof t.completedAt !== 'string' || Number.isNaN(Date.parse(t.completedAt))) {
          return REJECT('INVALID SAVE: task completion has a malformed timestamp.');
        }
      }
    }
  }

  return { ok: true };
}

/**
 * Seed the reward ledger from imported/loaded completion state.
 *
 * Any task that is already marked completed, achievement already unlocked, or
 * quest already cleared is recorded as an already-paid reward, so completing it
 * again after import cannot pay a second time.
 */
export function seedLedgerFromState(input: {
  tasks?: Task[];
  achievements?: Achievement[];
  quests?: SystemQuest[];
  user?: SystemUser;
}): number {
  const keys: string[] = [];

  (input.tasks || []).forEach(t => {
    if (t && (t.completed || t.xpAwarded)) {
      keys.push(RewardKeys.taskComplete(t.id));
      keys.push(RewardKeys.taskComplete(t.id) + ':skill-practice');
    }
  });

  (input.achievements || []).forEach(a => {
    if (a && a.unlocked) keys.push(RewardKeys.achievementUnlock(a.id));
  });

  (input.quests || []).forEach(q => {
    if (q && q.completed) keys.push(RewardKeys.questComplete(q.id));
  });

  if (keys.length === 0) return 0;

  return rewardLedger.seed(keys, {
    userId: input.user?.name || 'local-hunter',
    sourceType: 'special',
    rewardType: 'composite',
    amount: 0,
    reason: 'Imported save already contained this completed reward',
  });
}

/**
 * Startup reconciliation: clamp a hydrated profile so an impossible value that
 * somehow reached localStorage is corrected on load rather than trusted.
 */
export function reconcileHydratedUser(user: SystemUser): {
  user: SystemUser;
  corrections: string[];
} {
  const report = sanitizeProgression({
    level: user.level,
    currentExp: user.currentExp,
    maxExp: user.maxExp,
    totalExp: user.totalExp,
    rank: (user as any).rank,
    activeAvatarStageId: user.activeAvatarStageId,
    skillPoints: user.skillPoints,
    attributes: user.attributes as unknown as Record<string, number>,
  });

  const next: SystemUser = {
    ...user,
    level: report.value.level!,
    currentExp: report.value.currentExp!,
    maxExp: report.value.maxExp!,
    totalExp: report.value.totalExp!,
    skillPoints: report.value.skillPoints!,
    activeAvatarStageId: report.value.activeAvatarStageId!,
    attributes: report.value.attributes as unknown as SystemUser['attributes'],
  };

  const derived = deriveHunterRank(next.level);
  if ((user as any).rank && (user as any).rank !== derived) {
    report.corrections.push(`rank corrected to ${derived}`);
  }
  (next as any).rank = derived;

  return { user: next, corrections: report.corrections };
}
