# KMS-100 Forum — Сбор инициатив

Автономное веб-приложение для сбора инициатив участников форума «Слёт городских сообществ Вызов 100-летия» на одноплатном компьютере в режиме Wi-Fi Captive Portal.

## Возможности

- **Участник**: подключение к Wi-Fi → заполнение формы из 3 шагов → просмотр ленты инициатив
- **Мои инициативы**: отслеживание статуса собственных заявок с бейджами
- **Админ**: PIN-код 2032 → управление заявками, экспорт PDF, DAO JSON, BLG ведомость, синхронизация
- **Публичный экран**: QR-код для подключения + живая лента инициатив
- **TON Connect**: опциональная привязка TON-кошелька для жетонов «Благо» (BLG) и голосования в ДАО
- **GitHub Sync**: автоматическая выгрузка подтверждённых инициатив в raw JSON каждые 15 минут

## Стек

| Слой | Технология |
|------|-----------|
| **Фронтенд** | React 18 + TypeScript + Vite + MUI 5 |
| **Бэкенд** | FastAPI (Python) + SQLite |
| **Облако** | Supabase (PostgreSQL) с RLS |
| **Интеграции** | TON Connect UI, Telegram WebApp |

## Структура проекта

```
kms-100-forum/
├── src/                          # React + TypeScript фронтенд
│   ├── components/               # Компоненты: Layout, TonConnectBlock, StatusBadge, InitiativeCard, ...
│   ├── pages/                    # Страницы: ParticipantPage, BoardPage, AdminPage
│   ├── services/                 # DataAdapter, pdfExport
│   ├── config/                   # env.ts — треки, локации, кварталы
│   ├── theme.ts                  # MUI тема
│   ├── App.tsx                   # Роутинг
│   └── main.tsx                  # Точка входа
├── supabase/                     # SQL-миграции для Supabase
│   ├── schema.sql                # Схема БД с RLS
│   └── migrate-rls.sql           # Миграция RLS политик
├── pi-server/                    # Бэкенд для Raspberry Pi / Orange Pi
│   ├── server.py                 # FastAPI сервер, API, SQLite, PDF, ZIP, QR
│   ├── requirements.txt          # Python зависимости
│   ├── deploy/                   # hostapd, dnsmasq, systemd сервисы
│   └── fonts/                    # DejaVuSans.ttf для PDF
├── static/                       # Старые HTML-шаблоны (legacy)
├── deploy/                       # Конфиги деплоя
├── .env.example                  # Шаблон переменных окружения
├── scripts/                      # Скрипты синхронизации с Supabase
│   ├── fetch_initiatives.py      # Экспорт approved инициатив в GitHub
│   ├── .env.example              # Переменные для sync-скрипта
│   └── deploy/                   # systemd timer + service
├── data/                         # Локальный кэш initiatives.json
├── .github/workflows/            # GitHub Actions
└── README.md                     # Этот файл
```

## Установка

### Требования
- Raspberry Pi OS или Orange Pi OS (для автономного режима)
- Python 3.10+
- Node.js 18+ (для разработки фронтенда)
- Wi-Fi модуль с режимом точки доступа

### Установка бэкенда

```bash
cd pi-server
pip install -r requirements.txt
```

### Установка фронтенда

```bash
npm install
```

### Шрифт для PDF

```bash
mkdir -p pi-server/fonts
wget -O pi-server/fonts/DejaVuSans.ttf https://github.com/dejavu-fonts/dejavu-fonts/raw/master/ttf/DejaVuSans.ttf
```

## Настройка Wi-Fi точки доступа

### hostapd

```bash
sudo cp deploy/hostapd.conf /etc/hostapd/hostapd.conf
```

### dnsmasq

```bash
sudo cp deploy/dnsmasq.conf /etc/dnsmasq.conf
```

## Автозапуск

### Сервер

```bash
sudo cp deploy/forum.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable forum.service
sudo systemctl start forum.service
```

### Киоск-режим

```bash
sudo cp deploy/kiosk.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable kiosk.service
sudo systemctl start kiosk.service
```

## Использование

### Участник
1. Подключитесь к Wi-Fi `KMS-100-FORUM`
2. Откроется автоматический редирект на форму
3. Выберите направление (4 варианта с описанием)
4. Заполните форму из 3 шагов с подсказками и поиском дублей
5. Укажите TON-кошелёк (опционально, для жетонов BLG)
6. Отправьте инициативу

### Модератор
1. Откройте `http://192.168.4.1/admin`
2. Введите PIN-код: `2032`
3. Управление заявками, экспорт PDF, DAO JSON, BLG ведомость, синхронизация

### Публичный экран
- Откройте `http://192.168.4.1/board`
- QR-код для подключения к Wi-Fi
- Живая лента последних инициатив
- Автообновление каждые 3 секунды

## Архитектура с Supabase

Приложение поддерживает 3 режима работы через переменную `APP_STAGE`:

| Режим | Описание | Хранение данных |
|-------|----------|-----------------|
| `PRE_FORUM` | Предварительный сбор инициатив (1–10 декабря) | Supabase (PostgreSQL) |
| `FORUM_OFFLINE` | Очный форум (11 декабря) | Локальный SQLite |
| `POST_FORUM` | После форума — новые идеи | Supabase (PostgreSQL) |

### Схема данных Supabase

