#!/usr/bin/env python3
"""Sync approved initiatives from Supabase to GitHub as a raw JSON file.

Runs on a Raspberry Pi via systemd timer.  Each cycle:
  1. Fetches initiatives with moderator_status = 'approved' from Supabase.
  2. Writes a local JSON file (data/initiatives.json).
  3. Pushes the file to the main branch via GitHub API.

Exit codes:
  0 — success or non-fatal Supabase error (timer will retry).
  1 — fatal error (e.g. GitHub write failure).
"""

from __future__ import annotations

import json
import logging
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

import httpx
from dotenv import load_dotenv

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

SCRIPT_DIR = Path(__file__).resolve().parent
ENV_PATH = SCRIPT_DIR / ".env"
LOCAL_DATA_DIR = SCRIPT_DIR.parent / "data"
LOCAL_JSON_PATH = LOCAL_DATA_DIR / "initiatives.json"

SUPABASE_COLUMNS = [
    "id",
    "external_uid",
    "track",
    "title",
    "location_audience",
    "expected_result",
    "target_year",
    "moderator_status",
    "moderator_note",
    "ton_wallet",
    "reward_status",
    "created_at",
]

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S%z",
)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def load_env() -> None:
    """Load environment variables from .env if present, then os.environ."""
    if ENV_PATH.exists():
        logger.info("Loading .env from %s", ENV_PATH)
        load_dotenv(dotenv_path=ENV_PATH)
    else:
        logger.info("No .env found; using os.environ only")


def get_required_var(name: str) -> str:
    """Read a required env var or exit with code 1."""
    value = os.environ.get(name, "").strip()
    if not value:
        logger.error("Required env var %s is not set", name)
        sys.exit(1)
    return value


# ---------------------------------------------------------------------------
# Supabase
# ---------------------------------------------------------------------------


def fetch_approved_initiatives(
    supabase_url: str, anon_key: str
) -> list[dict]:
    """Fetch initiatives where moderator_status = 'approved'."""
    base = f"{supabase_url.rstrip('/')}/rest/v1/initiatives"
    headers = {
        "apikey": anon_key,
        "Authorization": f"Bearer {anon_key}",
        "Content-Type": "application/json",
        "Preference": "count=exact",
    }
    params = {
        "select": ",".join(SUPABASE_COLUMNS),
        "moderator_status": "eq.approved",
        "order": "created_at.desc",
    }

    try:
        with httpx.Client(timeout=30) as client:
            resp = client.get(base, headers=headers, params=params)
            if resp.status_code == 200:
                data = resp.json()
                logger.info(
                    "Fetched %d approved initiatives from Supabase", len(data)
                )
                return data
            logger.warning(
                "Supabase returned %d: %s", resp.status_code, resp.text[:300]
            )
            return []
    except Exception as exc:
        logger.error("Supabase fetch exception: %s", exc)
        return []


# ---------------------------------------------------------------------------
# Local JSON
# ---------------------------------------------------------------------------


def build_payload(initiatives: list[dict], supabase_url: str) -> dict:
    """Wrap initiatives into the final JSON structure."""
    return {
        "meta": {
            "exported_at": datetime.now(timezone.utc).strftime(
                "%Y-%m-%dT%H:%M:%SZ"
            ),
            "count": len(initiatives),
            "source": supabase_url.rstrip("/"),
        },
        "initiatives": initiatives,
    }


def write_local_json(payload: dict) -> None:
    """Atomically write the JSON file locally."""
    LOCAL_DATA_DIR.mkdir(parents=True, exist_ok=True)
    tmp_path = LOCAL_JSON_PATH.with_suffix(".json.tmp")
    tmp_path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    tmp_path.rename(LOCAL_JSON_PATH)
    logger.info("Wrote %d initiatives to %s", payload["meta"]["count"], LOCAL_JSON_PATH)


# ---------------------------------------------------------------------------
# GitHub
# ---------------------------------------------------------------------------


def update_github_file(
    github_token: str,
    github_repo: str,
    json_content: str,
    count: int,
    branch: str = "main",
) -> None:
    """PUT the JSON file to the repo via GitHub REST API."""
    api_url = f"https://api.github.com"
    headers = {
        "Accept": "application/vnd.github+json",
        "Authorization": f"Bearer {github_token}",
        "Content-Type": "application/json",
    }

    content_path = "data/initiatives.json"

    try:
        with httpx.Client(timeout=30) as client:
            # 1. Check if file already exists (GET)
            get_resp = client.get(
                f"{api_url}/repos/{github_repo}/contents/{content_path}",
                headers=headers,
                params={"ref": branch},
            )

            sha = None
            if get_resp.status_code == 200:
                existing = get_resp.json()
                sha = existing.get("sha")
                logger.info("Existing file SHA: %s", sha)
            elif get_resp.status_code == 404:
                logger.info("File does not exist yet; will create new")
            else:
                logger.error(
                    "GitHub GET failed: %d %s",
                    get_resp.status_code,
                    get_resp.text[:300],
                )
                sys.exit(1)

            # 2. PUT (create or update)
            payload = {
                "message": f"Sync initiatives: {count} items",
                "content": json_content.encode("utf-8").hex(),
                "branch": branch,
            }
            if sha:
                payload["sha"] = sha

            put_resp = client.put(
                f"{api_url}/repos/{github_repo}/contents/{content_path}",
                headers=headers,
                json=payload,
            )

            if put_resp.status_code in (200, 201):
                logger.info(
                    "GitHub update successful: %s",
                    put_resp.json().get("html_url", "ok"),
                )
            else:
                logger.error(
                    "GitHub PUT failed: %d %s",
                    put_resp.status_code,
                    put_resp.text[:500],
                )
                sys.exit(1)

    except SystemExit:
        raise
    except Exception as exc:
        logger.error("GitHub API exception: %s", exc)
        sys.exit(1)


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------


def main() -> None:
    load_env()

    supabase_url = get_required_var("SUPABASE_URL")
    anon_key = get_required_var("SUPABASE_ANON_KEY")
    github_token = get_required_var("GITHUB_TOKEN")
    github_repo = get_required_var("GITHUB_REPO")

    logger.info("Starting initiatives sync")
    logger.info("Supabase: %s", supabase_url.split("//")[1].split("/")[0])
    logger.info("GitHub repo: %s", github_repo)

    # Step 1: Fetch from Supabase
    initiatives = fetch_approved_initiatives(supabase_url, anon_key)

    if not initiatives:
        logger.warning("No approved initiatives found (or Supabase error)")
        sys.exit(0)  # non-fatal

    # Step 2: Build & write local JSON
    payload = build_payload(initiatives, supabase_url)
    write_local_json(payload)

    # Step 3: Push to GitHub
    json_content = json.dumps(payload, ensure_ascii=False, indent=2)
    update_github_file(
        github_token, github_repo, json_content, payload["meta"]["count"]
    )

    logger.info("Sync completed successfully")


if __name__ == "__main__":
    main()
