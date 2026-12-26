import { GameSettings, PlayerSaveData } from '../types/game';

const SAVE_KEY = 'ows_tyagi_player_save_v1';
const SETTINGS_KEY = 'ows_tyagi_settings_v1';

export const DEFAULT_SAVE_DATA: PlayerSaveData = {
  money: 225000,
  ownedVehicles: [
    {
      specId: 'bmw-m5-cs',
      color: '#1d4ed8',
      plate: 'TYG-M501',
    },
    {
      specId: 'superbike-v4',
      color: '#ea580c',
      plate: 'TYG-V409',
    },
  ],
  activeVehicleSpecId: 'bmw-m5-cs',
  ownedProperties: ['prop-suryapur-garage'],
  managedBusinesses: [],
  businessLevels: {},
  ownedEquipment: ['eq-jacket'],
  equippedItems: {
    backpack: false,
    camera: false,
    torch: false,
    jacket: true,
  },
  customization: {
    name: 'Shivansh',
    skinTone: '#d49b72',
    jacketColor: '#1e293b',
    pantsColor: '#0f172a',
    hairColor: '#18181b',
    hatStyle: 'none',
  },
  completedMissions: [],
  activeMissionId: 'sooryavansham',
  activeMissionStage: 0,
  totalDistanceKm: 0,
  flightsTaken: 0,
  trainTripsTaken: 0,
};

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.7,
  musicVolume: 0.45,
  sfxVolume: 0.75,
  graphicsQuality: 'medium',
  dayNightSpeed: 1,
  weather: 'clear',
  controlScheme: 'auto',
  cameraSensitivity: 1.0,
};

export function loadPlayerSave(): PlayerSaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE_DATA);
    const parsed = JSON.parse(raw) as Partial<PlayerSaveData>;
    return {
      ...structuredClone(DEFAULT_SAVE_DATA),
      ...parsed,
      customization: {
        ...DEFAULT_SAVE_DATA.customization,
        ...(parsed.customization ?? {}),
      },
      equippedItems: {
        ...DEFAULT_SAVE_DATA.equippedItems,
        ...(parsed.equippedItems ?? {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE_DATA);
  }
}

export function savePlayerData(data: PlayerSaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return structuredClone(DEFAULT_SETTINGS);
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) };
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
