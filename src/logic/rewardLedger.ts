// ---------------------------------------------------------------------------
// CENTRAL REWARD TRANSACTION LEDGER (V2)
//
// Highest-priority V2 subsystem. Every reward-producing action in the app must
// claim an idempotency key from this ledger BEFORE any XP / stat / item state is
// mutated. A key can only be claimed once, so repeated, rapid, concurrent,
// AI-triggered or post-restart calls all collapse to a single reward.
//
// The ledger is intentionally synchronous (localStorage-backed) rather than
// React state: React state updates are async, which is exactly what allowed the
// original "tap task 10 times = 10x XP" exploit.
// ---------------------------------------------------------------------------

export type RewardSourceType =
  | 'task'
  | 'system_quest'
  | 'habit'
  | 'achievement'
  | 'milestone'
  | 'dungeon_trial'
  | 'dungeon_clear'
  | 'challenge'
  | 'goal'
  | 'goal_milestone'
  | 'workout'
  | 'study'
  | 'water'
  | 'sleep'
  | 'reading'
  | 'shop'
  | 'consumable'
  | 'skill'
  | 'special';

export type RewardGrantType = 'exp' | 'stat' | 'item' | 'title' | 'skillpoint' | 'composite';

export interface RewardTransaction {
  /** Unique transaction id. */
  id: string;
  /** Idempotency key — the single source of truth for "has this been granted?". */
  key: string;
  userId: string;
  sourceType: RewardSourceType;
  sourceId: string;
  rewardType: RewardGrantType;
  amount: number;
  timestamp: string;
  status: 'granted' | 'rejected';
  /** Human readable reason the reward was produced (shown in XP history). */
  reason?: string;
  metadata?: Record<string, unknown>;
}

const LEDGER_STORAGE_KEY = 'the_system_reward_ledger_v2';
/** Hard cap so the ledger cannot grow without bound. Newest entries win. */
const LEDGER_MAX_ENTRIES = 5000;

