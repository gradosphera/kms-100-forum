export type AppStage = 'PRE_FORUM' | 'FORUM_OFFLINE' | 'POST_FORUM';

export const APP_STAGE: AppStage = (import.meta.env.VITE_APP_STAGE || 'POST_FORUM') as AppStage;
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY: string = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
export const LOCAL_API_URL: string = import.meta.env.VITE_LOCAL_API_URL || 'http://192.168.4.1';
export const API_URL: string = import.meta.env.API_URL || import.meta.env.VITE_API_URL || '';
export const FORUM_PIN: string = import.meta.env.VITE_FORUM_PIN || '2032';

export const isCloudMode: boolean = APP_STAGE === 'PRE_FORUM' || APP_STAGE === 'POST_FORUM';
export const isOfflineMode: boolean = APP_STAGE === 'FORUM_OFFLINE';

// --- Quarter helpers ---

export const QUARTER_START_YEAR = 2027;
export const QUARTER_END_YEAR = 2032;
export const TOTAL_QUARTERS = 24; // 6 years * 4 quarters

export function quarterToLabel(q: number): string {
  const year = QUARTER_START_YEAR + Math.floor((q - 1) / 4);
  const quarterNum = ((q - 1) % 4) + 1;
  const quarterNames = ['I', 'II', 'III', 'IV'];
  return `${quarterNames[quarterNum - 1]} ${year}`;
}

export function quarterToRange(start: number, end: number): string {
  return `${quarterToLabel(start)} — ${quarterToLabel(end)}`;
}

// --- Detailed Track definitions ---

export interface TrackOption {
  id: string;
  label: string;
  icon: string;
  description: string;
  questions: string[];
  expectedResult: string;
  color: string;
}

export const TRACKS: TrackOption[] = [
  {
    id: 'routes',
    label: 'Туристические маршруты',
    icon: '🗺️',
    description: 'Создание и развитие туристических маршрутов города',
    questions: [
      'История и идентичность города — какие исторические места и события стоит включить?',
      'Существующие и новые экскурсионные, культурные маршруты — что можно улучшить или создать?',
      'Значимые объекты — какие здания, памятники, площадки требуют внимания?',
      'Навигация и доступность — как сделать маршруты удобными для всех жителей и гостей?',
      'Участие местных жителей и экскурсоводов — как вовлечь сообщество в развитие маршрутов?',
    ],
    expectedResult: 'Перечень маршрутов к 100-летию с обозначением ключевых точек, кратким описанием идеи маршрута, аудитории и необходимого сопровождения.',
    color: '#2196F3',
  },
  {
    id: 'blagoustroystvo',
    label: 'Благоустройство',
    icon: '🌳',
    description: 'Улучшение общественных пространств и городской среды',
    questions: [
      'Какие общественные пространства требуют изменений: дворы, парки, набережные, улицы?',
      'Озеленение — какие зоны нуждаются в посадке деревьев и цветов?',
      'Безопасность и освещение — где нужны новые фонари, камеры, пешеходные переходы?',
      'Малые архитектурные формы — скамейки, урны, велопарковки, детские площадки?',
      'Доступная среда — как сделать пространство удобным для людей с ограниченными возможностями?',
      'Инициативное участие жителей — как жители могут участвовать в благоустройстве?',
    ],
    expectedResult: 'Перечень объектов и приоритетных улучшений с указанием ожидаемого результата для жителей и мест реализации.',
    color: '#4CAF50',
  },
  {
    id: 'events',
    label: 'События',
    icon: '🎉',
    description: 'Городские мероприятия, фестивали и праздники',
    questions: [
      'Городские традиции и исторические даты — какие события стоит сохранить и развивать?',
      'Фестивали — какие культурные и развлекательные фестивали нужны городу?',
      'Семейные, ветеранские, спортивные, образовательные и культурные мероприятия — какие форматы актуальны?',
      'Вовлечение разных поколений — как объединить молодёжь, взрослых и старшее поколение?',
      'Основные события к 2032 году — какие юбилейные мероприятия планировать?',
    ],
    expectedResult: 'Проект календаря событий на 2027–2032 годы и предложения о ключевых юбилейных мероприятиях.',
    color: '#FF9800',
  },
  {
    id: 'info_policy',
    label: 'Информационная политика',
    icon: '📢',
    description: 'Информирование жителей и обратная связь',
    questions: [
      'Как рассказывать о подготовке к юбилею — какие форматы и каналы коммуникации эффективны?',
      'Единый календарь новостей и проектов — как объединить информацию о всех инициативах?',
      'Городские медиа и сообщества — как развивать местные СМИ и социальные группы?',
      'Публичная обратная связь — как жители могут высказывать своё мнение?',
      'Форматы информирования разных возрастных групп — как доносить информацию до молодёжи, взрослых, пожилых?',
    ],
    expectedResult: 'Предложения по информационному плану подготовки к 100-летию, каналам коммуникации и механизмам сбора обратной связи от жителей.',
    color: '#9C27B0',
  },
];

