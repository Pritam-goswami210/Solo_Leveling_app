import imgLevel1 from '../assets/images/jinwoo_level1_awakened_1790960021383.jpg';
import imgLevel5 from '../assets/images/level_5_hunter_1790959487670.jpg';
import imgLevel10 from '../assets/images/level_10_shadow_walker_1790959319649.jpg';
import imgLevel20 from '../assets/images/level_20_shadow_commander_1790959426183.jpg';
import imgLevel30 from '../assets/images/level_30_monarch_1790959348628.jpg';
import imgLevel50 from '../assets/images/level_50_sovereign_1790959378902.jpg';
import imgMasterReference from '../assets/images/jinwoo_master_reference_1790959786955.jpg';

export interface CharacterProgressionStage {
  id: string;
  level: number;
  maxLevelRange?: number;
  stageName: string;
  title: string;
  image: string;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic' | 'Transcendent';
  summary: string;
  visualDetails: {
    appearance: string;
    clothing: string;
    expression: string;
    aura: string;
    shadowEnergy: string;
  };
  unlockCondition: string;
}

export const MASTER_REFERENCE_STAGE: CharacterProgressionStage = {
  id: 'stage-master',
  level: 0,
  stageName: 'MASTER REFERENCE',
  title: 'Sung Jin-Woo (Master Reference)',
  image: imgMasterReference,
  rarity: 'Transcendent',
  summary: 'Definitive character baseline: powerful yet restrained, poised with quiet dark fantasy supremacy.',
  visualDetails: {
    appearance: 'Athletic lean physique, finely rendered messy dark bangs, sharp observant jawline.',
    clothing: 'Tailored dark black combat trench coat over high-collared dark gear.',
    expression: 'Calm, confident, controlled authority.',
    aura: 'Subtle electric blue (#4DA3FF) and cyan (#3FE7FF) illumination with soft violet (#8B6CFF) hints.',
    shadowEnergy: 'Restrained, delicate shadow vapor coiling gently around fingertips and coat edge.',
  },
  unlockCondition: 'Master Character Reference Standard',
};

// Configurable stage ranges
export const CHARACTER_STAGES: CharacterProgressionStage[] = [
  {
    id: 'stage-lv1',
    level: 1,
    maxLevelRange: 4,
    stageName: 'AWAKENING',
    title: 'The Awakened Human (Lv 1–4)',
    image: imgLevel1,
    rarity: 'Common',
    summary: 'Young and relatively inexperienced novice with nascent mana perception.',
    visualDetails: {
      appearance: 'Slender human physique, dark messy hair, observant gaze.',
      clothing: 'Simple dark navy hoodie and durable street jacket.',
      expression: 'Calm, cautious, yet quietly observant.',
      aura: 'Very faint, imperceptible whisper of cool blue energy.',
      shadowEnergy: 'Minimal to none; predominantly human mana foundation.',
    },
    unlockCondition: 'Unlocked by default at Level 1–4',
  },
  {
    id: 'stage-lv5',
    level: 5,
    maxLevelRange: 9,
    stageName: 'HUNTER',
    title: 'Active Dungeon Hunter (Lv 5–9)',
    image: imgLevel5,
    rarity: 'Rare',
    summary: 'Sharpened instincts, disciplined combat reflexes, and emerging presence.',
    visualDetails: {
      appearance: 'Sharpened jawline, athletic posture, focused dark eyes.',
      clothing: 'Practical high-collared dark tactical hunter jacket.',
      expression: 'Determined, poised, and combat-ready.',
      aura: 'Slightly stronger electric blue aura encircling hands.',
      shadowEnergy: 'Subtle shadow particles drifting in atmospheric lighting.',
    },
    unlockCondition: 'Unlocks automatically at Level 5',
  },
  {
    id: 'stage-lv10',
    level: 10,
    maxLevelRange: 19,
    stageName: 'ADVANCED',
    title: 'Advanced Shadow Walker (Lv 10–19)',
    image: imgLevel10,
    rarity: 'Epic',
    summary: 'Seasoned hunter with piercing blue eyes and awakening darkness.',
    visualDetails: {
      appearance: 'Athletic lean muscular build, radiant cyan-blue irises.',
      clothing: 'Refined black combat gear with reinforced dark leather plates.',
      expression: 'Intimidating, collected, unflinching.',
      aura: 'Stronger cyan-blue mana surging along forearms.',
      shadowEnergy: 'Tendrils of dark shadow vapor beginning to coil around limbs.',
    },
    unlockCondition: 'Unlocks automatically at Level 10',
  },
  {
    id: 'stage-lv20',
    level: 20,
    maxLevelRange: 29,
    stageName: 'ELITE',
    title: 'Elite Shadow Commander (Lv 20–29)',
    image: imgLevel20,
    rarity: 'Epic',
    summary: 'Commands the boundary between physical combat and shadow dominion.',
    visualDetails: {
      appearance: 'Commanding stature, windblown dark hair, vivid glowing eyes.',
      clothing: 'Long flowing dark trench coat with structured collar and violet lining.',
      expression: 'Cold tactical confidence of a general.',
      aura: 'Deep blue-violet energy aura rippling like living fire.',
      shadowEnergy: 'Swirling smoky shadows and floating dark mana embers.',
    },
    unlockCondition: 'Unlocks automatically at Level 20',
  },
  {
    id: 'stage-lv30',
    level: 30,
    maxLevelRange: 49,
    stageName: 'MONARCH-TIER',
    title: 'Monarch-Tier Sovereign (Lv 30–49)',
    image: imgLevel30,
    rarity: 'Legendary',
    summary: 'The birth of a supreme existence with dense gravitational aura.',
    visualDetails: {
      appearance: 'Imposing regal silhouette with incandescent blue light trails.',
      clothing: 'Elegant bespoke tailored black coat with royal violet seams.',
      expression: 'Serene dominance that silences opponents.',
      aura: 'Dense cyan and royal violet volumetric atmospheric radiance.',
      shadowEnergy: 'Billowing shadow wings and floating shadow crystal fragments.',
    },
    unlockCondition: 'Unlocks automatically at Level 30',
  },
  {
    id: 'stage-lv50',
    level: 50,
    maxLevelRange: 999,
    stageName: 'ENDGAME',
    title: 'Endgame Absolute Monarch (Lv 50+)',
    image: imgLevel50,
    rarity: 'Transcendent',
    summary: 'Absolute authority over life, death, and spatial shadow realm.',
    visualDetails: {
      appearance: 'Transcendent presence, blazing eyes piercing the darkest void.',
      clothing: 'Royal dark obsidian sovereign robes with arcane engravings.',
      expression: 'Transcendent calm; unshakeable divine focus.',
      aura: 'Towering cyclone of deep violet and electric blue luminescence.',
      shadowEnergy: 'Atmospheric black mist consuming all surrounding light.',
    },
    unlockCondition: 'Unlocks automatically at Level 50',
  },
];

export function getStageForLevel(level: number): CharacterProgressionStage {
  const safeLevel = Math.max(1, Math.floor(level));
  let bestStage = CHARACTER_STAGES[0];
  for (const stage of CHARACTER_STAGES) {
    if (safeLevel >= stage.level) {
      bestStage = stage;
    }
  }
  return bestStage;
}