/** Monotonic-ish id generator that stays unique inside a single millisecond. */
let seq = 0;
function nextId(): string {
  seq = (seq + 1) % 100000;
  return `rt-${Date.now().toString(36)}-${seq.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function safeRead(): RewardTransaction[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(LEDGER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((t): t is RewardTransaction => !!t && typeof t.key === 'string');
  } catch {
    return [];
  }
}

function safeWrite(entries: RewardTransaction[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const trimmed = entries.length > LEDGER_MAX_ENTRIES ? entries.slice(entries.length - LEDGER_MAX_ENTRIES) : entries;
    localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Storage may be full or unavailable (private mode). We fail open on the
    // write, but the in-memory index below still protects the session.
  }
}

/**
 * Build a canonical idempotency key.
 * Always go through this helper so keys stay consistent across UI, AI tools,
 * import/migration and restarts.
 */
export function rewardKey(
  sourceType: RewardSourceType,
  sourceId: string,
  scope?: string | number
): string {
  const base = `${sourceType}:${sourceId}`;
  return scope === undefined || scope === null || scope === '' ? base : `${base}:${String(scope)}`;
}

/** Well-known key shapes used across the app. */
export const RewardKeys = {
  taskComplete: (taskId: string) => rewardKey('task', taskId, 'complete'),
  questComplete: (questId: string) => rewardKey('system_quest', questId, 'complete'),
  questRequirement: (questId: string, reqId: string) => rewardKey('system_quest', questId, `req:${reqId}`),
  habitComplete: (habitId: string, date: string) => rewardKey('habit', habitId, date),
  achievementUnlock: (achievementId: string) => rewardKey('achievement', achievementId, 'unlock'),
  milestoneComplete: (milestoneId: string) => rewardKey('milestone', milestoneId, 'complete'),
  dungeonTrial: (gateId: string, trialId: string) => rewardKey('dungeon_trial', gateId, trialId),
  dungeonClear: (gateId: string) => rewardKey('dungeon_clear', gateId),
  challengeComplete: (challengeId: string) => rewardKey('challenge', challengeId, 'complete'),
  goalComplete: (goalId: string) => rewardKey('goal', goalId, 'complete'),
  goalMilestone: (goalId: string, milestoneId: string) => rewardKey('goal_milestone', goalId, milestoneId),
  workoutSession: (sessionId: string) => rewardKey('workout', sessionId),
  studySession: (sessionId: string) => rewardKey('study', sessionId),
  waterGoal: (date: string) => rewardKey('water', 'daily-goal', date),
  waterLog: (logId: string) => rewardKey('water', 'log', logId),
  sleepLog: (date: string) => rewardKey('sleep', 'log', date),
  readingGoal: (date: string) => rewardKey('reading', 'daily-goal', date),
  readingLog: (logId: string) => rewardKey('reading', 'log', logId),
  shopRedeem: (rewardId: string, nonce?: string) => rewardKey('shop', rewardId, nonce || 'redeem'),
  consumable: (itemId: string, nonce: string) => rewardKey('consumable', itemId, nonce),
  skillUnlock: (skillId: string) => rewardKey('skill', skillId, 'unlock'),
  skillPractice: (skillId: string, date: string) => rewardKey('skill', skillId, `practice:${date}`),
};

class RewardLedger {
  private index: Set<string>;
  private entries: RewardTransaction[];
  /** In-flight claims guarded synchronously so same-tick races cannot both win. */
  private inFlight: Set<string> = new Set();

  private constructor() {
    this.entries = safeRead();
    this.index = new Set(this.entries.map(t => t.key));
  }

  private static instance: RewardLedger | null = null;

  public static getInstance(): RewardLedger {
    if (!RewardLedger.instance) RewardLedger.instance = new RewardLedger();
    return RewardLedger.instance;
  }

  /** True when this idempotency key has already produced a reward. */
  public has(key: string): boolean {
    return this.index.has(key);
  }

  /**
   * Atomically claim an idempotency key.
   * Returns true exactly once per key — the caller must only grant the reward
   * when this returns true.
   *
   * Synchronous on purpose: it closes the same-tick race window that React
   * state updates leave open.
   */
  public claim(
    key: string,
    detail: Omit<RewardTransaction, 'id' | 'key' | 'timestamp' | 'status'> & { status?: 'granted' | 'rejected' }
  ): boolean {
    if (this.index.has(key) || this.inFlight.has(key)) {
      // Record the rejection for auditability without granting anything.
      this.push({
        ...detail,
        id: nextId(),
        key,
        timestamp: new Date().toISOString(),
        status: 'rejected',
      });
      return false;
    }

    this.inFlight.add(key);
    try {
      this.index.add(key);
      this.push({
        ...detail,
        id: nextId(),
        key,
        timestamp: new Date().toISOString(),
        status: detail.status ?? 'granted',
      });
      return true;
    } finally {
      this.inFlight.delete(key);
    }
  }

  /**
   * Non-mutating check + record used when we want to *report* whether a reward
   * would be granted without consuming the key.
   */
  public wouldGrant(key: string): boolean {
    return !this.index.has(key) && !this.inFlight.has(key);
  }

  /**
   * Release a previously claimed key (used by legitimate reversal paths such as
   * "undo task completion"). Only the original claim shape should be released.
   */
  public release(key: string): boolean {
    if (!this.index.has(key)) return false;
    this.index.delete(key);
    this.entries = this.entries.filter(t => t.key !== key);
    safeWrite(this.entries);
    return true;
  }

  /** Reason a reward was granted, for XP history / "why did I get XP?" answers. */
  public explain(key: string): RewardTransaction | undefined {
    return this.entries.find(t => t.key === key && t.status === 'granted');
  }

  /** All granted transactions, newest first. */
  public list(status?: 'granted' | 'rejected'): RewardTransaction[] {
    const filtered = status ? this.entries.filter(t => t.status === status) : this.entries;
    return [...filtered].reverse();
  }

  /**
   * Reconcile the ledger against domain state that already records completion
   * (e.g. tasks with xpAwarded=true). Called during startup hydration so a
   * legacy save cannot hand out a second reward after the V2 upgrade.
   */
  public seed(keys: string[], detail?: Partial<RewardTransaction>): number {
    let seeded = 0;
    keys.forEach(key => {
      if (this.index.has(key)) return;
      this.index.add(key);
      this.push({
        id: nextId(),
        key,
        userId: detail?.userId ?? 'system',
        sourceType: detail?.sourceType ?? 'special',
        sourceId: detail?.sourceId ?? key,
        rewardType: detail?.rewardType ?? 'composite',
        amount: detail?.amount ?? 0,
        timestamp: detail?.timestamp ?? new Date().toISOString(),
        status: 'granted',
        reason: detail?.reason ?? 'Seeded from existing completed state (V2 migration)',
      });
      seeded += 1;
    });
    if (seeded > 0) safeWrite(this.entries);
    return seeded;
  }

  /** Drop every transaction. Only used by factory reset. */
  public reset(): void {
    this.entries = [];
    this.index.clear();
    this.inFlight.clear();
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(LEDGER_STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  private push(tx: RewardTransaction): void {
    this.entries.push(tx);
    if (this.entries.length > LEDGER_MAX_ENTRIES) {
      this.entries = this.entries.slice(this.entries.length - LEDGER_MAX_ENTRIES);
    }
    safeWrite(this.entries);
  }
}

export const rewardLedger = RewardLedger.getInstance();

/**
 * Convenience: claim a reward key, granting only on first success.
 * Returns true when the caller should apply the reward.
 */
export function claimReward(
  key: string,
  detail: Omit<RewardTransaction, 'id' | 'key' | 'timestamp' | 'status'> & { status?: 'granted' | 'rejected' }
): boolean {
  return rewardLedger.claim(key, detail);
}
