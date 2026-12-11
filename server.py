#!/usr/bin/env python3
"""KMS-100 Forum Initiative Collector - FastAPI Backend"""

import os
import io
import json
import hashlib
import secrets
import random
import uuid
from datetime import datetime, timedelta
from typing import Optional

from fastapi import FastAPI, Request, Response, HTTPException, Cookie, Header, UploadFile
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, HTMLResponse
from pydantic import BaseModel
import sqlite3
from dotenv import load_dotenv

# Load .env file
load_dotenv()

# Timezone for Komсомольск-на-Амуре (UTC+10)
try:
    from zoneinfo import ZoneInfo
    KAMCHATKA_TZ = ZoneInfo("Asia/Vladivostok")
except ImportError:
    KAMCHATKA_TZ = None

# Configuration
FORUM_PIN = os.environ.get("FORUM_PIN", "2032")
APP_MODE = os.environ.get("APP_MODE", "ONLINE")  # ONLINE | OFFLINE (captcha/spam)
APP_STAGE = os.environ.get("APP_STAGE", "FORUM_OFFLINE")  # PRE_FORUM | FORUM_OFFLINE | POST_FORUM
ONLINE_DEADLINE = os.environ.get("ONLINE_DEADLINE", "2026-12-10T23:59:59+10:00")
DB_PATH = os.path.join(os.path.dirname(__file__), "forum.db")
STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")

# Supabase configuration
SUPABASE_URL = os.environ.get("SUPABASE_URL", "")
SUPABASE_ANON_KEY = os.environ.get("SUPABASE_ANON_KEY", "")
SUPABASE_SERVICE_ROLE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

# Determine if Supabase is enabled
USE_SUPABASE = bool(SUPABASE_URL and SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY)

# Import Supabase client
from supabase_client import SupabaseClient

# Initialize Supabase client
supabase_client: Optional[SupabaseClient] = None
if USE_SUPABASE:
    supabase_client = SupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY)
    supabase_client.check_connection()

# Captcha storage: {session_id: {"answer": str, "expires": datetime}}
_captcha_store: dict = {}

app = FastAPI(title="KMS-100 Forum Initiative Collector")

# Track definitions
TRACKS = {
    "routes": "Туристические маршруты",
    "blagoustroystvo": "Благоустройство",
    "events": "События",
    "infopolicy": "Информационная политика",
}


# Quarter helpers: Q1 2027 = 1, Q4 2032 = 24
QUARTER_START_YEAR = 2027
QUARTER_END_YEAR = 2032
TOTAL_QUARTERS = 24  # 6 years * 4 quarters


def quarter_to_label(q: int) -> str:
    year = QUARTER_START_YEAR + (q - 1) // 4
    quarter_num = ((q - 1) % 4) + 1
    quarter_names = ['I', 'II', 'III', 'IV']
    return f"{quarter_names[quarter_num - 1]} {year}"


def quarters_to_legacy_year(start: int, end: int) -> str:
    """Convert quarter range to legacy target_year string for backward compatibility."""
    start_year = QUARTER_START_YEAR + (start - 1) // 4
    end_year = QUARTER_START_YEAR + (end - 1) // 4
    if start_year == end_year:
        return str(start_year)
    return f"{start_year}–{end_year}"


# --- Database ---

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    return conn


def is_online_phase_active() -> bool:
    """Check if we're still in the online phase (before deadline)."""
    try:
        deadline = datetime.fromisoformat(ONLINE_DEADLINE)
        if deadline.tzinfo is None:
            deadline = deadline.replace(tzinfo=KAMCHATKA_TZ if KAMCHATKA_TZ else None)
        now = datetime.now(deadline.tzinfo) if deadline.tzinfo else datetime.now()
        return now < deadline
    except Exception:
        return True  # If deadline parsing fails, default to online


def init_db():
    conn = get_db()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS initiatives (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            device_hash TEXT NOT NULL,
            track TEXT NOT NULL,
            title TEXT NOT NULL,
            location_audience TEXT NOT NULL,
            expected_result TEXT NOT NULL,
            target_quarter_start INTEGER,
            target_quarter_end INTEGER,
            moderator_status TEXT DEFAULT 'pending',
            moderator_note TEXT DEFAULT '',
            source TEXT DEFAULT 'offline',
            ton_wallet TEXT,
            reward_status TEXT DEFAULT 'none',
            external_uid TEXT,
            user_id TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS system_state (
            key TEXT PRIMARY KEY,
            value TEXT
        )
    """)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )
    """)
    # Default: is_open = true
    try:
        conn.execute("INSERT INTO system_state (key, value) VALUES ('is_open', 'true')")
    except sqlite3.IntegrityError:
        pass
    # Default settings
    try:
        conn.execute("INSERT INTO settings (key, value) VALUES ('online_deadline', ?)",
                      (ONLINE_DEADLINE,))
    except sqlite3.IntegrityError:
        pass
    try:
        conn.execute("INSERT INTO settings (key, value) VALUES ('app_mode', ?)", (APP_MODE,))
    except sqlite3.IntegrityError:
        pass

    # Migration: add source column if missing
    try:
        conn.execute("ALTER TABLE initiatives ADD COLUMN source TEXT DEFAULT 'offline'")
    except sqlite3.OperationalError:
        pass  # column already exists

    # Migration: add external_uid column if missing
    try:
        conn.execute("ALTER TABLE initiatives ADD COLUMN external_uid TEXT")
    except sqlite3.OperationalError:
        pass  # column already exists

    # Migration: add dao_proposal_url column if missing
    try:
        conn.execute("ALTER TABLE initiatives ADD COLUMN dao_proposal_url TEXT")
    except sqlite3.OperationalError:
        pass  # column already exists

    # Migration: add ton_wallet column if missing
    try:
        conn.execute("ALTER TABLE initiatives ADD COLUMN ton_wallet TEXT")
    except sqlite3.OperationalError:
        pass  # column already exists

    # Migration: add reward_status column if missing
    try:
        conn.execute("ALTER TABLE initiatives ADD COLUMN reward_status TEXT DEFAULT 'none'")
    except sqlite3.OperationalError:
        pass  # column already exists

    # Migration: add user_id column if missing
    try:
        conn.execute("ALTER TABLE initiatives ADD COLUMN user_id TEXT")
    except sqlite3.OperationalError:
        pass  # column already exists

    # Migration: replace target_year with target_quarter_start/end if missing
    try:
        conn.execute("ALTER TABLE initiatives ADD COLUMN target_quarter_start INTEGER")
        conn.execute("ALTER TABLE initiatives ADD COLUMN target_quarter_end INTEGER")
    except sqlite3.OperationalError:
        pass  # columns already exist

    conn.commit()
    conn.close()


