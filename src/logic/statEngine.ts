import statConfig from '../data/statMappings.json';
import { StatType, UserAttributes, StatLogRecord, StatNotification } from '../types/system';

export interface StatInfo {
  key: StatType;
  name: string;
  shortCode: string;
  icon: string;
  badgeColor: string;
  barColor: string;
  description: string;
  relatedActivities: string[];
}

export interface ActivityRuleGain {
  stat: StatType;
  amount: number;
  reason: string;
}

export interface ActivityRule {
  activityName: string;
  statGains: ActivityRuleGain[];
}

// Get all defined stats
export function getAllStats(): StatInfo[] {
  return statConfig.stats as StatInfo[];
}

// Get a specific stat's metadata
export function getStatInfo(key: StatType): StatInfo {
  const stats = getAllStats();
  return stats.find(s => s.key === key) || stats[0];
}

// Get configurable activity rules
export function getActivityRule(ruleKey: string): ActivityRule | undefined {
  const rules = statConfig.activityRules as Record<string, ActivityRule>;
  return rules[ruleKey];
}

// Default baseline attributes for new hunters
export const DEFAULT_ATTRIBUTES: UserAttributes = {
  strength: 10,
  agility: 10,
  vitality: 10,
  discipline: 10,
  intelligence: 10,
  focus: 10,
};

// Calculate recent stat changes (e.g., in the past 7 days) from the log
export function calculateRecentStatChanges(
  logs: StatLogRecord[],
  daysBack: number = 7
): Record<StatType, number> {
  const cutoff = Date.now() - daysBack * 24 * 60 * 60 * 1000;
  const recentGains: Record<StatType, number> = {
    strength: 0,
    agility: 0,
    vitality: 0,
    discipline: 0,
    intelligence: 0,
    focus: 0,
  };

  for (const log of logs) {
    const logTime = new Date(log.timestamp).getTime();
    if (logTime >= cutoff && recentGains[log.stat] !== undefined) {
      recentGains[log.stat] += log.amount;
    }
  }

  return recentGains;
}

// Calculate the maximum stat value among attributes for progress bar scaling
export function getMaxStatValue(attributes: UserAttributes): number {
  return Math.max(
    30,
    attributes.strength,
    attributes.agility,
    attributes.vitality,
    attributes.discipline,
    attributes.intelligence,
    attributes.focus
  );
}
