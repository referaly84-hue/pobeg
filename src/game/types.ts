export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type Lane = 0 | 1 | 2;

export type ObstacleKind =
  | 'barrier'
  | 'bench'
  | 'puddle'
  | 'pipe'
  | 'gate'
  | 'car'
  | 'taxi'
  | 'dumpster';

export type ObstacleCategory = 'low' | 'high' | 'full';

export interface Obstacle {
  id: number;
  kind: ObstacleKind;
  category: ObstacleCategory;
  lane: Lane;
  z: number; // 0 = player depth, 100 = horizon
  length: number;
  passed: boolean;
  hit: boolean;
  colorVariant: number;
}

export type CollectibleKind = 'coin' | 'shawarma' | 'raf' | 'troika' | 'magnet' | 'sneakers';

export interface Collectible {
  id: number;
  kind: CollectibleKind;
  lane: Lane;
  xOffset: number; // used when magnet pulls toward player
  yOffset: number; // elevation above ground (0..1)
  z: number;
  collected: boolean;
  bobPhase: number;
}

export interface SceneryProp {
  id: number;
  side: -1 | 1;
  kind: 'building' | 'birch' | 'lamp' | 'metroSign' | 'kiosk';
  z: number;
  heightScale: number;
  widthScale: number;
  colorSeed: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'circle' | 'rect' | 'ring';
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface ActivePowerups {
  raf: number; // turbo dash invulnerable
  magnet: number; // coin pull
  sneakers: number; // super jump
  troikaShield: boolean; // absorbs 1 direct hit
  troikaCharge: number; // 0..100 manual activation charge
}

export interface DistrictZone {
  id: 'courtyards' | 'prospekt' | 'metro';
  name: string;
  shortName: string;
  minDistance: number;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  accent: string;
  roadBase: string;
  roadLine: string;
  fog: string;
  rain: boolean;
}

export const DISTRICT_ZONES: DistrictZone[] = [
  {
    id: 'courtyards',
    name: 'Дворы Текстильщиков',
    shortName: 'Дворы',
    minDistance: 0,
    skyTop: '#1b1d36',
    skyMid: '#3f2f57',
    skyBottom: '#e5864c',
    accent: '#f59e0b',
    roadBase: '#272638',
    roadLine: '#d6a45c',
    fog: 'rgba(229, 134, 76, 0.22)',
    rain: false,
  },
  {
    id: 'prospekt',
    name: 'Волгоградский проспект',
    shortName: 'Проспект',
    minDistance: 450,
    skyTop: '#171932',
    skyMid: '#2d2852',
    skyBottom: '#b85c6b',
    accent: '#f97316',
    roadBase: '#202133',
    roadLine: '#f0b868',
    fog: 'rgba(184, 92, 107, 0.2)',
    rain: false,
  },
  {
    id: 'metro',
    name: 'Метро «Текстильщики»',
    shortName: 'Метро',
    minDistance: 1000,
    skyTop: '#131229',
    skyMid: '#2b1e4d',
    skyBottom: '#7e3ca6',
    accent: '#c084fc',
    roadBase: '#1b1a2e',
    roadLine: '#d8b4fe',
    fog: 'rgba(147, 51, 234, 0.24)',
    rain: true,
  },
];

export type SkinId = 'hoodie' | 'courier' | 'park' | 'night';

export interface RunnerSkin {
  id: SkinId;
  name: string;
  description: string;
  cost: number;
  hoodieColor: string;
  hoodieDark: string;
  beanieColor: string;
  pantsColor: string;
  shoeColor: string;
  bagColor: string;
}

export const RUNNER_SKINS: RunnerSkin[] = [
  {
    id: 'hoodie',
    name: 'Свой парень',
    description: 'Оранжевое худи и любимый рюкзак',
    cost: 0,
    hoodieColor: '#f58220',
    hoodieDark: '#c2570a',
    beanieColor: '#272a36',
    pantsColor: '#1f2330',
    shoeColor: '#e2e8f0',
    bagColor: '#3f4659',
  },
  {
    id: 'courier',
    name: 'Курьер-экспресс',
    description: 'Ярко-жёлтая куртка для максимального темпа',
    cost: 220,
    hoodieColor: '#eab308',
    hoodieDark: '#a16207',
    beanieColor: '#1e293b',
    pantsColor: '#262933',
    shoeColor: '#f8fafc',
    bagColor: '#ca8a04',
  },
  {
    id: 'park',
    name: 'Бегун Кузьминок',
    description: 'Спортивный стиль для вечерних кроссов',
    cost: 450,
    hoodieColor: '#10b981',
    hoodieDark: '#047857',
    beanieColor: '#0f172a',
    pantsColor: '#1e293b',
    shoeColor: '#fb923c',
    bagColor: '#065f46',
  },
  {
    id: 'night',
    name: 'Ветка №7',
    description: 'Стиль фиолетовой линии метро',
    cost: 800,
    hoodieColor: '#9333ea',
    hoodieDark: '#6b21a8',
    beanieColor: '#f5f3ef',
    pantsColor: '#171525',
    shoeColor: '#c084fc',
    bagColor: '#3b0764',
  },
];

export type UpgradeKey = 'raf' | 'magnet' | 'sneakers' | 'coinBonus';

export interface UpgradeDef {
  key: UpgradeKey;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    key: 'raf',
    name: 'Кофе «Раф»',
    description: '+1 сек. к турбо-рывку за уровень',
    maxLevel: 5,
    baseCost: 80,
    costStep: 70,
  },
  {
    key: 'magnet',
    name: 'Магнит жетонов',
    description: '+1.2 сек. к сбору монет с 3 полос',
    maxLevel: 5,
    baseCost: 70,
    costStep: 65,
  },
  {
    key: 'sneakers',
    name: 'Кроссовки',
    description: '+1.2 сек. к супер-прыжку',
    maxLevel: 5,
    baseCost: 65,
    costStep: 60,
  },
  {
    key: 'coinBonus',
    name: 'Щедрый двор',
    description: 'Шанс двойной ценности монет',
    maxLevel: 5,
    baseCost: 110,
    costStep: 90,
  },
];

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_200',
    title: 'Свои дворы',
    description: 'Пробеги 200 метров за один забег',
    rewardCoins: 40,
  },
  {
    id: 'reach_prospekt',
    title: 'На Волгоградку',
    description: 'Доберись до Волгоградского проспекта (450 м)',
    rewardCoins: 75,
  },
  {
    id: 'reach_metro',
    title: 'Успел на метро',
    description: 'Дойди до станции «Текстильщики» (1000 м)',
    rewardCoins: 150,
  },
  {
    id: 'shawarma_3',
    title: 'Знаток шаурмы',
    description: 'Подбери 3 шаурмы за один забег',
    rewardCoins: 80,
  },
  {
    id: 'coins_60',
    title: 'Полные карманы',
    description: 'Собери 60 жетонов за один забег',
    rewardCoins: 90,
  },
  {
    id: 'score_2500',
    title: 'Легенда района',
    description: 'Набери 2500 очков за один забег',
    rewardCoins: 120,
  },
  {
    id: 'use_troika',
    title: 'По «Тройке»',
    description: 'Активируй щит карты «Тройка» в забеге',
    rewardCoins: 60,
  },
  {
    id: 'skin_unlock',
    title: 'Новый прикид',
    description: 'Открой любой дополнительный костюм',
    rewardCoins: 50,
  },
];