init_db()


# --- Pydantic Models ---

class InitiativeCreate(BaseModel):
    track: str
    title: str
    location_audience: str
    expected_result: str
    target_year: Optional[str] = None  # legacy field, kept for backward compat
    target_quarter_start: Optional[int] = None
    target_quarter_end: Optional[int] = None
    user_id: Optional[str] = None
    captcha_session: Optional[str] = None
    captcha_answer: Optional[int] = None
    stage: Optional[str] = None  # Supplied by client in PRE/POST_FORUM mode
    ton_wallet: Optional[str] = None


def validate_ton_address(addr: str) -> tuple[bool, str]:
    """
    Проверяет формат TON-адреса:
    - 48 символов
    - начинается на 'EQ' (testnet) или 'UQ' (mainnet user-friendly)
    - допустимые символы: A-Z, a-z, 0-9, '-', '_' (Base64URL)
    """
    if not addr or len(addr) != 48:
        return False, "Адрес TON-кошелька должен содержать ровно 48 символов"
    if not (addr.startswith('EQ') or addr.startswith('UQ')):
        return False, "Адрес должен начинаться с 'EQ' (testnet) или 'UQ' (mainnet)"
    import re
    if not re.match(r'^[A-Za-z0-9_\-]+$', addr):
        return False, "Адрес содержит недопустимые символы"
    return True, ""


def mask_ton_address(wallet: str) -> str | None:
    """Маскирует TON-адрес: первые 4 + '...' + последние 4 символа."""
    if not wallet:
        return None
    return f"{wallet[:4]}...{wallet[-4:]}"


# --- Captcha ---

def generate_captcha() -> tuple[str, str, str]:
    """Generate a math captcha. Returns (question, answer, session_id)."""
    ops = ['+', '-']
    op = random.choice(ops)
    a, b = random.randint(1, 20), random.randint(1, 20)
    if op == '-' and a < b:
        a, b = b, a
    answer = a + b if op == '+' else a - b
    question = f"Сколько будет {a} {op} {b}?"
    session_id = str(uuid.uuid4())
    _captcha_store[session_id] = {
        "answer": str(answer),
        "expires": datetime.now(KAMCHATKA_TZ) + timedelta(seconds=120) if KAMCHATKA_TZ else datetime.now() + timedelta(seconds=120),
    }
    # Cleanup expired entries
    now = datetime.now(KAMCHATKA_TZ) if KAMCHATKA_TZ else datetime.now()
    expired = [k for k, v in _captcha_store.items() if v["expires"] < now]
    for k in expired:
        del _captcha_store[k]
    return question, str(answer), session_id


@app.get("/api/captcha")
async def api_captcha():
    question, answer, session_id = generate_captcha()
    return {
        "question": question,
        "answer": int(answer),
        "session_id": session_id,
    }


# --- Device Hash ---

def get_device_hash(request: Request, device_id: Optional[str] = None) -> str:
    ip = request.client.host if request.client else "unknown"
    if device_id:
        raw = f"{device_id}:{ip}"
    else:
        raw = f"unknown:{ip}"
    return hashlib.sha256(raw.encode()).hexdigest()


# --- Captive Portal ---

@app.get("/generate_204")
async def captive_generate_204():
    return Response(status_code=204)


@app.get("/hotspot-detect.html")
async def captive_hotspot():
    return Response(status_code=204)


@app.get("/ncsi.txt")
async def captive_ncsi():
    return Response(content="OK", media_type="text/plain")


@app.get("/connecttest.txt")
async def captive_connecttest():
    return Response(status_code=204)


@app.get("/redirect")
async def captive_redirect():
    return FileResponse(os.path.join(STATIC_DIR, "index.html"))


# --- Static Files ---

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/")
async def index():
    html_path = os.path.join(STATIC_DIR, "index.html")
    with open(html_path, "r", encoding="utf-8") as f:
        html = f.read()
    # Inject Supabase config if in cloud mode
    if USE_SUPABASE and APP_STAGE in ("PRE_FORUM", "POST_FORUM"):
        config_script = f"""<script>window.__SUPABASE_URL__ = "{SUPABASE_URL}";
window.__SUPABASE_ANON_KEY__ = "{SUPABASE_ANON_KEY}";
window.__APP_STAGE__ = "{APP_STAGE}";</script>"""
        html = html.replace("</head>", config_script + "\n</head>")
    return HTMLResponse(content=html)


