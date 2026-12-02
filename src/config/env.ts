export type AppStage = 'PRE_FORUM' | 'FORUM_OFFLINE' | 'POST_FORUM';

export const APP_STAGE: AppStage = (import.meta.env.VITE_APP_STAGE || 'FORUM_OFFLINE') as AppStage;
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY: string = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
export const LOCAL_API_URL: string = import.meta.env.VITE_LOCAL_API_URL || 'http://192.168.4.1';
export const API_URL: string = import.meta.env.VITE_API_URL || '';
export const FORUM_PIN: string = import.meta.env.VITE_FORUM_PIN || '2032';

export const isCloudMode: boolean = APP_STAGE === 'PRE_FORUM' || APP_STAGE === 'POST_FORUM';
export const isOfflineMode: boolean = APP_STAGE === 'FORUM_OFFLINE';

export const TRACKS: Record<string, string> = {
  routes: 'Туристические маршруты',
  blagoustroystvo: 'Благоустройство',
  events: 'События',
  infopolicy: 'Информационная политика',
};

export const TRACK_ICONS: Record<string, string> = {
  routes: '🗺️',
  blagoustroystvo: '🌳',
  events: '🎉',
  infopolicy: '📢',
};

export const TRACK_COLORS: Record<string, string> = {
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
  'Дзёмги',
  'Весь город',
];

export const YEARS: string[] = ['2027–2028', '2029–2030', 'К 100-летию в 2032 г.'];

export const TAGS: Record<string, string[]> = {
  routes: ['Экскурсионный маршрут', 'Пешеходная тропа', 'Навигация', 'Культурный маршрут', 'Природная тропа'],
  blagoustroystvo: ['Освещение', 'Лавочки и урны', 'Велодорожка', 'Пандусы', 'Озеленение'],
  events: ['Фестиваль', 'Городские традиции', 'Семейный праздник', 'Ветеранский день', 'Спорт 2032'],
  infopolicy: ['Соцсети', 'Сайт', 'Обратная связь', 'Медиа-кампания', '100-летие'],
};

export const AUDIENCE_OPTIONS: string[] = [
  'Семьи с детьми',
  'Молодёжь',
  'Ветераны',
  'Туристы',
];

export const AUDIENCE_ICONS: Record<string, string> = {
  'Семьи с детьми': '👨‍👩‍👧',
  'Молодёжь': '🧑',
  'Ветераны': '👴',
  'Туристы': '🧳',
};

// DAO voting parameters
export const DAO_JETTON_MASTER = 'EQBlaryI1HCY6hIlW9giBoqKGtuMHfxlULZOhD6UyzpqLcll';
export const DAO_DECIMALS = 0;
