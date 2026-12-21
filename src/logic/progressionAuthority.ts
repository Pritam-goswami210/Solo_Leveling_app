// ---------------------------------------------------------------------------
// CENTRAL PROGRESSION AUTHORITY (V2)
//
// Single validation path for every progression-affecting mutation. Neither UI
// components, nor AI tools, nor imported save data may bypass this.
//
//   UI / AI tool / import
//          ↓
//   domain validation  (this module)
//          ↓
//   reward transaction validation (rewardLedger)
//          ↓
//   state mutation → persistence → UI feedback
//
// Rule: hiding or disabling a button is a UX affordance, never the security
// mechanism. The mutation itself must reject the attempt.
// ---------------------------------------------------------------------------

import { SystemUser, StatType } from '../types/system';
import {
  CharacterProgressionStage,
  CHARACTER_STAGES,
  MASTER_REFERENCE_STAGE,
} from '../data/characterProgression';

// ---------------------------------------------------------------------------
// Result shape shared by every authority check.
// ---------------------------------------------------------------------------

export interface AuthorityResult {
  ok: boolean;
  /** Machine readable code so callers (AI tools, UI) can branch on it. */
  code:
    | 'OK'
    | 'NOT_FOUND'
    | 'LEVEL_TOO_LOW'
    | 'RANK_TOO_LOW'
    | 'ACHIEVEMENT_REQUIRED'
    | 'QUEST_REQUIRED'
    | 'ALREADY_UNLOCKED'
    | 'REQUIREMENT_NOT_MET'
    | 'INVALID_VALUE'
    | 'ONBOARDING_INCOMPLETE';
  /** User-facing explanation. Always safe to render verbatim. */
  message: string;
}

export const OK: AuthorityResult = { ok: true, code: 'OK', message: 'Authorized.' };

function deny(code: AuthorityResult['code'], message: string): AuthorityResult {
  return { ok: false, code, message };
}

// ---------------------------------------------------------------------------
// Rank derivation — rank is ALWAYS derived from level, never assigned.
// ---------------------------------------------------------------------------

export type HunterRank = 'E-Rank' | 'D-Rank' | 'C-Rank' | 'B-Rank' | 'A-Rank' | 'S-Rank';

/**
 * The single authoritative rank ladder. Every rank display in the app must
 * derive from this, not from a stored/assignable field.
 */
export function deriveHunterRank(level: number): HunterRank {
  const lv = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  if (lv >= 100) return 'S-Rank';
  if (lv >= 76) return 'A-Rank';
  if (lv >= 51) return 'B-Rank';
  if (lv >= 31) return 'C-Rank';
  if (lv >= 16) return 'D-Rank';
  return 'E-Rank';
}

const RANK_ORDER: HunterRank[] = ['E-Rank', 'D-Rank', 'C-Rank', 'B-Rank', 'A-Rank', 'S-Rank'];

export function rankMeetsMinimum(actual: HunterRank, required: HunterRank): boolean {
  return RANK_ORDER.indexOf(actual) >= RANK_ORDER.indexOf(required);
}

/** Minimum level required to hold a given rank (inverse of deriveHunterRank). */
export function minimumLevelForRank(required: HunterRank): number {
  switch (required) {
    case 'S-Rank':
      return 100;
    case 'A-Rank':
      return 76;
    case 'B-Rank':
      return 51;
    case 'C-Rank':
      return 31;
    case 'D-Rank':
      return 16;
    default:
      return 1;
  }
}

// ---------------------------------------------------------------------------
// AVATAR / STAGE AUTHORIZATION
// ---------------------------------------------------------------------------

export interface AvatarRequirement {
  id: string;
  title: string;
  image: string;
  /** Minimum player level. */
  requiredLevel?: number;
  /** Minimum hunter rank (derived from level, never stored). */
  requiredRank?: HunterRank;
  /** Achievement that must already be unlocked. */
  requiredAchievement?: string;
  /** Quest that must already be completed. */
  requiredQuest?: string;
  /** Free-form extra requirements (e.g. "clear 3 dungeons"). */
  special?: string;
  /** True once genuinely owned/unlocked on this profile. */
  owned?: boolean;
}

/**
 * Build an AvatarRequirement from a progression stage.
 * Stage level bands are the level requirement — a level-7 hunter may only use
 * stages whose `level` is <= 7.
 */
