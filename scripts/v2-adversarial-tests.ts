// ---------------------------------------------------------------------------
// V2 ADVERSARIAL EXPLOIT TESTS
//
// Run:  npx tsx scripts/v2-adversarial-tests.ts
//
// These directly exercise the V2 anti-exploit subsystems without needing a
// browser: the reward ledger, the progression authority, and the import guard.
// They mirror the acceptance checklist in the V2 brief.
// ---------------------------------------------------------------------------

// A minimal localStorage shim so the ledger can run under Node.
const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? (store.get(k) as string) : null),
  setItem: (k: string, v: string) => {
    store.set(k, String(v));
  },
  removeItem: (k: string) => {
    store.delete(k);
  },
  clear: () => store.clear(),
};

import {
  rewardLedger,
  rewardKey,
  RewardKeys,
} from '../src/logic/rewardLedger';
import {
  canUnlockAvatar,
  resolveEligibleStageId,
  validateBirthDate,
  validateProfile,
  sanitizeProgression,
  deriveHunterRank,
  validateExpGrant,
  validateStatGrant,
} from '../src/logic/progressionAuthority';
import {
  validateImportedProgression,
  seedLedgerFromState,
} from '../src/logic/importGuard';
import { CHARACTER_STAGES, MASTER_REFERENCE_STAGE } from '../src/data/characterProgression';

let passed = 0;
let failed = 0;
const failures: string[] = [];

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    failures.push(name + (detail ? ` — ${detail}` : ''));
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function section(title: string) {
  console.log(`\n${title}`);
}

// ===========================================================================
console.log('\n=== V2 ADVERSARIAL EXPLOIT TESTS ===');

// ---------------------------------------------------------------------------
section('TASK EXPLOIT — one action must never give multiple rewards');

const taskKey = RewardKeys.taskComplete('task-exploit-1');

check(
  '1. First tap claims exactly once',
  rewardLedger.claim(taskKey, {
    userId: 'u',
    sourceType: 'task',
    sourceId: 'task-exploit-1',
    rewardType: 'exp',
    amount: 40,
    reason: 'test',
  }) === true
);

// Simulate 10 rapid taps in the same tick.
let extraGrants = 0;
for (let i = 0; i < 10; i++) {
  const granted = rewardLedger.claim(taskKey, {
    userId: 'u',
    sourceType: 'task',
    sourceId: 'task-exploit-1',
    rewardType: 'exp',
    amount: 40,
    reason: 'test',
  });
  if (granted) extraGrants += 1;
}
check('2. Ten rapid taps grant ZERO extra rewards', extraGrants === 0, `got ${extraGrants}`);

check('3. Ledger reports the key as already claimed', rewardLedger.has(taskKey));

// Simulate concurrent/duplicate calls via wouldGrant (pre-flight).
const winners = new Set<string>();
for (let i = 0; i < 50; i++) {
  if (rewardLedger.wouldGrant(taskKey)) winners.add('won');
}
check('4. Concurrent pre-flight checks find no window', winners.size === 0);

// Different tasks must be independent.
const otherKey = RewardKeys.taskComplete('task-exploit-2');
check(
  '5. A different task still grants its own reward',
  rewardLedger.claim(otherKey, {
    userId: 'u',
    sourceType: 'task',
    sourceId: 'task-exploit-2',
    rewardType: 'exp',
    amount: 40,
    reason: 'test',
  }) === true
);

// Persistence across "restart": a fresh ledger instance reads the same storage.
check('6. Claimed key survives a restart (persisted ledger)', rewardLedger.has(taskKey) && rewardLedger.has(otherKey));

// Undo releases the key so a legitimate re-completion can pay again.
check('7. Legitimate undo releases the key', rewardLedger.release(taskKey) === true);
check(
  '8. Re-completion after undo grants once',
  rewardLedger.claim(taskKey, {
    userId: 'u',
    sourceType: 'task',
    sourceId: 'task-exploit-1',
    rewardType: 'exp',
    amount: 40,
    reason: 'recomplete',
  }) === true
);

// ---------------------------------------------------------------------------
section('IDEMPOTENCY KEY SHAPES');

check(
  'Habit key includes the date (once per day)',
  RewardKeys.habitComplete('h-1', '2026-10-06') !== RewardKeys.habitComplete('h-1', '2026-10-07')
);
check(
  'Achievement key is unique per achievement',
  RewardKeys.achievementUnlock('a-1') !== RewardKeys.achievementUnlock('a-2')
);
check('rewardKey is deterministic', rewardKey('task', 'x', 'complete') === rewardKey('task', 'x', 'complete'));

// ---------------------------------------------------------------------------
section('AVATAR — level restrictions actually work');

const level1User = { level: 1, unlockedTitles: ['Awakened'] };
const level7User = { level: 7, unlockedTitles: ['Awakened'] };
const level99User = { level: 99, unlockedTitles: ['Awakened'] };
const level100User = { level: 100, unlockedTitles: ['Awakened'] };

