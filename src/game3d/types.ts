export type GamePhase =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'DAY_CAUGHT'
  | 'VICTORY'
  | 'GAME_OVER';

export type ItemId = 'aptKey' | 'cutters' | 'intercomChip';

export type AndreyState = 'PATROL' | 'INVESTIGATE' | 'CHASE' | 'SEARCH';

export interface InventoryItem {
  id: ItemId;
  name: string;
  shortName: string;
  collected: boolean;
}

export interface InteractPrompt {
  id: string;
  label: string;
  subLabel?: string;
  actionType: 'pickup' | 'door' | 'hide' | 'tv' | 'exit';
}

export interface Game3DSnapshot {
  phase: GamePhase;
  day: number; // 1..3
  maxDays: number;
  zoneName: string;
  items: InventoryItem[];
  locks: {
    aptKeyUnlocked: boolean;
    aptChainCut: boolean;
    intercomUnlocked: boolean;
  };
  crouching: boolean;
  hidingLabel: string | null;
  flashlightOn: boolean;
  interactPrompt: InteractPrompt | null;
  andreyState: AndreyState;
  andreyDistance: number;
  tvOn: boolean;
  elapsedSec: number;
  objectiveText: string;
  statusBanner: string | null;
  andreyLine: string | null;
  caughtFlash: boolean;
  caughtStage: 0 | 1 | 2 | 3; // 0 none, 1 grab, 2 shake/lecture, 3 throw/floor
  caughtBlackout: number; // 0..1 eyelids closing
  caughtImpactFlash: number; // 0..1 hit flash
  caughtFinal: boolean;
  soundEnabled: boolean;
}

export const ANDREY_LINES_PATROL: string[] = [
  'Где ты тут спрятался...',
  'Дверь я всё равно закрыл на цепочку.',
  'Выходи, я просто поговорить хочу.',
  'Из Текстилей так просто не уйдёшь.',
  'Слышу, половицы скрипят...',
];

export const ANDREY_LINES_CHASE: string[] = [
  'ВОТ ТЫ ГДЕ!',
  'СТОЯТЬ!',
  'КУДА ПОБЕЖАЛ?!',
  'НЕ УЙДЁШЬ!',
];

export const ANDREY_LINES_INVESTIGATE: string[] = [
  'Кто телевизор включил?',
  'Что там грохнуло?',
  'Сейчас проверю...',
];

export const ANDREY_LINES_CAUGHT: string[] = [
  'Попался. Сиди дома.',
  'Я же говорил — не выйдешь.',
  'В следующий раз тише ходи.',
];