export function stageRequirement(stage: CharacterProgressionStage): AvatarRequirement {
  // The master reference carries level 0 (it is an art standard, not a
  // progression stage). Normalising it here would otherwise make it free for
  // everyone, so route it through the strict master requirement.
  if (stage.id === MASTER_REFERENCE_STAGE.id) return masterStageRequirement();
  return {
    id: stage.id,
    title: stage.title || stage.stageName,
    image: stage.image,
    requiredLevel: stage.level,
    owned: false,
  };
}

export function masterStageRequirement(): AvatarRequirement {
  return {
    id: MASTER_REFERENCE_STAGE.id,
    title: MASTER_REFERENCE_STAGE.title,
    image: MASTER_REFERENCE_STAGE.image,
    // The master reference is a non-progression art standard; it is never
    // granted by level. Treat as requiring explicit ownership only.
    requiredLevel: Number.MAX_SAFE_INTEGER,
    owned: false,
  };
}

/**
 * The one true avatar gate. Called by:
 *   1. Profile UI
 *   2. setAvatarStage / changeAvatar mutation
 *   3. AI changeAvatar tool
 *   4. imported save data validation
 *   5. restored profile
 *   6. startup hydration / migration
 *   7. any deep link or alternate navigation path
 */
export function canUnlockAvatar(
  user: Pick<SystemUser, 'level' | 'unlockedTitles'> | null | undefined,
  avatar: AvatarRequirement | CharacterProgressionStage | null | undefined
): AuthorityResult {
  if (!avatar) return deny('NOT_FOUND', 'That avatar does not exist.');

  // Normalise: accept either a raw stage or an explicit requirement record.
  const req: AvatarRequirement =
    'requiredLevel' in avatar && !('stageName' in avatar)
      ? (avatar as AvatarRequirement)
      : stageRequirement(avatar as CharacterProgressionStage);

  const level = Math.max(1, Math.floor(Number(user?.level) || 1));

  // Already genuinely unlocked on this profile → allow re-selection.
  if (req.owned) return OK;

  if (typeof req.requiredLevel === 'number') {
    // MAX_SAFE_INTEGER marks an avatar that must be explicitly granted.
    if (req.requiredLevel >= Number.MAX_SAFE_INTEGER) {
      return deny(
        'REQUIREMENT_NOT_MET',
        `LOCKED — "${req.title}" is a special-grade avatar and has not been granted to this profile.`
      );
    }
    if (level < req.requiredLevel) {
      return deny(
        'LEVEL_TOO_LOW',
        `LOCKED — Required Level: ${req.requiredLevel} · Current Level: ${level}.`
      );
    }
  }

  if (req.requiredRank) {
    const actual = deriveHunterRank(level);
    if (!rankMeetsMinimum(actual, req.requiredRank)) {
      return deny(
        'RANK_TOO_LOW',
        `LOCKED — Required Rank: ${req.requiredRank} · Current Rank: ${actual}.`
      );
    }
  }

  if (req.requiredAchievement) {
    // Achievement ownership is threaded in through `owned` by the caller; if a
    // specific achievement is demanded but not marked owned, deny.
    return deny(
      'ACHIEVEMENT_REQUIRED',
      `LOCKED — Requires achievement "${req.requiredAchievement}".`
    );
  }

  if (req.requiredQuest) {
    return deny('QUEST_REQUIRED', `LOCKED — Requires quest "${req.requiredQuest}".`);
  }

  if (req.special) {
    return deny('REQUIREMENT_NOT_MET', `LOCKED — ${req.special}`);
  }

  return OK;
}

/** Convenience: is this stage selectable for the given user right now? */
export function isStageUnlocked(
  user: Pick<SystemUser, 'level' | 'unlockedTitles'> | null | undefined,
  stage: CharacterProgressionStage
): boolean {
  return canUnlockAvatar(user, stage).ok;
}

/**
 * Resolve the highest stage a user has legitimately earned.
 * Used to clamp avatar state on hydration/import so an impossible avatar cannot
 * survive a reload.
 */
