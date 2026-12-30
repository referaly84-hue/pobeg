export type GamePhase =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'DAY_CAUGHT'
  | 'VICTORY'
  | 'GAME_OVER';

export type ItemId = 'aptKey' | 'cutters' | 'intercomChip' | 'coatReceipt' | 'shawarma';

export type EndingId = 'metro' | 'receipt' | 'shawarma' | 'caught';

export interface EndingInfo {
  id: EndingId;
  badge: string;
  title: string;
  story: string;
  accent: 'purple' | 'amber' | 'emerald' | 'red';
}

export const ENDINGS_META: Record<EndingId, EndingInfo> = {
  metro: {
    id: 'metro',
    badge: 'Концовка 1 · Обычная',
    title: 'Беглец до метро',
    story:
      'Ты ворвался в вагон «Текстильщиков» ровно перед закрытием дверей. Андрей остался махать на перроне в своём твидовом пальто с биркой.',
    accent: 'purple',
  },
  receipt: {
    id: 'receipt',
    badge: 'Концовка 2 · Троллинг',
    title: 'Тайна чёрной бирки',
    story:
      'Ты ткнул Андрею чеком на 1 990 ₽ по акции «Стиль Люблино». Он покраснел сильнее своего галстука, сам открыл все двери и побежал прятать ценник.',
    accent: 'amber',
  },
  shawarma: {
    id: 'shawarma',
    badge: 'Концовка 3 · Секретная добрая',
    title: 'Перемирие через шаурму',
    story:
      'Тёплая шаурма у метро растопила сердце Андрея. «Ладно, брат, свободен. Бирку я правда завтра сниму… наверное.»',
    accent: 'emerald',
  },
  caught: {
    id: 'caught',
    badge: 'Концовка 4 · Плохая',
    title: 'Почётный гость кв. 47',
    story:
      'Андрей победил. Теперь ты официально живёшь в Текстильщиках, пьёшь чай без сахара и каждые 20 минут говоришь, что пальто — «чисто имба».',
    accent: 'red',
  },
};

export type AndreyState = 'PATROL' | 'INVESTIGATE' | 'CHASE' | 'SEARCH';

export interface InventoryItem {
  id: ItemId;
  name: string;
  shortName: string;
  collected: boolean;
  secret?: boolean;
}

export interface InteractPrompt {
  id: string;
  label: string;
  subLabel?: string;
  actionType: 'pickup' | 'door' | 'hide' | 'tv' | 'exit' | 'lore' | 'special';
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
  lorePopup: { title: string; text: string } | null;
  notesFound: number;
  notesTotal: number;
  andreyLine: string | null;
  caughtFlash: boolean;
  caughtStage: 0 | 1 | 2 | 3;
  caughtNumber: 1 | 2 | 3;
  caughtBlackout: number;
  caughtImpactFlash: number;
  caughtFinal: boolean;
  endingId: EndingId | null;
  unlockedEndings: EndingId[];
  soundEnabled: boolean;
  currentFloor: number;
  maxFloors: number;
  elevatorOpen: boolean;
  elevatorMovingTo: number | null;
  admin: AdminState;
}

export interface AdminState {
  godMode: boolean;
  freezeAndrey: boolean;
  noclip: boolean;
  fastMove: boolean;
  brightMode: boolean;
}

export type TeleportZoneId =
  | 'bedroom'
  | 'kitchen'
  | 'living'
  | 'hallway'
  | 'stairwell'
  | 'lobby'
  | 'apt44'
  | 'apt45'
  | 'apt46'
  | 'apt48'
  | 'apt49'
  | 'apt50'
  | 'apt51'
  | 'apt52'
  | 'apt53'
  | 'apt54'
  | 'apt55'
  | 'apt56'
  | 'apt57'
  | 'yard'
  | 'street'
  | 'metro';

export const TELEPORT_ZONES: Array<{ id: TeleportZoneId; label: string }> = [
  { id: 'bedroom', label: 'Спальня' },
  { id: 'kitchen', label: 'Кухня' },
  { id: 'living', label: 'Гостиная' },
  { id: 'hallway', label: 'Прихожая' },
  { id: 'stairwell', label: 'Подъезд (12 эт.)' },
  { id: 'lobby', label: 'Подъезд (1 эт.)' },
  { id: 'apt44', label: 'Кв. 44 (Коля)' },
  { id: 'apt45', label: 'Кв. 45 (Хрущ.)' },
  { id: 'apt46', label: 'Кв. 46 (Галя)' },
  { id: 'apt48', label: 'Кв. 48 (Саша)' },
  { id: 'apt49', label: 'Кв. 49 (Модерн)' },
  { id: 'apt50', label: 'Кв. 50 (Студия)' },
  { id: 'apt51', label: 'Кв. 51 (Бригант.)' },
  { id: 'apt52', label: 'Кв. 52 (Винный)' },
  { id: 'apt53', label: 'Кв. 53 (Паркет)' },
  { id: 'apt54', label: 'Кв. 54 (Айтишн.)' },
  { id: 'apt55', label: 'Кв. 55 (Лофт)' },
  { id: 'apt56', label: 'Кв. 56 (Уют 01)' },
  { id: 'apt57', label: 'Кв. 57 (Студ. 5)' },
  { id: 'yard', label: 'Двор / машины' },
  { id: 'street', label: 'Улица / Шаурма' },
  { id: 'metro', label: 'Метро' },
];

export const ANDREY_LINES_PATROL: string[] = [
  'Где ты тут спрятался... Чай остывает!',
  'Бирку не снимаю — это лимитированный стиль!',
  'Из Текстильщиков ещё никто без оценки пальто не уходил.',
  'У меня в пальто три пуговицы — на все случаи жизни.',
  'Кто опять сметану прямо из банки ел?',
  'Слышу, половицы скрипят... Как моё терпение.',
  'Да ладно, сейчас «Поле Чудес» включим и посидим.',
  'Потерял чек... Надеюсь, ты его не видел.',
  'Я тебе даже тапочки выдал! А ты бежать!',
  'Только к тёте Гале в 46-ю не ходи — она опять меня критикует.',
  'Саша в 48-й всё в свой тетрис играет, а мог бы пальто оценить.',
  'На улице сыро, а я и под дождём в твиде красивый.',
];

export const ANDREY_LINES_CHASE: string[] = [
  'ПОХВАЛИ МОЙ ГАЛСТУК!',
  'СТОЯТЬ, Я ЧАЙНИК ПОСТАВИЛ!',
  'КУДА БЕЖИШЬ БЕЗ ШАРФА?!',
  'ВОТ ТЫ ГДЕ, КРИТИК МОДЫ!',
  'НЕ СМЕЙ ПРО БИРКУ ГОВОРИТЬ!',
];

export const ANDREY_LINES_INVESTIGATE: string[] = [
  'Кто опять Рен-ТВ включил?',
  'Эй! Ты холодильником хлопнул?!',
  'Лифт снова сломался? Ему ж сорок лет...',
  'Что там грохнуло? Только вазу не разбей!',
  'Тётя Галя, это вы там дверью хлопаете?',
];

export const ANDREY_LINES_CAUGHT: string[] = [
  'Попался. Сиди дома.',
  'Я же говорил — не выйдешь.',
  'В следующий раз тише ходи.',
];