@app.get("/admin")
async def admin_page():
    html_path = os.path.join(STATIC_DIR, "admin.html")
    with open(html_path, "r", encoding="utf-8") as f:
        html = f.read()
    if USE_SUPABASE and APP_STAGE in ("PRE_FORUM", "POST_FORUM"):
        config_script = f"""<script>window.__SUPABASE_URL__ = "{SUPABASE_URL}";
window.__SUPABASE_ANON_KEY__ = "{SUPABASE_ANON_KEY}";
window.__APP_STAGE__ = "{APP_STAGE}";</script>"""
        html = html.replace("</head>", config_script + "\n</head>")
    return HTMLResponse(content=html)


@app.get("/board")
async def board_page():
    html_path = os.path.join(STATIC_DIR, "board.html")
    with open(html_path, "r", encoding="utf-8") as f:
        html = f.read()
    if USE_SUPABASE and APP_STAGE in ("PRE_FORUM", "POST_FORUM"):
        config_script = f"""<script>window.__SUPABASE_URL__ = "{SUPABASE_URL}";
window.__SUPABASE_ANON_KEY__ = "{SUPABASE_ANON_KEY}";
window.__APP_STAGE__ = "{APP_STAGE}";</script>"""
        html = html.replace("</head>", config_script + "\n</head>")
    return HTMLResponse(content=html)


# --- API: Status ---

@app.get("/api/status")
async def api_status():
    conn = get_db()
    row = conn.execute("SELECT value FROM system_state WHERE key='is_open'").fetchone()
    conn.close()
    is_open = row["value"] == "true" if row else True
    return {"is_open": is_open}


# --- API: Initiatives (Public) ---

@app.get("/api/initiatives/public")
async def api_initiatives_public(track: Optional[str] = None, limit: int = 100, stage: Optional[str] = None, moderator_status: Optional[str] = None):
    # Supabase mode
    if USE_SUPABASE and supabase_client:
        data = supabase_client.fetch_all(stage=stage)
        # Filter by track client-side
        if track:
            data = [d for d in data if d.get("track") == track]
        # Filter by moderator_status client-side
        if moderator_status:
            data = [d for d in data if d.get("moderator_status") == moderator_status]
        # Limit and format
        data = data[:limit]
        result = []
        for row in data:
            wallet = row.get("ton_wallet")
            result.append({
                "id": row["id"],
                "track": row["track"],
                "track_name": TRACKS.get(row["track"], row["track"]),
                "title": row["title"],
                "location_audience": row["location_audience"],
                "target_year": row["target_year"],
                "target_quarter_start": row.get("target_quarter_start"),
                "target_quarter_end": row.get("target_quarter_end"),
                "moderator_status": row.get("moderator_status", "pending"),
                "created_at": row["created_at"].isoformat() if isinstance(row.get("created_at"), datetime) else row.get("created_at"),
                "source": "online",
                "dao_proposal_url": row.get("dao_proposal_url"),
                "has_wallet": bool(wallet),
                "wallet_masked": mask_ton_address(wallet),
            })
        return result

    conn = get_db()
    query = "SELECT id, track, title, location_audience, target_year, target_quarter_start, target_quarter_end, moderator_status, created_at, source, dao_proposal_url, ton_wallet FROM initiatives WHERE moderator_status != 'rejected'"
    params = []
    if track:
        query += " AND track = ?"
        params.append(track)
    if moderator_status:
        query += " AND moderator_status = ?"
        params.append(moderator_status)
    if stage:
        # Map stage to source for SQLite compatibility
        if stage == "forum_offline":
            query += " AND source = ?"
            params.append("offline")
        elif stage in ("pre_forum", "post_forum"):
            query += " AND source = ?"
            params.append("online")
    query += " ORDER BY id DESC LIMIT ?"
    params.append(limit)
    rows = conn.execute(query, params).fetchall()
    conn.close()
    result = []
    for row in rows:
        wallet = row["ton_wallet"]
        result.append({
            "id": row["id"],
            "track": row["track"],
            "track_name": TRACKS.get(row["track"], row["track"]),
            "title": row["title"],
            "location_audience": row["location_audience"],
            "target_year": row["target_year"],
            "target_quarter_start": row["target_quarter_start"],
            "target_quarter_end": row["target_quarter_end"],
            "moderator_status": row["moderator_status"],
            "created_at": row["created_at"],
            "source": row["source"] or "offline",
            "dao_proposal_url": row["dao_proposal_url"],
            "has_wallet": bool(wallet),
            "wallet_masked": mask_ton_address(wallet),
        })
    return result


# --- API: User Initiatives ---

@app.get("/api/initiatives/user")
async def api_user_initiatives(user_id: str, x_pin: Optional[str] = Header(None)):
    """Return all initiatives for a given user_id (admin-only)."""
    check_pin(x_pin)

    if USE_SUPABASE and supabase_client:
        all_data = supabase_client.fetch_all()
        result = [d for d in all_data if d.get("user_id") == user_id]
        return result

    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM initiatives WHERE user_id = ? ORDER BY created_at DESC",
        (user_id,)
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


# --- API: Stats ---

@app.get("/api/stats")
async def api_stats():
    conn = get_db()
    row = conn.execute("SELECT value FROM system_state WHERE key='is_open'").fetchone()
    is_open = row["value"] == "true" if row else True
    total = conn.execute("SELECT COUNT(*) as cnt FROM initiatives WHERE moderator_status != 'rejected'").fetchone()["cnt"]
    by_track = {}
    for t in TRACKS:
        cnt = conn.execute("SELECT COUNT(*) as cnt FROM initiatives WHERE track=? AND moderator_status != 'rejected'", (t,)).fetchone()["cnt"]
        by_track[t] = cnt
    conn.close()
    return {"total": total, "by_track": by_track, "is_open": is_open}


