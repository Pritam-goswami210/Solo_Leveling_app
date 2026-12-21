export type DungeonRank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';

export interface DungeonTrial {
  id: string;
  title: string;
  description: string;
  category: 'Physical' | 'Mental' | 'Discipline';
  damageToBoss: number; // e.g. 35 for 35% damage
  completed: boolean;
  actionRequirement: string;
}

export interface DungeonGate {
  id: string;
  title: string;
  subtitle: string;
  rank: DungeonRank;
  minLevelRequired: number;
  bossName: string;
  bossTitle: string;
  bossMaxHp: number;
  bossCurrentHp: number;
  cleared: boolean;
  rewardExp: number;
  rewardTitle?: string;
  rewardItemName?: string;
  trials: DungeonTrial[];
}