export function resolveEligibleStageId(
  user: Pick<SystemUser, 'level' | 'unlockedTitles'> | null | undefined,
  requestedStageId?: string | null
): string {
  const level = Math.max(1, Math.floor(Number(user?.level) || 1));

  if (requestedStageId) {
    const explicit = CHARACTER_STAGES.find(s => s.id === requestedStageId);
    if (explicit && canUnlockAvatar(user, explicit).ok) return explicit.id;
    // MASTER reference is only kept when the profile explicitly owns it.
    if (requestedStageId === MASTER_REFERENCE_STAGE.id && level >= 999) {
      return MASTER_REFERENCE_STAGE.id;
    }
  }

  // Fall back to the highest stage the level actually earns.
  let earned = CHARACTER_STAGES[0]?.id ?? 'stage-lv1';
  for (const stage of CHARACTER_STAGES) {
    if (level >= stage.level) earned = stage.id;
  }
  return earned;
}

// ---------------------------------------------------------------------------
// PROFILE FIELD VALIDATION (onboarding + every later profile update)
// ---------------------------------------------------------------------------

export interface ProfileInput {
  name?: string;
  dob?: string;
  gender?: string;
  role?: string;
  customRole?: string;
  goals?: string[];
  experienceLevel?: string;
}

/** Fields that must be present and meaningful before the System may be entered. */
export const REQUIRED_ONBOARDING_FIELDS = ['name', 'dob'] as const;

const MS_PER_DAY = 86_400_000;
/** Plausible human age bounds for a Hunter profile. */
export const MIN_PLAUSIBLE_AGE = 8;
export const MAX_PLAUSIBLE_AGE = 110;

/**
 * Strict birth-date validation.
 * Rejects: blank, whitespace-only, malformed strings, impossible calendar dates,
 * today's date, future dates, and implausible ages.
 */
export function validateBirthDate(dob: unknown): AuthorityResult {
  if (typeof dob !== 'string') {
    return deny('INVALID_VALUE', 'A valid date of birth is required.');
  }

  const trimmed = dob.trim();
  if (!trimmed) {
    return deny('INVALID_VALUE', 'Date of birth cannot be blank.');
  }

  // Must be YYYY-MM-DD (the format the app stores).
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return deny('INVALID_VALUE', 'Date of birth must use YYYY-MM-DD format.');
  }

  const parsed = new Date(trimmed + 'T00:00:00');
  if (Number.isNaN(parsed.getTime())) {
    return deny('INVALID_VALUE', 'Date of birth is not a real calendar date.');
  }

  // Reject impossible dates that JS silently rolls over (e.g. 2000-02-31).
  // Compare in UTC against a UTC construction of the same components — mixing
  // a local-time parse with UTC getters would reject valid dates for anyone
  // east of UTC (the parsed local midnight falls on the previous UTC day).
  const [y, m, d] = trimmed.split('-').map(n => parseInt(n, 10));
  const asUtc = new Date(Date.UTC(y, m - 1, d));
  if (asUtc.getUTCFullYear() !== y || asUtc.getUTCMonth() + 1 !== m || asUtc.getUTCDate() !== d) {
    return deny('INVALID_VALUE', 'Date of birth is not a real calendar date.');
  }

  const now = new Date();
  const todayStart = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const dobStart = Date.UTC(y, m - 1, d);

  if (dobStart > todayStart) {
    return deny('INVALID_VALUE', 'Date of birth cannot be in the future.');
  }
  if (dobStart === todayStart) {
    return deny('INVALID_VALUE', "Date of birth cannot be today's date.");
  }

  const age = Math.floor((todayStart - dobStart) / MS_PER_DAY / 365.2425);
  if (age < MIN_PLAUSIBLE_AGE) {
    return deny('INVALID_VALUE', `Age ${age} is not plausible. Minimum is ${MIN_PLAUSIBLE_AGE}.`);
  }
  if (age > MAX_PLAUSIBLE_AGE) {
    return deny('INVALID_VALUE', `Age ${age} is not plausible. Maximum is ${MAX_PLAUSIBLE_AGE}.`);
  }

  return OK;
}

/** Derived age, or null when the stored value is unusable. */
export function ageFromBirthDate(dob: string | undefined | null): number | null {
  if (!dob || typeof dob !== 'string') return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob.trim())) return null;
  const parsed = new Date(dob.trim() + 'T00:00:00');
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  const diff = now.getTime() - parsed.getTime();
  if (diff < 0) return null;
  return Math.floor(diff / MS_PER_DAY / 365.2425);
}