# --- API: Create Initiative ---

@app.post("/api/initiatives")
async def api_create_initiative(data: InitiativeCreate, request: Request, device_id: Optional[str] = Cookie(None)):
    # Get or create device_id
    if not device_id:
        device_id = secrets.token_urlsafe(32)

    device_hash = get_device_hash(request, device_id)

    # Validate track
    if data.track not in TRACKS:
        raise HTTPException(status_code=400, detail="Неверная площадка")

    # Validate ton_wallet if provided
    ton_wallet = None
    if data.ton_wallet:
        valid, msg = validate_ton_address(data.ton_wallet)
        if not valid:
            raise HTTPException(status_code=400, detail=msg)
        ton_wallet = data.ton_wallet.strip()

    # Determine stage
    stage = data.stage or APP_STAGE
    if stage not in ("PRE_FORUM", "FORUM_OFFLINE", "POST_FORUM"):
        stage = "FORUM_OFFLINE"

    # FORUM_OFFLINE mode: use SQLite locally
    if stage == "FORUM_OFFLINE":
        # Check if form is open
        conn = get_db()
        row = conn.execute("SELECT value FROM system_state WHERE key='is_open'").fetchone()
        is_open = row["value"] == "true" if row else True
        if not is_open:
            conn.close()
            raise HTTPException(status_code=403, detail="Приём заявок закрыт")

        # ONLINE mode: additional checks (captcha + spam)
        if APP_MODE == "ONLINE" and is_online_phase_active():
            # Validate captcha
            captcha_answer = data.captcha_answer if hasattr(data, 'captcha_answer') else None
            captcha_session = data.captcha_session if hasattr(data, 'captcha_session') else None
            if not captcha_answer or not captcha_session:
                conn.close()
                raise HTTPException(status_code=400, detail="Необходимо решить капчу")

            # Check captcha answer
            captcha_data = _captcha_store.get(captcha_session)
            if not captcha_data:
                conn.close()
                raise HTTPException(status_code=400, detail="Капча истекла. Обновите страницу.")
            if captcha_data["answer"] != str(captcha_answer):
                conn.close()
                raise HTTPException(status_code=400, detail="Неверный ответ на капчу")

            # Remove used captcha
            del _captcha_store[captcha_session]

            # Check spam: max 3 per day per device
            deadline_for_daily = (datetime.now(KAMCHATKA_TZ) if KAMCHATKA_TZ else datetime.now()) - timedelta(days=1)
            daily_count = conn.execute(
                "SELECT COUNT(*) as cnt FROM initiatives WHERE device_hash=? AND created_at >= ?",
                (device_hash, deadline_for_daily.isoformat())
            ).fetchone()["cnt"]
            if daily_count >= 3:
                conn.close()
                raise HTTPException(status_code=429, detail="Лимит: максимум 3 инициативы в сутки с одного устройства")

        # Check spam: max 5 per device (always)
        count = conn.execute("SELECT COUNT(*) as cnt FROM initiatives WHERE device_hash=?", (device_hash,)).fetchone()["cnt"]
        if count >= 5:
            conn.close()
            raise HTTPException(status_code=429, detail="Лимит: максимум 5 инициатив с одного устройства")

        # Check spam: min 15s interval (always)
        last = conn.execute("SELECT created_at FROM initiatives WHERE device_hash=? ORDER BY id DESC LIMIT 1", (device_hash,)).fetchone()
        if last:
            last_time = datetime.fromisoformat(last["created_at"].replace("Z", "+00:00"))
            now = datetime.now(last_time.tzinfo)
            if (now - last_time).total_seconds() < 15:
                conn.close()
                raise HTTPException(status_code=429, detail="Подождите 15 секунд перед следующей отправкой")

        source = 'online' if APP_MODE == "ONLINE" and is_online_phase_active() else 'offline'
        external_uid = str(uuid.uuid4())

        # Determine target_year from quarters if quarters provided
        target_year_value = data.target_year
        if not target_year_value and data.target_quarter_start and data.target_quarter_end:
            target_year_value = _quarters_to_legacy_year(data.target_quarter_start, data.target_quarter_end)

        # Insert
        conn.execute(
            "INSERT INTO initiatives (device_hash, track, title, location_audience, expected_result, target_year, target_quarter_start, target_quarter_end, source, external_uid, ton_wallet, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (device_hash, data.track, data.title, data.location_audience, data.expected_result, target_year_value, data.target_quarter_start, data.target_quarter_end, source, external_uid, ton_wallet, data.user_id)
        )
        new_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        conn.commit()
        conn.close()

    # PRE_FORUM or POST_FORUM mode: write directly to Supabase
    else:
        if not USE_SUPABASE or not supabase_client:
            raise HTTPException(status_code=503, detail="Облачный сервис недоступен")

        try:
            resp = supabase_client._http.post(
                f"{supabase_client.rest_base}/initiatives",
                headers=supabase_client.anon_headers,
                json={
                    "stage": stage.lower().replace("-", "_"),  # e.g. "pre_forum"
                    "track": data.track,
                    "title": data.title,
                    "location_audience": data.location_audience,
                    "expected_result": data.expected_result,
                    "target_year": data.target_year,
                    "target_quarter_start": data.target_quarter_start,
                    "target_quarter_end": data.target_quarter_end,
                    "device_hash": device_hash,
                    "ton_wallet": ton_wallet,
                    "user_id": data.user_id,
                },
            )
            if resp.status_code not in (201, 200):
                conn = get_db()
                conn.close()
                raise HTTPException(status_code=502, detail=f"Supabase error: {resp.status_code} {resp.text[:200]}")

            created = resp.json()
            external_uid = created.get("external_uid")
            new_id = created.get("id")
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=502, detail=f"Ошибка Supabase: {e}")

    response = Response(content=json.dumps({"id": new_id, "success": True}), media_type="application/json")
    response.set_cookie(key="device_id", value=device_id, httponly=True, samesite="lax")
    return response


