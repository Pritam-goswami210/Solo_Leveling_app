/**
 * Offline Local Persistence & Backup Engine
 * 100% Client-side. No cloud, no analytics, no external servers.
 */

export const STORAGE_PREFIX = 'the_system_state_v1';

export function loadLocalData<T>(keySuffix: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}_${keySuffix}`);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (err) {
    console.warn(`[System Persistence] Failed loading ${keySuffix}:`, err);
  }
  return fallback;
}

export function saveLocalData<T>(keySuffix: string, data: T): void {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}_${keySuffix}`, JSON.stringify(data));
  } catch (err) {
    console.error(`[System Persistence] Failed saving ${keySuffix}:`, err);
  }
}

export function exportFullBackupJSON(): string {
  const exportPayload: Record<string, any> = {
    exportedAt: new Date().toISOString(),
    version: '1.0.0',
    appId: 'solo-leveling-the-system',
    data: {},
  };

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(STORAGE_PREFIX)) {
      try {
        const val = localStorage.getItem(key);
        if (val) {
          exportPayload.data[key] = JSON.parse(val);
        }
      } catch {
        // ignore non-json
      }
    }
  }

  return JSON.stringify(exportPayload, null, 2);
}

export function importFullBackupJSON(jsonString: string): boolean {
  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed || !parsed.data) return false;

    Object.entries(parsed.data).forEach(([key, val]) => {
      localStorage.setItem(key, JSON.stringify(val));
    });

    return true;
  } catch (err) {
    console.error('[System Persistence] Import backup failed:', err);
    return false;
  }
}
