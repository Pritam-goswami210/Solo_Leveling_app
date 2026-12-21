import { GenderOption, ExperienceLevel } from '../types/system';
import seedUsersData from '../data/users.json';
import { DEFAULT_ATTRIBUTES } from './statEngine';

export interface SavedProfileRecord {
  name: string;
  previousLevel: number;
  previousXP: number;
  title: string;
  gender?: GenderOption;
  dob?: string;
  role?: string;
  customRole?: string;
  goals?: string[];
  experienceLevel?: ExperienceLevel;
  attributes?: {
    strength: number;
    agility: number;
    vitality: number;
    discipline: number;
    intelligence: number;
    focus: number;
  };
  activeAvatarStageId?: string;
  lastSavedAt?: string;
}

const PROFILE_DB_KEY = 'the_system_profile_database_v1';

// Get all archived/saved profiles from local storage
export const getLocalProfileDatabase = (): SavedProfileRecord[] => {
  try {
    const raw = localStorage.getItem(PROFILE_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.profiles)) {
        // Return only real user-saved profiles
        return parsed.profiles;
      }
    }
  } catch {
    // ignore
  }

  return [];
};

// Isolated demo profiles for explicit demo/testing mode only
export const getDemoProfiles = (): SavedProfileRecord[] => {
  return (seedUsersData.users || []).map((u: any) => ({
    name: u.name,
    previousLevel: u.level || 1,
    previousXP: u.exp || 0,
    title: u.title || 'Hunter',
    activeAvatarStageId: u.activeAvatarStageId || 'stage-lv1',
    attributes: {
      strength: (u.attributes?.strength || 10) + (u.level || 1) * 4,
      agility: (u.attributes?.agility || 10) + (u.level || 1) * 4,
      vitality: (u.attributes?.vitality || 10) + (u.level || 1) * 4,
      discipline: (u.attributes?.discipline || 10) + (u.level || 1) * 4,
      intelligence: (u.attributes?.intelligence || 10) + (u.level || 1) * 4,
      focus: (u.attributes?.focus || 10) + (u.level || 1) * 4,
    },
    goals: ['Fitness', 'Discipline', 'Productivity'],
    experienceLevel: u.level > 10 ? 'Advanced' : u.level > 3 ? 'Intermediate' : 'Beginner',
  }));
};

// Check if a profile name matches an existing local record
export const findSavedProfile = (name: string): SavedProfileRecord | null => {
  if (!name || !name.trim()) return null;
  const trimmed = name.trim().toLowerCase();
  const db = getLocalProfileDatabase();
  return db.find(p => p.name.trim().toLowerCase() === trimmed) || null;
};

// Save or update an existing profile in the local database
export const saveProfileToDatabase = (profile: SavedProfileRecord): void => {
  try {
    const db = getLocalProfileDatabase();
    const existingIndex = db.findIndex(
      p => p.name.trim().toLowerCase() === profile.name.trim().toLowerCase()
    );

    const recordToSave: SavedProfileRecord = {
      ...profile,
      lastSavedAt: new Date().toISOString(),
    };

    let updatedDb: SavedProfileRecord[];
    if (existingIndex >= 0) {
      updatedDb = [...db];
      updatedDb[existingIndex] = recordToSave;
    } else {
      updatedDb = [...db, recordToSave];
    }

    localStorage.setItem(PROFILE_DB_KEY, JSON.stringify({ profiles: updatedDb }));
  } catch {
    // ignore
  }
};