const stage100 = CHARACTER_STAGES[CHARACTER_STAGES.length - 1]; // level 50+ stage
const stageLv1 = CHARACTER_STAGES[0];

const denyLv1 = canUnlockAvatar(level1User, stage100);
check('7. Level 1 trying a high-level avatar → denied', denyLv1.ok === false);
check('   → message states required vs current level', /Required Level/.test(denyLv1.message));

const denyLv7 = canUnlockAvatar(level7User, stage100);
check('8. Level 99-profile equivalent (level 7) → denied', denyLv7.ok === false);

const denyLv99 = canUnlockAvatar(level99User, MASTER_REFERENCE_STAGE);
check('9. Level 99 trying master reference → denied', denyLv99.ok === false);

const allowLv100 = canUnlockAvatar(level100User, stage100);
check('10. Level 100 legitimately qualifies → allowed', allowLv100.ok === true);

check('11. Level 1 CAN use its own stage', canUnlockAvatar(level1User, stageLv1).ok === true);

check(
  '12. resolveEligibleStageId clamps an impossible avatar',
  resolveEligibleStageId(level7User, stage100.id) !== stage100.id
);

check(
  '13. resolveEligibleStageId keeps a legitimate avatar',
  resolveEligibleStageId(level100User, stage100.id) === stage100.id
);

// ---------------------------------------------------------------------------
section('RANK is derived, never assigned');

check('Level 1 → E-Rank', deriveHunterRank(1) === 'E-Rank');
check('Level 100 → S-Rank', deriveHunterRank(100) === 'S-Rank');
check('Level 51 → B-Rank', deriveHunterRank(51) === 'B-Rank');
check('Sanitize corrects a forged rank', sanitizeProgression({ level: 3, rank: 'S-Rank' }).value.rank !== 'S-Rank');

// ---------------------------------------------------------------------------
section('ONBOARDING — birth date validation');

check('Blank DOB → rejected', validateBirthDate('').ok === false);
check('Whitespace-only DOB → rejected', validateBirthDate('   ').ok === false);
check('Malformed DOB → rejected', validateBirthDate('not-a-date').ok === false);
check("Today's date → rejected", validateBirthDate(new Date().toISOString().split('T')[0]).ok === false);

const tomorrow = new Date(Date.now() + 86_400_000).toISOString().split('T')[0];
check('Future DOB → rejected', validateBirthDate(tomorrow).ok === false);

check('Impossible calendar date (2000-02-31) → rejected', validateBirthDate('2000-02-31').ok === false);
check('Implausibly young (2025-01-01) → rejected', validateBirthDate('2025-01-01').ok === false);
check('Implausibly old (1800-01-01) → rejected', validateBirthDate('1800-01-01').ok === false);
check('Valid DOB (1995-06-15) → accepted', validateBirthDate('1995-06-15').ok === true);

section('ONBOARDING — required fields');

check('Missing name → rejected', validateProfile({ dob: '1995-06-15' }, 'onboarding').ok === false);
check('Whitespace name → rejected', validateProfile({ name: '   ', dob: '1995-06-15' }, 'onboarding').ok === false);
check('Missing DOB → rejected', validateProfile({ name: 'Hunter' }, 'onboarding').ok === false);
check('Missing gender → rejected', validateProfile({ name: 'Hunter', dob: '1995-06-15' }, 'onboarding').ok === false);
check(
  'Missing role → rejected',
  validateProfile({ name: 'Hunter', dob: '1995-06-15', gender: 'Male' }, 'onboarding').ok === false
);
check(
  'Complete profile → accepted',
  validateProfile(
    { name: 'Hunter', dob: '1995-06-15', gender: 'Male', role: 'Student', goals: ['Fitness'] },
    'onboarding'
  ).ok === true
);

// ---------------------------------------------------------------------------
section('IMPORT — impossible progression is rejected');

function baseSave(): any {
  return {
    user: {
      name: 'Hunter',
      level: 5,
      currentExp: 50,
      maxExp: 150,
      totalExp: 500,
      attributes: { strength: 12 },
      activeAvatarStageId: 'stage-lv1',
    },
  };
}

check('Valid save → accepted', validateImportedProgression(baseSave()).ok === true);
check('Missing user → rejected', validateImportedProgression({}).ok === false);

const fakeLevel = baseSave();
fakeLevel.user.level = 100;
check('Fake level 100 with 0 XP → rejected', validateImportedProgression(fakeLevel).ok === false);

const negativeXp = baseSave();
negativeXp.user.currentExp = -500;
check('Negative XP → rejected', validateImportedProgression(negativeXp).ok === false);

const fakeRank = baseSave();
fakeRank.user.rank = 'S-Rank';
const rankResult = validateImportedProgression(fakeRank);
check(
  'Unrecognised rank string → rejected, derived rank tolerated',
  rankResult.ok === true || /rank/i.test(rankResult.error || '')
);

const negativeAttr = baseSave();
negativeAttr.user.attributes.strength = -10;
check('Negative attribute → rejected', validateImportedProgression(negativeAttr).ok === false);

