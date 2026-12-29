import { SaveData, SkinId, UpgradeKey } from './types';

const STORAGE_KEY = 'pobeg_ot_andreya_tekstilshchiki_v1';

export const DEFAULT_SAVE: SaveData = {
  bestScore: 0,
  bestDistance: 0,
  totalCoins: 0,
  totalRuns: 0,
  totalDistance: 0,
  selectedSkin: 'hoodie',
  unlockedSkins: ['hoodie'],
  upgrades: {
    raf: 0,
    magnet: 0,
    sneakers: 0,
    coinBonus: 0,
  },
  achievements: [],
  soundEnabled: true,
  hapticsEnabled: true,
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, upgrades: { ...DEFAULT_SAVE.upgrades }, unlockedSkins: [...DEFAULT_SAVE.unlockedSkins], achievements: [] };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      bestDistance: typeof parsed.bestDistance === 'number' ? parsed.bestDistance : 0,
      totalCoins: typeof parsed.totalCoins === 'number' ? parsed.totalCoins : 0,
      totalRuns: typeof parsed.totalRuns === 'number' ? parsed.totalRuns : 0,
      totalDistance: typeof parsed.totalDistance === 'number' ? parsed.totalDistance : 0,
      selectedSkin: (parsed.selectedSkin as SkinId) || 'hoodie',
      unlockedSkins: Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length > 0
        ? Array.from(new Set(['hoodie' as SkinId, ...parsed.unlockedSkins]))
        : ['hoodie'],
      upgrades: {
        raf: clampLevel(parsed.upgrades?.raf),
        magnet: clampLevel(parsed.upgrades?.magnet),
        sneakers: clampLevel(parsed.upgrades?.sneakers),
        coinBonus: clampLevel(parsed.upgrades?.coinBonus),
      },
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      hapticsEnabled: typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : true,
    };
  } catch {
    return { ...DEFAULT_SAVE, upgrades: { ...DEFAULT_SAVE.upgrades }, unlockedSkins: ['hoodie'], achievements: [] };
  }
}

function clampLevel(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(5, Math.floor(val)));
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getUpgradeCost(baseCost: number, costStep: number, currentLevel: number): number {
  return baseCost + costStep * currentLevel;
}

export function upgradeLevel(data: SaveData, key: UpgradeKey, cost: number): SaveData {
  if (data.totalCoins < cost || data.upgrades[key] >= 5) return data;
  const next: SaveData = {
    ...data,
    totalCoins: data.totalCoins - cost,
    upgrades: {
      ...data.upgrades,
      [key]: data.upgrades[key] + 1,
    },
  };
  persistSaveData(next);
  return next;
}