Таблица `initiatives` в Supabase:
- `id` — автоинкрементный ID
- `external_uid` — UUID для синхронизации между SQLite и Supabase
- `stage` — фаза: `pre_forum`, `forum_offline`, `post_forum`
- `track` — площадка: `routes`, `blagoustroystvo`, `events`, `infopolicy`
- `title`, `location_audience`, `expected_result`, `target_quarter_start`, `target_quarter_end` — данные инициативы
- `moderator_status` — статус модерации: `pending`, `approved`, `rejected`
- `moderator_note` — заметка модератора
- `dao_proposal_url` — ссылка на голосование в ДАО (POST_FORUM)
- `ton_wallet` — TON-кошелёк для жетонов BLG
- `reward_status` — статус начисления: `none`, `eligible`, `minted`
- `user_id` — идентификатор автора
- `source` — `online` или `offline`
- `created_at` — время создания

### Развёртывание в Supabase

1. Создайте проект в [Supabase](https://supabase.com)
2. Выполните `supabase/schema.sql` в SQL Editor или через CLI:
   ```bash
   supabase link --project-ref <your-project>
   supabase db push
   ```

### Переменные окружения

Скопируйте `.env.example` в `.env` и заполните:

```bash
cp .env.example .env
```

| Переменная | Описание | По умолчанию |
|------------|----------|--------------|
| `APP_STAGE` | Режим работы | `FORUM_OFFLINE` |
| `SUPABASE_URL` | URL проекта Supabase | — |
| `SUPABASE_ANON_KEY` | Анонимный ключ API | — |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role ключ (для записи) | — |
| `FORUM_PIN` | PIN-код модератора | `2032` |
| `ONLINE_DEADLINE` | Дедлайн онлайн-режима | `2026-12-10T23:59:59+10:00` |

### Двусторонняя синхронизация

В админ-панели доступны две кнопки:

1. **Загрузить из Supabase** — скачивает все инициативы из облака в локальный SQLite (до форума)
2. **Выгрузить в Supabase** — отправляет все локальные инициативы в облако (после форума)

Синхронизация использует `external_uid` (UUID) как уникальный ключ для upsert, гарантируя отсутствие дублей.

### Синхронизация с GitHub

Автоматический скрипт выгружает подтверждённые инициативы из Supabase в raw JSON-файл в репозитории. Работает на одноплатном компьютере (Raspberry Pi) через systemd timer каждые 15 минут.

**Прямая ссылка на данные:**
```
https://raw.githubusercontent.com/gradosphera/kms-100-forum/main/data/initiatives.json
```

**Формат JSON:**
```json
{
  "meta": {
    "exported_at": "2026-12-31T14:00:00Z",
    "count": 42,
    "source": "https://<project>.supabase.co"
  },
  "initiatives": [
    {
      "id": 1,
      "external_uid": "...",
      "track": "blagoustroystvo",
      "title": "...",
      "location_audience": "...",
      "expected_result": "...",
      "target_year": "...",
      "moderator_status": "approved",
      "moderator_note": "...",
      "ton_wallet": "...",
      "reward_status": "none",
      "created_at": "..."
    }
  ]
}
```

**Установка на одноплатном компьютере:**

```bash
# 1. Установить зависимости
pip install httpx python-dotenv

# 2. Настроить переменные окружения
cp scripts/.env.example scripts/.env
# Заполнить scripts/.env ключами Supabase и GitHub

# 3. Установить systemd timer
sudo cp scripts/deploy/initiatives-sync.* /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now initiatives-sync.timer
```

**Переменные окружения:**

| Переменная | Описание |
|------------|----------|
| `SUPABASE_URL` | URL Supabase проекта |
| `SUPABASE_ANON_KEY` | anon key для чтения |
| `GITHUB_TOKEN` | PAT с scope `contents: write` |
| `GITHUB_REPO` | формат `owner/repo` |

**Первоначальная инициализация:**

Запустите workflow вручную через GitHub UI (Actions → Init data/initiatives.json → Run workflow), чтобы создать пустой `data/initiatives.json` в ветке `main`.

### DataAdapter

Фронтенд использует абстрактный слой `DataAdapter` в TypeScript, который автоматически определяет режим:
- `FORUM_OFFLINE` → запросы к локальному FastAPI
- `PRE_FORUM` / `POST_FORUM` → прямые запросы к Supabase REST API

### Embed-режим

Добавьте `?embed=true` к URL для компактного режима без header и stage banner:
```
http://192.168.4.1/?embed=true
```
Используется для встраивания формы на основной сайт 100-летия через iframe.

## Направления

| ID | Название | Иконка |
|----|----------|--------|
| `routes` | Туристические маршруты | 🗺️ |
| `blagoustroystvo` | Благоустройство | 🌳 |
| `events` | События | 🎉 |
| `info_policy` | Информационная политика | 📢 |

## Экспорт

### PDF по площадке
`GET /api/export/pdf/{track}` — скачивает PDF с инициативами площадки

### DAO JSON
`GET /api/export/dao-json` — ZIP с 4 JSON файлами (по одному на площадку)

### Ведомость BLG
`GET /api/admin/export-blago-rewards` — JSON с группировкой по TON-кошелькам для начисления жетонов

## Решение проблем

### Шрифт не найден
PDF использует fallback на Courier. Для красивой кириллицы установите DejaVuSans.ttf

### Captive Portal не работает
Проверьте, что hostapd и dnsmasq запущены:
```bash
sudo systemctl status hostapd dnsmasq
```

### TON Connect недоступен
TON Connect работает только при наличии интернета. Ручной ввод TON-адреса работает в любом режиме.