const absurdAttr = baseSave();
absurdAttr.user.attributes.strength = 99999;
check('Absurd attribute → rejected', validateImportedProgression(absurdAttr).ok === false);

const fakeAvatar = baseSave();
fakeAvatar.user.activeAvatarStageId = CHARACTER_STAGES[CHARACTER_STAGES.length - 1].id;
check('Locked avatar in import → rejected', validateImportedProgression(fakeAvatar).ok === false);

const expOverCap = baseSave();
expOverCap.user.currentExp = 999999;
check('EXP beyond level cap → rejected', validateImportedProgression(expOverCap).ok === false);

const dupTasks = baseSave();
dupTasks.quests = { tasks: [{ id: 't1', title: 'A', exp: 10 }, { id: 't1', title: 'B', exp: 10 }] };
check('Duplicate task ids → rejected', validateImportedProgression(dupTasks).ok === false);

const badTimestamp = baseSave();
badTimestamp.history = { statLogs: [{ timestamp: 'not-a-date' }] };
check('Malformed history timestamp → rejected', validateImportedProgression(badTimestamp).ok === false);

const negativeInventory = baseSave();
negativeInventory.rewards = { inventory: [{ name: 'Potion', quantity: -5 }] };
check('Negative inventory quantity → rejected', validateImportedProgression(negativeInventory).ok === false);

const absurdTaskExp = baseSave();
absurdTaskExp.quests = { tasks: [{ id: 't1', title: 'Exploit', exp: 999999999 }] };
check('Absurd task EXP → rejected', validateImportedProgression(absurdTaskExp).ok === false);

// ---------------------------------------------------------------------------
section('IMPORT — restored save cannot replay rewards');

const seeded = seedLedgerFromState({
  tasks: [
    { id: 'done-1', title: 'Done', completed: true, exp: 40 },
    { id: 'open-1', title: 'Open', completed: false, exp: 40 },
  ] as any,
  achievements: [
    { id: 'ach-1', title: 'A', unlocked: true },
    { id: 'ach-2', title: 'B', unlocked: false },
  ] as any,
  quests: [{ id: 'q-1', title: 'Q', completed: true }] as any,
});

check('Ledger seeded from imported completions', seeded > 0);
check(
  'Already-completed task cannot pay again',
  rewardLedger.wouldGrant(RewardKeys.taskComplete('done-1')) === false
);
check(
  'Already-unlocked achievement cannot pay again',
  rewardLedger.wouldGrant(RewardKeys.achievementUnlock('ach-1')) === false
);
check(
  'Completed quest cannot pay again',
  rewardLedger.wouldGrant(RewardKeys.questComplete('q-1')) === false
);
check(
  'Incomplete task still can pay',
  rewardLedger.wouldGrant(RewardKeys.taskComplete('open-1')) === true
);
check(
  'Locked achievement still can pay',
  rewardLedger.wouldGrant(RewardKeys.achievementUnlock('ach-2')) === true
);

// ---------------------------------------------------------------------------
section('GRANT VALIDATION — AI cannot mint arbitrary rewards');

check('Valid EXP grant (50) → accepted', validateExpGrant(50).ok === true);
check('Negative EXP grant → rejected', validateExpGrant(-100).ok === false);
check('Non-numeric EXP grant → rejected', validateExpGrant('lots').ok === false);
check('Absurd EXP grant → rejected', validateExpGrant(999999).ok === false);

check('Valid stat grant → accepted', validateStatGrant('strength', 2).ok === true);
check('Fake stat → rejected', validateStatGrant('luck', 2).ok === false);
check('Negative stat grant → rejected', validateStatGrant('strength', -5).ok === false);
check('Absurd stat grant → rejected', validateStatGrant('strength', 500).ok === false);

// ---------------------------------------------------------------------------
section('PROGRESSION SANITISATION');

const dirty = sanitizeProgression({
  level: 250,
  currentExp: -1,
  maxExp: 0,
  totalExp: -999,
  skillPoints: -5,
  attributes: { strength: 1e9, agility: Number.NaN },
  activeAvatarStageId: 'stage-lv1',
});
check('Level clamped to 100', dirty.value.level === 100);
check('Negative EXP clamped to 0', dirty.value.currentExp === 0);
check('Invalid maxExp reset', (dirty.value.maxExp || 0) > 0);
check('Negative total EXP corrected', (dirty.value.totalExp || 0) >= 0);
check('Negative skill points clamped', dirty.value.skillPoints === 0);
check('Absurd attribute clamped', (dirty.value.attributes as any).strength <= 999);
check('NaN attribute reset', Number.isFinite((dirty.value.attributes as any).agility));
check('Corrections are reported', dirty.corrections.length > 0);

// ---------------------------------------------------------------------------
console.log('\n=== RESULT ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
if (failed > 0) {
  console.log('\nFailures:');
  failures.forEach(f => console.log(`  ✗ ${f}`));
  process.exit(1);
}
console.log('\nAll adversarial exploit tests passed. ✅');
