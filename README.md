# KMS-100 Forum — Сбор инициатив

Автономное веб-приложение для сбора инициатив участников форума «Слёт городских сообществ Вызов 100-летия» на одноплатном компьютере в режиме Wi-Fi Captive Portal.

## Возможности

- **Участник**: подключение к Wi-Fi → заполнение формы из 3 шагов → просмотр ленты инициатив
- **Админ**: PIN-код 2032 → управление заявками, экспорт PDF и DAO JSON
- **Публичный экран**: QR-код для подключения + живая лента инициатив

## Структура проекта

```
kms-100-forum/
├── requirements.txt      # Python зависимости
├── server.py             # FastAPI сервер, API, SQLite, PDF, ZIP, QR
├── static/
│   ├── index.html        # Интерфейс участника
│   ├── admin.html        # Админ-панель
│   └── board.html        # Публичный экран-табло
├── deploy/
│   ├── hostapd.conf      # Wi-Fi точка доступа
│   ├── dnsmasq.conf      # DNS Captive Portal
│   ├── forum.service     # systemd сервера
│   └── kiosk.service     # systemd киоска
└── fonts/                # Шрифт DejaVuSans.ttf для PDF

## Установка

### Требования
- Raspberry Pi OS или Orange Pi OS
- Python 3.10+
- Wi-Fi модуль с режимом точки доступа

### Установка зависимостей

```bash
pip install -r requirements.txt
```

### Шрифт для PDF

Скачайте DejaVuSans.ttf и скопируйте в `./fonts/`:
```bash
mkdir -p fonts
wget -O fonts/DejaVuSans.ttf https://github.com/dejavu-fonts/dejavu-fonts/raw/master/ttf/DejaVuSans.ttf
```

## Настройка Wi-Fi точки доступа

### hostapd

Скопируйте конфигурацию:
```bash
sudo cp deploy/hostapd.conf /etc/hostapd/hostapd.conf
```

### dnsmasq

Скопируйте конфигурацию:
```bash
sudo cp deploy/dnsmasq.conf /etc/dnsmasq.conf
```

## Автозапуск

### Сервер

Скопируйте сервис:
```bash
sudo cp deploy/forum.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable forum.service
sudo systemctl start forum.service
```

### Киоск-режим

Скопируйте сервис:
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
3. Выберите площадку (4 варианта)
4. Заполните форму из 3 шагов
5. Отправьте инициативу

### Модератор
1. Откройте `http://192.168.4.1/admin`
2. Введите PIN-код: `2032`
3. Управление заявками, экспорт PDF и DAO JSON

### Публичный экран
- Откройте `http://192.168.4.1/board`
- QR-код для подключения к Wi-Fi
- Живая лента последних инициатив
- Автообновление каждые 3 секунды

## Экспорт

### PDF по площадке
`GET /api/export/pdf/{track}` — скачивает PDF с инициативами площадки

### DAO JSON
`GET /api/export/dao-json` — ZIP с 4 JSON файлами (по одному на площадку)

## Решение проблем

### Шрифт не найден
PDF использует fallback на Courier. Для красивой кириллицы установите DejaVuSans.ttf

### Captive Portal не работает
Проверьте, что hostapd и dnsmasq запущены:
```bash
sudo systemctl status hostapd dnsmasq
```

---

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
- `title`, `location_audience`, `expected_result`, `target_year` — данные инициативы
- `moderator_status` — статус модерации: `pending`, `supported`, `rejected`
- `moderator_note` — заметка модератора
- `dao_proposal_url` — ссылка на голосование в ДАО (POST_FORUM)
- `device_hash` — хеш устройства для анти-спам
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

### DataAdapter

Фронтенд использует абстрактный слой `DataAdapter` в JavaScript, который автоматически определяет режим:
- `FORUM_OFFLINE` → запросы к локальному FastAPI
- `PRE_FORUM` / `POST_FORUM` → прямые запросы к Supabase REST API

### Embed-режим

Добавьте `?embed=true` к URL для компактного режима без header и stage banner:
```
http://192.168.4.1/?embed=true
```
Используется для встраивания формы на основной сайт 100-летия через iframe.