// Legacy track name mapping for backward compatibility
const TRACK_LABEL_MAP: Record<string, string> = {
  routes: 'Туристические маршруты',
  landscaping: 'Благоустройство',
  blagoustroystvo: 'Благоустройство',
  events: 'События',
  info_policy: 'Информационная политика',
  infopolicy: 'Информационная политика',
};

const TRACK_ICON_MAP: Record<string, string> = {
  routes: '🗺️',
  landscaping: '🌳',
  blagoustroystvo: '🌳',
  events: '🎉',
  info_policy: '📢',
  infopolicy: '📢',
};

const TRACK_COLOR_MAP: Record<string, string> = {
  routes: '#2196F3',
  landscaping: '#4CAF50',
  blagoustroystvo: '#4CAF50',
  events: '#FF9800',
  info_policy: '#9C27B0',
  infopolicy: '#9C27B0',
};

export function getTrackLabel(trackId: string): string {
  return TRACK_LABEL_MAP[trackId] || trackId;
}

export function getTrackIcon(trackId: string): string {
  return TRACK_ICON_MAP[trackId] || '📋';
}

export function getTrackColor(trackId: string): string {
  return TRACK_COLOR_MAP[trackId] || '#1a237e';
}

export function getTrackById(id: string): TrackOption | undefined {
  return TRACKS.find((t) => t.id === id);
}

// Legacy-compatible records for existing code that uses TRACKS as Record<string, string>
export const TRACKS_LEGACY: Record<string, string> = {
  routes: 'Туристические маршруты',
  blagoustroystvo: 'Благоустройство',
  events: 'События',
  infopolicy: 'Информационная политика',
};

export const TRACK_ICONS_LEGACY: Record<string, string> = {
  routes: '🗺️',
  blagoustroystvo: '🌳',
  events: '🎉',
  infopolicy: '📢',
};

export const TRACK_COLORS_LEGACY: Record<string, string> = {
  routes: '#2196F3',
  blagoustroystvo: '#4CAF50',
  events: '#FF9800',
  infopolicy: '#9C27B0',
};

export const LOCATIONS: string[] = [
  'Центральный округ',
  'Ленинский округ',
  'Набережная Амура',
  'Парк им. Гагарина',
  'Силинский парк',
  'Весь город',
];

export const TAGS: Record<string, string[]> = {
  routes: ['Экскурсионный маршрут', 'Пешеходная тропа', 'Навигация', 'Культурный маршрут', 'Природная тропа'],
  landscaping: ['Освещение', 'Лавочки и урны', 'Велодорожка', 'Пандусы', 'Озеленение'],
  blagoustroystvo: ['Освещение', 'Лавочки и урны', 'Велодорожка', 'Пандусы', 'Озеленение'],
  events: ['Фестиваль', 'Городские традиции', 'Семейный праздник', 'Ветеранский день', 'Спорт 2032'],
  info_policy: ['Соцсети', 'Сайт', 'Обратная связь', 'Медиа-кампания', '100-летие'],
  infopolicy: ['Соцсети', 'Сайт', 'Обратная связь', 'Медиа-кампания', '100-летие'],
};

export const AUDIENCE_OPTIONS: string[] = [
  'Семьи с детьми',
  'Молодёжь',
  'Ветераны',
  'Пенсионеры',
  'Туристы',
  'Работники заводов',
  'Администрация',
  'Предприниматели',
  'Педагоги',
  'Волонтёры',
];

export const AUDIENCE_ICONS: Record<string, string> = {
  'Семьи с детьми': '👨‍👩‍👧',
  'Молодёжь': '🧑',
  'Ветераны': '👴',
  'Пенсионеры': '🧓',
  'Туристы': '🧳',
  'Работники заводов': '🏭',
  'Администрация': '🏛️',
  'Предприниматели': '💼',
  'Педагоги': '📚',
  'Волонтёры': '🤝',
};

// DAO voting parameters
export const DAO_JETTON_MASTER = 'EQBlaryI1HCY6hIlW9giBoqKGtuMHfxlULZOhD6UyzpqLcll';
export const DAO_DECIMALS = 0;