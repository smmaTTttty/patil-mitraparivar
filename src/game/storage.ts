import type { MissionId, PowerId, SaveData } from './types';

const STORAGE_KEY = 'flying_student_save_v1';

export function createDefaultSave(): SaveData {
  return {
    playerName: `FlyKid${Math.floor(100 + Math.random() * 899)}`,
    coins: 120,
    bestScore: 0,
    bestTimeSec: null,
    selectedSkin: 'sky_blazer',
    unlockedSkins: ['sky_blazer'],
    unlockedPowers: ['fly', 'speed', 'invisible'],
    completedMissions: [],
    totalEscapes: 0,
    settings: {
      muted: false,
      musicVolume: 0.35,
      sfxVolume: 0.7,
      showTouchControls: 'auto',
      sensitivity: 1.0,
      timeOfDay: 'day',
      weather: 'clear',
      graphicsQuality: 'high',
      cameraPerspective: 'third',
    },
  };
}

export function loadSave(): SaveData {
  const defaults = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const unlockedSkins = Array.isArray(parsed.unlockedSkins)
      ? Array.from(new Set(['sky_blazer', ...parsed.unlockedSkins]))
      : defaults.unlockedSkins;
    const validPowers: PowerId[] = ['fly', 'speed', 'invisible', 'teleport'];
    const unlockedPowers = Array.isArray(parsed.unlockedPowers)
      ? Array.from(
          new Set<PowerId>([
            'fly',
            'speed',
            'invisible',
            ...(parsed.unlockedPowers as PowerId[]).filter((p) => validPowers.includes(p)),
          ]),
        )
      : defaults.unlockedPowers;
    const completedMissions = Array.isArray(parsed.completedMissions)
      ? Array.from(new Set<MissionId>(parsed.completedMissions as MissionId[]))
      : [];
    const savedPerspective = parsed.settings?.cameraPerspective;
    const cameraPerspective =
      savedPerspective === 'first' || savedPerspective === 'second' || savedPerspective === 'third'
        ? savedPerspective
        : 'third';

    return {
      playerName: typeof parsed.playerName === 'string' && parsed.playerName.trim()
        ? parsed.playerName.trim().slice(0, 18)
        : defaults.playerName,
      coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, Math.round(parsed.coins)) : defaults.coins,
      bestScore: typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) ? Math.max(0, Math.round(parsed.bestScore)) : 0,
      bestTimeSec: typeof parsed.bestTimeSec === 'number' && Number.isFinite(parsed.bestTimeSec) ? parsed.bestTimeSec : null,
      selectedSkin: typeof parsed.selectedSkin === 'string' && unlockedSkins.includes(parsed.selectedSkin)
        ? parsed.selectedSkin
        : 'sky_blazer',
      unlockedSkins,
      unlockedPowers,
      completedMissions,
      totalEscapes: typeof parsed.totalEscapes === 'number' ? Math.max(0, Math.round(parsed.totalEscapes)) : 0,
      settings: {
        ...defaults.settings,
        ...(parsed.settings || {}),
        cameraPerspective,
      },
    };
  } catch {
    return defaults;
  }
}

export function persistSave(save: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}
