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