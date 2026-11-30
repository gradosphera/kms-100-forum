#!/usr/bin/env python3
"""KMS-100 Forum Initiative Collector - FastAPI Backend"""

import os
import io
import json
import hashlib
import secrets
from datetime import datetime
from typing import Optional

from fastapi import FastAPI, Request, Response, HTTPException, Cookie, Header
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
import sqlite3

app = FastAPI(title="KMS-100 Forum Initiative Collector")

# Configuration
FORUM_PIN = os.environ.get("FORUM_PIN", "2032")
DB_PATH = os.path.join(os.path.dirname(__file__), "forum.db")
STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")

# Track definitions
TRACKS = {
    "routes": "Туристические маршруты",
    "blagoustroystvo": "Благоустройство",
    "events": "События",
    "infopolicy": "Информационная политика",
}


# --- Database ---

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    return conn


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
            target_year TEXT NOT NULL,
            moderator_status TEXT DEFAULT 'pending',
            moderator_note TEXT DEFAULT '',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS system_state (
            key TEXT PRIMARY KEY,
            value TEXT
        )
    """)
    # Default: is_open = true
    try:
        conn.execute("INSERT INTO system_state (key, value) VALUES ('is_open', 'true')")
    except sqlite3.IntegrityError:
        pass
    conn.commit()
    conn.close()


init_db()


# --- Pydantic Models ---

class InitiativeCreate(BaseModel):
    track: str
    title: str
    location_audience: str
    expected_result: str
    target_year: str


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
    return FileResponse(os.path.join(STATIC_DIR, "index.html"))


@app.get("/admin")
async def admin_page():
    return FileResponse(os.path.join(STATIC_DIR, "admin.html"))


@app.get("/board")
async def board_page():
    return FileResponse(os.path.join(STATIC_DIR, "board.html"))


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
async def api_initiatives_public(track: Optional[str] = None, limit: int = 100):
    conn = get_db()
    query = "SELECT id, track, title, location_audience, target_year, created_at FROM initiatives WHERE moderator_status != 'rejected'"
    params = []
    if track:
        query += " AND track = ?"
        params.append(track)
    query += " ORDER BY id DESC LIMIT ?"
    params.append(limit)
    rows = conn.execute(query, params).fetchall()
    conn.close()
    result = []
    for row in rows:
        result.append({
            "id": row["id"],
            "track": row["track"],
            "track_name": TRACKS.get(row["track"], row["track"]),
            "title": row["title"],
            "location_audience": row["location_audience"],
            "target_year": row["target_year"],
            "created_at": row["created_at"],
        })
    return result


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
    
    # Check if form is open
    conn = get_db()
    row = conn.execute("SELECT value FROM system_state WHERE key='is_open'").fetchone()
    is_open = row["value"] == "true" if row else True
    if not is_open:
        conn.close()
        raise HTTPException(status_code=403, detail="Приём заявок закрыт")
    
    # Check spam: max 5 per device
    count = conn.execute("SELECT COUNT(*) as cnt FROM initiatives WHERE device_hash=?", (device_hash,)).fetchone()["cnt"]
    if count >= 5:
        conn.close()
        raise HTTPException(status_code=429, detail="Лимит: максимум 5 инициатив с одного устройства")
    
    # Check spam: min 15s interval
    last = conn.execute("SELECT created_at FROM initiatives WHERE device_hash=? ORDER BY id DESC LIMIT 1", (device_hash,)).fetchone()
    if last:
        last_time = datetime.fromisoformat(last["created_at"].replace("Z", "+00:00"))
        now = datetime.now(last_time.tzinfo)
        if (now - last_time).total_seconds() < 15:
            conn.close()
            raise HTTPException(status_code=429, detail="Подождите 15 секунд перед следующей отправкой")
    
    # Insert
    conn.execute(
        "INSERT INTO initiatives (device_hash, track, title, location_audience, expected_result, target_year) VALUES (?, ?, ?, ?, ?, ?)",
        (device_hash, data.track, data.title, data.location_audience, data.expected_result, data.target_year)
    )
    new_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
    conn.commit()
    conn.close()
    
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
async def api_admin_initiatives(x_pin: Optional[str] = Header(None), track: Optional[str] = None):
    check_pin(x_pin)
    conn = get_db()
    query = "SELECT * FROM initiatives"
    params = []
    if track:
        query += " WHERE track = ?"
        params.append(track)
    query += " ORDER BY id DESC"
    rows = conn.execute(query, params).fetchall()
    conn.close()
    result = []
    for row in rows:
        result.append(dict(row))
    return result


@app.put("/api/initiatives/{id}")
async def api_update_initiative(id: int, x_pin: Optional[str] = Header(None), data: dict = ...):
    check_pin(x_pin)
    conn = get_db()
    allowed_fields = ["title", "location_audience", "expected_result", "moderator_status", "moderator_note"]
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
        
        c.drawString(20 * mm, y, f"#{row['id']}")
        c.drawString(40 * mm, y, str(row['title']))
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


# --- Main ---

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=80)