function isMeaningful(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Full onboarding / profile validation.
 * `mode` = 'onboarding' enforces required fields; later profile edits use
 * 'update' so they cannot silently wipe protected values.
 */
export function validateProfile(
  input: ProfileInput | null | undefined,
  mode: 'onboarding' | 'update' = 'onboarding'
): AuthorityResult {
  if (!input) return deny('ONBOARDING_INCOMPLETE', 'Profile information is missing.');

  // Name — required, no blanks, no whitespace-only.
  if (!isMeaningful(input.name)) {
    return deny('ONBOARDING_INCOMPLETE', 'A Hunter name is required.');
  }
  if (input.name.trim().length < 2) {
    return deny('INVALID_VALUE', 'Hunter name must be at least 2 characters.');
  }
  if (input.name.trim().length > 40) {
    return deny('INVALID_VALUE', 'Hunter name must be 40 characters or fewer.');
  }

  // Birth date — always enforced, in every mode.
  const dobResult = validateBirthDate(input.dob);
  if (!dobResult.ok) return dobResult;

  // Gender — required on onboarding when the field is collected.
  if (mode === 'onboarding') {
    if (!isMeaningful(input.gender)) {
      return deny('ONBOARDING_INCOMPLETE', 'A gender selection is required.');
    }
    if (!isMeaningful(input.role)) {
      return deny('ONBOARDING_INCOMPLETE', 'A role / occupation is required.');
    }
    if (input.role === 'Other' && !isMeaningful(input.customRole)) {
      return deny('ONBOARDING_INCOMPLETE', 'A custom role is required when "Other" is selected.');
    }
    if (!Array.isArray(input.goals) || input.goals.filter(g => isMeaningful(g)).length === 0) {
      return deny('ONBOARDING_INCOMPLETE', 'Select at least one primary goal.');
    }
  } else {
    // Updates may not introduce blank values over existing ones.
    if (input.name !== undefined && !isMeaningful(input.name)) {
      return deny('INVALID_VALUE', 'Hunter name cannot be blank.');
    }
    if (input.role === 'Other' && input.customRole !== undefined && !isMeaningful(input.customRole)) {
      return deny('INVALID_VALUE', 'A custom role is required when "Other" is selected.');
    }
  }

  return OK;
}

// ---------------------------------------------------------------------------
// PROGRESSION CONSISTENCY — used by hydration, import and profile updates.
// ---------------------------------------------------------------------------

export interface ProgressionSnapshot {
  level?: number;
  currentExp?: number;
  maxExp?: number;
  totalExp?: number;
  rank?: string;
  activeAvatarStageId?: string;
  skillPoints?: number;
  attributes?: Record<string, number>;
}

export interface SanitizeReport {
  /** Sanitised snapshot to persist. */
  value: ProgressionSnapshot;
  /** Human readable list of every correction that was applied. */
  corrections: string[];
}

/**
 * Clamp/reject impossible progression values.
 * Never trusts a client-supplied level, XP, rank or avatar.
 */
export function sanitizeProgression(snapshot: ProgressionSnapshot | null | undefined): SanitizeReport {
  const corrections: string[] = [];
  const value: ProgressionSnapshot = { ...(snapshot || {}) };

  const rawLevel = Number(value.level);
  const level = Number.isFinite(rawLevel) ? Math.floor(rawLevel) : 1;
  if (level !== value.level) corrections.push(`level normalised to ${level}`);
  if (level < 1) corrections.push(`level clamped from ${value.level} to 1`);
  if (level > 100) corrections.push(`level clamped from ${value.level} to 100`);
  value.level = Math.min(100, Math.max(1, level));

  const rawCurrent = Number(value.currentExp);
  let currentExp = Number.isFinite(rawCurrent) ? Math.floor(rawCurrent) : 0;
  if (currentExp < 0) {
    corrections.push(`negative EXP ${currentExp} clamped to 0`);
    currentExp = 0;
  }
  value.currentExp = currentExp;

  const rawMax = Number(value.maxExp);
  let maxExp = Number.isFinite(rawMax) && rawMax > 0 ? Math.floor(rawMax) : 100;
  if (maxExp <= 0) {
    corrections.push(`invalid max EXP reset to ${maxExp}`);
    maxExp = 100;
  }
  value.maxExp = maxExp;

  // Current EXP beyond the cap is an impossible jump — clamp rather than trust.
  if (value.currentExp! > value.maxExp!) {
    corrections.push(`EXP ${value.currentExp} exceeded cap ${value.maxExp} and was clamped`);
    value.currentExp = value.maxExp;
  }

  const rawTotal = Number(value.totalExp);
  let totalExp = Number.isFinite(rawTotal) ? Math.floor(rawTotal) : 0;
  if (totalExp < 0) {
    corrections.push(`negative total EXP ${totalExp} clamped to 0`);
    totalExp = 0;
  }
  // Total EXP must be at least consistent with the level floor.
  const minimumTotal = (value.level! - 1) * 100;
  if (totalExp < minimumTotal) {
    corrections.push(`total EXP ${totalExp} raised to level minimum ${minimumTotal}`);
    totalExp = minimumTotal;
  }
  value.totalExp = totalExp;

  const rawPoints = Number(value.skillPoints);
  let skillPoints = Number.isFinite(rawPoints) ? Math.floor(rawPoints) : 0;
  if (skillPoints < 0) {
    corrections.push(`negative skill points ${skillPoints} clamped to 0`);
    skillPoints = 0;
  }
  if (skillPoints > 200) {
    corrections.push(`skill points ${skillPoints} clamped to 200`);
    skillPoints = 200;
  }
  value.skillPoints = skillPoints;

  // Rank is derived, never accepted from input.
  if (typeof value.rank === 'string') {
    const derived = deriveHunterRank(value.level!);
    if (value.rank !== derived) corrections.push(`rank "${value.rank}" corrected to derived "${derived}"`);
    value.rank = derived;
  }

  // Avatar must be genuinely eligible.
  if (typeof value.activeAvatarStageId === 'string') {
    const resolved = resolveEligibleStageId({ level: value.level!, unlockedTitles: [] }, value.activeAvatarStageId);
    if (resolved !== value.activeAvatarStageId) {
      corrections.push(`avatar "${value.activeAvatarStageId}" corrected to eligible "${resolved}"`);
      value.activeAvatarStageId = resolved;
    }
  }

  // Attribute values must be finite, positive and bounded.
  if (value.attributes && typeof value.attributes === 'object') {
    const next: Record<string, number> = {};
    Object.entries(value.attributes).forEach(([key, raw]) => {
      const n = Number(raw);
      if (!Number.isFinite(n)) {
        corrections.push(`attribute ${key} was not a number and was reset`);
        next[key] = 10;
        return;
      }
      const floored = Math.floor(n);
      const clamped = Math.min(999, Math.max(0, floored));
      if (clamped !== n) corrections.push(`attribute ${key} clamped to ${clamped}`);
      next[key] = clamped;
    });
    value.attributes = next;
  }

  return { value, corrections };
}

/** Attribute identifiers the game recognises. */
export const VALID_ATTRIBUTES: StatType[] = [
  'strength',
  'agility',
  'vitality',
  'discipline',
  'intelligence',
  'focus',
];

/**
 * Reject an attribute grant that is not a real attribute or not a sane amount.
 * Guards the AI tools that can otherwise push arbitrary stats.
 */
export function validateStatGrant(
  stat: unknown,
  amount: unknown
): AuthorityResult {
  if (typeof stat !== 'string' || !VALID_ATTRIBUTES.includes(stat as StatType)) {
    return deny('INVALID_VALUE', `"${String(stat)}" is not a valid attribute.`);
  }
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) {
    return deny('INVALID_VALUE', 'Attribute gain must be a positive number.');
  }
  if (n > 50) {
    return deny('INVALID_VALUE', 'Attribute gain of 50 or more is not permitted.');
  }
  return OK;
}

/**
 * Reject an arbitrary EXP grant. Only bounded, event-derived EXP may pass.
 * This is what stops both UI and AI from minting XP out of nothing.
 */
export function validateExpGrant(amount: unknown, max = 5000): AuthorityResult {
  const n = Number(amount);
  if (!Number.isFinite(n)) return deny('INVALID_VALUE', 'EXP amount must be a number.');
  if (n <= 0) return deny('INVALID_VALUE', 'EXP amount must be positive.');
  if (n > max) return deny('INVALID_VALUE', `EXP amount ${n} exceeds the maximum of ${max}.`);
  return OK;
}