export interface SaveData {
  bestScore: number;
  bestDistance: number;
  totalCoins: number;
  totalRuns: number;
  totalDistance: number;
  selectedSkin: SkinId;
  unlockedSkins: SkinId[];
  upgrades: Record<UpgradeKey, number>;
  achievements: string[];
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

export interface HudSnapshot {
  score: number;
  distance: number;
  coins: number;
  shawarmas: number;
  multiplier: number;
  andreyGap: number; // 0 = caught, 100 = far behind
  zone: DistrictZone;
  powerups: ActivePowerups;
  speedKmh: number;
  isNewBest: boolean;
  reasonCaught: string;
  newlyUnlockedAchievements: AchievementDef[];
}

export const ANDREY_TAUNTS_START: string[] = [
  'Эй, стой! Поговорить надо!',
  'Верни зарядку от телефона!',
  'Куда рванул через двор?!',
];

export const ANDREY_TAUNTS_CHASE: string[] = [
  'Я в Текстилях каждый двор знаю!',
  'Через гаражи не уйдёшь!',
  'Дай хоть кроссовки зашнуровать!',
  'На Волгоградке светофор красный!',
  'Оставь шаурму, поделись!',
  'Сейчас на маршрутке догоню!',
  'Ого, какой быстрый!',
  'Метро скоро закроется!',
];

export const ANDREY_TAUNTS_STUMBLE: string[] = [
  'Ага, попался!',
  'Осторожнее, лужа!',
  'Я уже почти рядом!',
  'Споткнулся? Ну всё!',
];

export const ANDREY_TAUNTS_BOOST: string[] = [
  'Эй, раф не считается!',
  'Куда так полетел?!',
  'Откуда столько энергии?!',
];
