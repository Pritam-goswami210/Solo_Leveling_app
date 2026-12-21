// Central Persistent Local Data Storage Manager
// Separates persistent state into logical domain boundaries.

import defaultUserData from './user.json';
import defaultProgressionData from './progression.json';
import defaultQuestsData from './quests.json';
import defaultAchievementsData from './achievements.json';
import defaultRewardsData from './rewards.json';
import defaultAvatarsData from './avatars.json';
import defaultSettingsData from './settings.json';
import defaultHistoryData from './history.json';

const STORAGE_KEYS = {
  USER: 'the_system_data_user_v2',
  PROGRESSION: 'the_system_data_progression_v2',
  QUESTS: 'the_system_data_quests_v2',
  ACHIEVEMENTS: 'the_system_data_achievements_v2',
  REWARDS: 'the_system_data_rewards_v2',
  AVATARS: 'the_system_data_avatars_v2',
  SETTINGS: 'the_system_data_settings_v2',
  HISTORY: 'the_system_data_history_v2',
};

// Generic Safe Local Storage Loader
function loadSegment<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed !== null && parsed !== undefined) {
        return { ...defaultValue, ...parsed };
      }
    }
  } catch (err) {
    console.warn(`[LocalDataManager] Failed to parse local segment for ${key}:`, err);
  }
  return defaultValue;
}

// Generic Safe Local Storage Saver
function saveSegment<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    console.error(`[LocalDataManager] Error persisting segment for ${key}:`, err);
  }
}

export class LocalDataManager {
  // 1. USER PROFILE & STAT ATTRIBUTES (user.json)
  static loadUser() {
    return loadSegment(STORAGE_KEYS.USER, defaultUserData);
  }
  static saveUser(data: any) {
    saveSegment(STORAGE_KEYS.USER, data);
  }

  // 2. PROGRESSION & DIFFICULTY ENGINE (progression.json)
  static loadProgression() {
    return loadSegment(STORAGE_KEYS.PROGRESSION, defaultProgressionData);
  }
  static saveProgression(data: any) {
    saveSegment(STORAGE_KEYS.PROGRESSION, data);
  }

  // 3. QUESTS, TASKS, HABITS & DUNGEON GATES (quests.json)
  static loadQuests() {
    return loadSegment(STORAGE_KEYS.QUESTS, defaultQuestsData);
  }
  static saveQuests(data: any) {
    saveSegment(STORAGE_KEYS.QUESTS, data);
  }

  // 4. ACHIEVEMENTS & UNLOCKED MILESTONES (achievements.json)
  static loadAchievements() {
    return loadSegment(STORAGE_KEYS.ACHIEVEMENTS, defaultAchievementsData);
  }
  static saveAchievements(data: any) {
    saveSegment(STORAGE_KEYS.ACHIEVEMENTS, data);
  }

  // 5. INVENTORY REWARDS, BUFFS & GOALS (rewards.json)
  static loadRewards() {
    return loadSegment(STORAGE_KEYS.REWARDS, defaultRewardsData);
  }
  static saveRewards(data: any) {
    saveSegment(STORAGE_KEYS.REWARDS, data);
  }

  // 6. AVATAR STAGES & PREFERENCE (avatars.json)
  static loadAvatars() {
    return loadSegment(STORAGE_KEYS.AVATARS, defaultAvatarsData);
  }
  static saveAvatars(data: any) {
    saveSegment(STORAGE_KEYS.AVATARS, data);
  }

  // 7. SYSTEM SETTINGS & PREFERENCES (settings.json)
  static loadSettings() {
    return loadSegment(STORAGE_KEYS.SETTINGS, defaultSettingsData);
  }
  static saveSettings(data: any) {
    saveSegment(STORAGE_KEYS.SETTINGS, data);
  }

  // 8. SYSTEM HISTORY & STAT LOGS (history.json)
  static loadHistory() {
    return loadSegment(STORAGE_KEYS.HISTORY, defaultHistoryData);
  }
  static saveHistory(data: any) {
    saveSegment(STORAGE_KEYS.HISTORY, data);
  }

  // Complete System Reset helper
  static clearAllData() {
    Object.values(STORAGE_KEYS).forEach(k => localStorage.removeItem(k));
  }
}