# --- API: Proxy (bypasses Supabase IP restrictions) ---

@app.post("/api/initiatives/proxy")
async def api_proxy_initiative(data: InitiativeCreate, request: Request, device_id: Optional[str] = Cookie(None)):
    """Proxy for submitting initiatives through the backend (bypasses Supabase IP restrictions)."""
    if not USE_SUPABASE or not supabase_client:
        raise HTTPException(status_code=503, detail="Облачный сервис недоступен")

    # Get or create device_id
    if not device_id:
        device_id = secrets.token_urlsafe(32)

    ip = request.client.host if request.client else "unknown"
    device_hash = hashlib.sha256(f"{device_id}:{ip}".encode()).hexdigest()

    # Validate track
    if data.track not in TRACKS:
        raise HTTPException(status_code=400, detail="Неверная площадка")

    # Validate ton_wallet if provided
    ton_wallet = None
    if data.ton_wallet:
        valid, msg = validate_ton_address(data.ton_wallet)
        if not valid:
            raise HTTPException(status_code=400, detail=msg)
        ton_wallet = data.ton_wallet.strip()

    # Determine stage
    stage = data.stage or APP_STAGE
    if stage not in ("PRE_FORUM", "FORUM_OFFLINE", "POST_FORUM"):
        stage = "FORUM_OFFLINE"

    # Forward to Supabase using service role key (bypasses RLS constraints)
    try:
        resp = supabase_client._http.post(
            f"{supabase_client.rest_base}/initiatives",
            headers=supabase_client.service_headers,
            json={
                "stage": stage.lower().replace("-", "_"),
                "track": data.track,
                "title": data.title,
                "location_audience": data.location_audience,
                "expected_result": data.expected_result,
                "target_year": data.target_year,
                "target_quarter_start": data.target_quarter_start,
                "target_quarter_end": data.target_quarter_end,
                "device_hash": device_hash,
                "ton_wallet": ton_wallet,
                "user_id": data.user_id,
            },
        )
        if resp.status_code not in (201, 200):
            raise HTTPException(status_code=502, detail=f"Supabase error: {resp.status_code} {resp.text[:200]}")

        created = resp.json()
        new_id = created.get("id")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Ошибка Supabase: {e}")

    response = Response(content=json.dumps({"id": new_id, "success": True}), media_type="application/json")
    response.set_cookie(key="device_id", value=device_id, httponly=True, samesite="lax")
    return response


# --- API: Admin ---

def check_pin(x_pin: Optional[str] = Header(None)):
    if x_pin != FORUM_PIN:
        raise HTTPException(status_code=403, detail="Неверный PIN-код")


@app.put("/api/state")
async def api_update_state(x_pin: Optional[str] = Header(None), data: dict = ...):
    check_pin(x_pin)
    conn = get_db()
    is_open = str(data.get("is_open", True)).lower() == "true"
    conn.execute("INSERT OR REPLACE INTO system_state (key, value) VALUES ('is_open', ?)", (str(is_open).lower(),))
    if not is_open:
        conn.execute("INSERT OR REPLACE INTO system_state (key, value) VALUES ('closed_at', ?)", (datetime.now().isoformat(),))
    conn.commit()
    conn.close()
    return {"ok": True}


@app.get("/api/initiatives")
async def api_admin_initiatives(x_pin: Optional[str] = Header(None), track: Optional[str] = None, stage: Optional[str] = None):
    check_pin(x_pin)

    # Supabase mode
    if USE_SUPABASE and supabase_client:
        data = supabase_client.fetch_all(stage=stage)
        if track:
            data = [d for d in data if d.get("track") == track]
        result = []
        for row in data:
            result.append({
                "id": row["id"],
                "device_hash": row.get("device_hash", ""),
                "track": row["track"],
                "title": row["title"],
                "location_audience": row["location_audience"],
                "expected_result": row.get("expected_result"),
                "target_year": row["target_year"],
                "target_quarter_start": row.get("target_quarter_start"),
                "target_quarter_end": row.get("target_quarter_end"),
                "moderator_status": row.get("moderator_status", "pending"),
                "moderator_note": row.get("moderator_note"),
                "source": "online",
                "external_uid": str(row["external_uid"]) if row.get("external_uid") else None,
                "created_at": row["created_at"].isoformat() if isinstance(row.get("created_at"), datetime) else row.get("created_at"),
                "dao_proposal_url": row.get("dao_proposal_url"),
                "ton_wallet": row.get("ton_wallet"),
                "reward_status": row.get("reward_status", "none"),
                "user_id": row.get("user_id"),
            })
        return result

    conn = get_db()
    query = "SELECT id, device_hash, track, title, location_audience, expected_result, target_year, target_quarter_start, target_quarter_end, moderator_status, moderator_note, source, external_uid, dao_proposal_url, ton_wallet, reward_status, user_id, created_at FROM initiatives"
    params = []
    if track:
        query += " WHERE track = ?"
        params.append(track)
    if stage:
        if stage == "forum_offline":
            if track:
                query += " AND"
            else:
                query += " WHERE"
            query += " source = ?"
            params.append("offline")
        elif stage in ("pre_forum", "post_forum"):
            if track:
                query += " AND"
            else:
                query += " WHERE"
            query += " source = ?"
            params.append("online")
    query += " ORDER BY id DESC"
    rows = conn.execute(query, params).fetchall()
    conn.close()
    result = []
    for row in rows:
        result.append({
            "id": row["id"],
            "device_hash": row["device_hash"],
            "track": row["track"],
            "title": row["title"],
            "location_audience": row["location_audience"],
            "expected_result": row["expected_result"],
            "target_year": row["target_year"],
            "target_quarter_start": row["target_quarter_start"],
            "target_quarter_end": row["target_quarter_end"],
            "moderator_status": row["moderator_status"],
            "moderator_note": row["moderator_note"],
            "source": row["source"] or "offline",
            "external_uid": row["external_uid"],
            "created_at": row["created_at"],
            "dao_proposal_url": row["dao_proposal_url"],
            "ton_wallet": row["ton_wallet"],
            "reward_status": row["reward_status"] or "none",
            "user_id": row["user_id"],
        })
    return result


@app.put("/api/initiatives/{id}")
async def api_update_initiative(id: int, x_pin: Optional[str] = Header(None), data: dict = ...):
    check_pin(x_pin)
    conn = get_db()
    allowed_fields = ["title", "location_audience", "expected_result", "moderator_status", "moderator_note", "reward_status"]
    updates = []
    params = []
    for field in allowed_fields:
        if field in data:
            updates.append(f"{field} = ?")
            params.append(data[field])
    if updates:
        params.append(id)
        conn.execute(f"UPDATE initiatives SET {', '.join(updates)} WHERE id = ?", params)
        conn.commit()
    conn.close()
    return {"ok": True}


# --- API: QR Codes ---

@app.get("/api/qr/wifi")
async def api_qr_wifi():
    try:
        import qrcode
        from PIL import Image
    except ImportError:
        raise HTTPException(status_code=503, detail="QR-библиотека не установлена")
    
    wifi_data = "WIFI:T:nopass;S:KMS-100-FORUM;;"
    qr = qrcode.make(wifi_data)
    buf = io.BytesIO()
    qr.save(buf, format="PNG")
    buf.seek(0)
    return Response(content=buf.getvalue(), media_type="image/png")


@app.get("/api/qr/url")
async def api_qr_url():
    try:
        import qrcode
        from PIL import Image
    except ImportError:
        raise HTTPException(status_code=503, detail="QR-библиотека не установлена")
    
    url_data = "http://192.168.4.1/"
    qr = qrcode.make(url_data)
    buf = io.BytesIO()
    qr.save(buf, format="PNG")
    buf.seek(0)
    return Response(content=buf.getvalue(), media_type="image/png")


# --- API: Export PDF ---

@app.get("/api/export/pdf/{track}")
async def api_export_pdf(track: str, x_pin: Optional[str] = Header(None)):
    check_pin(x_pin)
    if track not in TRACKS:
        raise HTTPException(status_code=400, detail="Неверная площадка")
    
    try:
        from reportlab.lib.pagesizes import A4
        from reportlab.pdfgen import canvas
        from reportlab.lib.units import mm
    except ImportError:
        raise HTTPException(status_code=503, detail="ReportLab не установлен")
    
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM initiatives WHERE track=? AND moderator_status != 'rejected' ORDER BY id",
        (track,)
    ).fetchall()
    conn.close()

    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    width, height = A4

    # Title
    c.setFont("Helvetica-Bold", 16)
    c.drawString(20 * mm, height - 20 * mm, f"Инициативы: {TRACKS[track]}")

    # Table
    y = height - 40 * mm
    c.setFont("Helvetica", 10)
    for i, row in enumerate(rows):
        if y < 50 * mm:
            c.showPage()
            y = height - 20 * mm
            c.setFont("Helvetica", 10)

        source = row.get('source') or 'offline'
        source_label = "[Онлайн]" if source == 'online' else "[Очно]"

        c.drawString(20 * mm, y, f"#{row['id']}")
        c.drawString(40 * mm, y, str(row['title']))
        # Source label on the right side
        c.drawString(width - 40 * mm, y, source_label)
        y -= 15 * mm
        if y < 30 * mm:
            c.showPage()
            y = height - 20 * mm
    
    # Summary
    y -= 10 * mm
    c.setFont("Helvetica-Bold", 12)
    c.drawString(20 * mm, y, f"Итого: {len(rows)} инициатив")
    
    c.save()
    buf.seek(0)
    
    return Response(
        content=buf.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={track}.pdf"}
    )


# --- API: Export DAO JSON ---

@app.get("/api/export/dao-json")
async def api_export_dao_json(x_pin: Optional[str] = Header(None)):
    check_pin(x_pin)
    
    try:
        import zipfile
    except ImportError:
        raise HTTPException(status_code=503, detail="zipfile не доступен")
    
    conn = get_db()
    buf = io.BytesIO()
    zf = zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED)
    
    for track, track_name in TRACKS.items():
        rows = conn.execute(
            "SELECT * FROM initiatives WHERE track=? AND moderator_status != 'rejected' ORDER BY id",
            (track,)
        ).fetchall()
        
        initiatives = []
        for row in rows:
            initiatives.append({
                "id": row["id"],
                "title": row["title"],
                "location_audience": row["location_audience"],
                "expected_result": row["expected_result"],
                "target_year": row["target_year"],
                "status": row["moderator_status"],
            })
        
        dao_data = {
            "forum": {
                "name": "Слёт городских сообществ Вызов 100-летия",
                "date": "2026-12-11",
                "location": "г. Комсомольск-на-Амуре",
            },
            "track": {
                "key": track,
                "name": track_name,
            },
            "initiatives": initiatives,
            "voting_params": {
                "strategy": "community-governance",
                "jetton_master": "TBD",
                "min_jetton_balance": 10,
                "snapshot_timestamp": datetime.now().isoformat(),
            },
        }
        
        zf.writestr(f"{track}.json", json.dumps(dao_data, ensure_ascii=False, indent=2))
    
    conn.close()
    zf.close()
    buf.seek(0)
    
    return Response(
        content=buf.getvalue(),
        media_type="application/zip",
        headers={"Content-Disposition": "attachment; filename=dao-json.zip"}
    )


# --- API: Export/Import Sync ---

@app.get("/api/admin/export-blago-rewards")
async def api_export_blago_rewards(x_pin: Optional[str] = Header(None)):
    """Export BLG rewards ledger for approved initiatives with TON wallets."""
    check_pin(x_pin)

    conn = get_db()
    rows = conn.execute(
        "SELECT id, ton_wallet, reward_status FROM initiatives "
        "WHERE moderator_status IN ('supported', 'alternative') AND ton_wallet IS NOT NULL"
    ).fetchall()
    conn.close()

    # Group by wallet address
    wallet_groups: dict[str, dict] = {}
    for row in rows:
        addr = row["ton_wallet"]
        if addr not in wallet_groups:
            wallet_groups[addr] = {
                "address": addr,
                "amount": 0,
                "initiative_ids": [],
                "reward_status": row["reward_status"] or "none",
            }
        wallet_groups[addr]["amount"] += 1
        wallet_groups[addr]["initiative_ids"].append(row["id"])

    recipients = sorted(wallet_groups.values(), key=lambda x: x["address"])

    export_data = {
        "jetton_master": "EQBlaryI1HCY6hIlW9giBoqKGtuMHfxlULZOhD6UyzpqLcll",
        "decimals": 0,
        "exported_at": datetime.now(KAMCHATKA_TZ).isoformat() if KAMCHATKA_TZ else datetime.now().isoformat(),
        "recipients": recipients,
    }

    return Response(
        content=json.dumps(export_data, ensure_ascii=False, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": "attachment; filename=blago_rewards.json"}
    )

@app.get("/api/admin/export-sync")
async def api_export_sync(x_pin: Optional[str] = Header(None)):
    check_pin(x_pin)

    conn = get_db()
    rows = conn.execute(
        "SELECT id, device_hash, track, title, location_audience, expected_result, target_year, target_quarter_start, target_quarter_end, "
        "moderator_status, moderator_note, source, external_uid, ton_wallet, reward_status, user_id, created_at "
        "FROM initiatives WHERE moderator_status != 'rejected' ORDER BY id"
    ).fetchall()
    conn.close()

    initiatives = []
    for row in rows:
        initiatives.append(dict(row))

    # Generate checksum
    data_str = json.dumps(initiatives, sort_keys=True, ensure_ascii=False)
    checksum = hashlib.sha256(data_str.encode()).hexdigest()

    export_data = {
        "version": 1,
        "exported_at": datetime.now(KAMCHATKA_TZ).isoformat() if KAMCHATKA_TZ else datetime.now().isoformat(),
        "checksum": checksum,
        "count": len(initiatives),
        "initiatives": initiatives,
    }

    return Response(
        content=json.dumps(export_data, ensure_ascii=False, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": "attachment; filename=online_initiatives_sync.json"}
    )


@app.post("/api/admin/import-sync")
async def api_import_sync(x_pin: Optional[str] = Header(None), file: UploadFile = ...):
    check_pin(x_pin)

    content = await file.read()
    try:
        export_data = json.loads(content)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Неверный формат JSON")

    # Verify checksum
    if "initiatives" in export_data:
        data_str = json.dumps(export_data["initiatives"], sort_keys=True, ensure_ascii=False)
        expected_checksum = hashlib.sha256(data_str.encode()).hexdigest()
        if export_data.get("checksum") != expected_checksum:
            raise HTTPException(status_code=400, detail="Контрольная сумма не совпадает")

    conn = get_db()
    imported = 0
    skipped = 0

    for init in export_data.get("initiatives", []):
        external_uid = init.get("external_uid")
        if not external_uid:
            skipped += 1
            continue

        # Check if already exists
        existing = conn.execute(
            "SELECT 1 FROM initiatives WHERE external_uid = ?", (external_uid,)
        ).fetchone()

        if existing:
            skipped += 1
        else:
            try:
                conn.execute(
                    """INSERT INTO initiatives
                       (device_hash, track, title, location_audience, expected_result, target_year, target_quarter_start, target_quarter_end,
                        moderator_status, moderator_note, source, external_uid, ton_wallet, reward_status, created_at, user_id)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        init.get("device_hash", ""),
                        init.get("track", ""),
                        init.get("title", ""),
                        init.get("location_audience", ""),
                        init.get("expected_result", ""),
                        init.get("target_year", ""),
                        init.get("target_quarter_start"),
                        init.get("target_quarter_end"),
                        init.get("moderator_status", "pending"),
                        init.get("moderator_note", ""),
                        init.get("source", "online"),
                        external_uid,
                        init.get("ton_wallet"),
                        init.get("reward_status", "none"),
                        init.get("created_at", datetime.now().isoformat()),
                        init.get("user_id"),
                    )
                )
                imported += 1
            except sqlite3.Error:
                skipped += 1

    conn.commit()
    conn.close()

    return {"imported": imported, "skipped": skipped}


# --- API: Sync with Supabase ---

@app.post("/api/admin/sync-from-supabase")
async def api_sync_from_supabase(x_pin: Optional[str] = Header(None)):
    """Download all initiatives from Supabase and import into local SQLite."""
    check_pin(x_pin)

    if not USE_SUPABASE or not supabase_client:
        raise HTTPException(status_code=503, detail="Supabase не настроен")

    remote_initiatives = supabase_client.fetch_all()
    if not remote_initiatives:
        return {"imported": 0, "skipped": 0, "message": "Нет данных в Supabase"}

    conn = get_db()
    imported = 0
    skipped = 0

    for init in remote_initiatives:
        external_uid = init.get("external_uid")
        if not external_uid:
            skipped += 1
            continue

        # Check if already exists
        existing = conn.execute(
            "SELECT 1 FROM initiatives WHERE external_uid = ?", (str(external_uid),)
        ).fetchone()

        if existing:
            skipped += 1
        else:
            try:
                created_at = init.get("created_at")
                if isinstance(created_at, datetime):
                    created_at = created_at.isoformat()

                conn.execute(
                    """INSERT INTO initiatives
                       (device_hash, track, title, location_audience, expected_result, target_year, target_quarter_start, target_quarter_end,
                        moderator_status, moderator_note, source, external_uid, dao_proposal_url, ton_wallet, reward_status, created_at, user_id)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        init.get("device_hash", ""),
                        init.get("track", ""),
                        init.get("title", ""),
                        init.get("location_audience", ""),
                        init.get("expected_result"),
                        init.get("target_year", ""),
                        init.get("target_quarter_start"),
                        init.get("target_quarter_end"),
                        init.get("moderator_status", "pending"),
                        init.get("moderator_note"),
                        "online",
                        str(external_uid),
                        init.get("dao_proposal_url"),
                        init.get("ton_wallet"),
                        init.get("reward_status", "none"),
                        created_at or datetime.now(KAMCHATKA_TZ).isoformat() if KAMCHATKA_TZ else datetime.now().isoformat(),
                        init.get("user_id"),
                    )
                )
                imported += 1
            except sqlite3.Error:
                skipped += 1

    conn.commit()
    conn.close()
    return {"imported": imported, "skipped": skipped}


@app.post("/api/admin/sync-to-supabase")
async def api_sync_to_supabase(x_pin: Optional[str] = Header(None)):
    """Upload all local SQLite initiatives to Supabase."""
    check_pin(x_pin)

    if not USE_SUPABASE or not supabase_client:
        raise HTTPException(status_code=503, detail="Supabase не настроен")

    conn = get_db()
    rows = conn.execute(
        "SELECT id, device_hash, track, title, location_audience, expected_result, target_year, target_quarter_start, target_quarter_end, "
        "moderator_status, moderator_note, source, external_uid, dao_proposal_url, ton_wallet, reward_status, user_id, created_at "
        "FROM initiatives ORDER BY id"
    ).fetchall()
    conn.close()

    initiatives = []
    for row in rows:
        initiatives.append({
            "id": row["id"],
            "device_hash": row["device_hash"],
            "track": row["track"],
            "title": row["title"],
            "location_audience": row["location_audience"],
            "expected_result": row["expected_result"],
            "target_year": row["target_year"],
            "target_quarter_start": row["target_quarter_start"],
            "target_quarter_end": row["target_quarter_end"],
            "moderator_status": row["moderator_status"],
            "moderator_note": row["moderator_note"],
            "source": row["source"] or "offline",
            "external_uid": row["external_uid"],
            "dao_proposal_url": row["dao_proposal_url"],
            "ton_wallet": row["ton_wallet"],
            "reward_status": row["reward_status"] or "none",
            "user_id": row["user_id"],
            "created_at": row["created_at"],
        })

    # Determine stage based on source
    for init in initiatives:
        if init["source"] == "offline":
            init["stage"] = "forum_offline"
        else:
            # Default to pre_forum for online submissions
            init["stage"] = "pre_forum"

    result = supabase_client.upsert_batch(initiatives)
    return result


@app.get("/api/admin/sync-status")
async def api_sync_status(x_pin: Optional[str] = Header(None)):
    """Return sync status: connection state, unsynced count, last sync time."""
    check_pin(x_pin)

    supabase_connected = False
    supabase_count = 0
    local_count = 0
    unsynced_local = 0

    if USE_SUPABASE and supabase_client:
        supabase_connected = supabase_client.check_connection()
        if supabase_connected:
            supabase_count = supabase_client.get_count()

    # Count local records
    conn = get_db()
    local_count = conn.execute("SELECT COUNT(*) as cnt FROM initiatives").fetchone()["cnt"]
    # Count local records without external_uid (unsynced)
    unsynced_local = conn.execute(
        "SELECT COUNT(*) as cnt FROM initiatives WHERE external_uid IS NULL"
    ).fetchone()["cnt"]
    conn.close()

    return {
        "supabase_connected": supabase_connected,
        "supabase_count": supabase_count,
        "local_count": local_count,
        "unsynced_local": unsynced_local,
        "app_stage": APP_STAGE,
    }


# --- Main ---

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=80)
