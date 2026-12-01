"""Supabase client layer for KMS-100 Forum Initiative Collector."""

import json
import logging
from typing import Optional

import httpx

logger = logging.getLogger(__name__)

# Supabase REST API field mapping from our SQLite columns
# Supabase columns: id, external_uid, stage, track, title, location_audience,
#                   expected_result, target_year, moderator_status, moderator_note,
#                   dao_proposal_url, ton_wallet, reward_status, device_hash, created_at
SUPABASE_COLUMNS = [
    "id", "external_uid", "stage", "track", "title", "location_audience",
    "expected_result", "target_year", "moderator_status", "moderator_note",
    "dao_proposal_url", "ton_wallet", "reward_status", "device_hash", "created_at",
]


class SupabaseClient:
    """Async client for Supabase REST API."""

    def __init__(self, url: str, anon_key: str, service_role_key: str):
        self.url = url.rstrip("/")
        self.anon_key = anon_key
        self.service_role_key = service_role_key
        self.rest_base = f"{self.url}/rest/v1"

        # Anon key headers (select, insert)
        self.anon_headers = {
            "apikey": self.anon_key,
            "Authorization": f"Bearer {self.anon_key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        }

        # Service role headers (upsert, update, delete)
        self.service_headers = {
            "apikey": self.service_role_key,
            "Authorization": f"Bearer {self.service_role_key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        }

        self._http = httpx.Client(timeout=30)
        self._connected = False

    def check_connection(self) -> bool:
        """Test connectivity to Supabase."""
        try:
            resp = self._http.get(
                f"{self.rest_base}/initiatives",
                headers=self.anon_headers,
                params={"limit": "1"},
            )
            self._connected = resp.status_code in (200, 304)
            return self._connected
        except Exception as e:
            logger.warning("Supabase connection check failed: %s", e)
            self._connected = False
            return False

    def fetch_all(self, stage: Optional[str] = None) -> list[dict]:
        """Fetch all initiatives from Supabase (anon key)."""
        params: dict = {"limit": "1000"}
        if stage:
            params["stage"] = stage

        try:
            resp = self._http.get(
                f"{self.rest_base}/initiatives",
                headers=self.anon_headers,
                params=params,
            )
            if resp.status_code == 200:
                return resp.json()
            logger.warning("Supabase fetch failed: %d %s", resp.status_code, resp.text)
            return []
        except Exception as e:
            logger.error("Supabase fetch error: %s", e)
            return []

    def upsert_batch(self, initiatives: list[dict]) -> dict:
        """
        Upsert a batch of initiatives by external_uid (service role key).
        Returns {"synced": N, "errors": [...]}.
        """
        synced = 0
        errors: list[str] = []

        for init in initiatives:
            external_uid = init.get("external_uid")
            if not external_uid:
                errors.append(f"Missing external_uid for id={init.get('id', '?')}")
                continue

            try:
                # Try insert first; on conflict with external_uid, update
                resp = self._http.post(
                    f"{self.rest_base}/initiatives",
                    headers=self.service_headers,
                    json={
                        "external_uid": external_uid,
                        "stage": init.get("stage", "pre_forum"),
                        "track": init.get("track", ""),
                        "title": init.get("title", ""),
                        "location_audience": init.get("location_audience", ""),
                        "expected_result": init.get("expected_result"),
                        "target_year": init.get("target_year", ""),
                        "moderator_status": init.get("moderator_status", "pending"),
                        "moderator_note": init.get("moderator_note"),
                        "dao_proposal_url": init.get("dao_proposal_url"),
                        "ton_wallet": init.get("ton_wallet"),
                        "reward_status": init.get("reward_status", "none"),
                        "device_hash": init.get("device_hash"),
                        "created_at": init.get("created_at"),
                    },
                )

                if resp.status_code in (201, 200):
                    synced += 1
                elif resp.status_code == 409:
                    # Conflict — try update by external_uid
                    update_resp = self._http.patch(
                        f"{self.rest_base}/initiatives",
                        headers=self.service_headers,
                        json={
                            "stage": init.get("stage", "pre_forum"),
                            "track": init.get("track", ""),
                            "title": init.get("title", ""),
                            "location_audience": init.get("location_audience", ""),
                            "expected_result": init.get("expected_result"),
                            "target_year": init.get("target_year", ""),
                            "moderator_status": init.get("moderator_status", "pending"),
                            "moderator_note": init.get("moderator_note"),
                            "dao_proposal_url": init.get("dao_proposal_url"),
                            "ton_wallet": init.get("ton_wallet"),
                            "reward_status": init.get("reward_status", "none"),
                            "device_hash": init.get("device_hash"),
                        },
                        params={"external_uid": "eq." + str(external_uid)},
                    )
                    if update_resp.status_code in (200, 204):
                        synced += 1
                    else:
                        errors.append(
                            f"Upsert failed for uid={external_uid}: {update_resp.status_code}"
                        )
                else:
                    errors.append(
                        f"Upsert failed for uid={external_uid}: {resp.status_code} {resp.text[:200]}"
                    )
            except Exception as e:
                errors.append(f"Exception for uid={external_uid}: {e}")

        return {"synced": synced, "errors": errors}

    def fetch_by_external_uid(self, external_uid: str) -> Optional[dict]:
        """Fetch a single initiative by external_uid."""
        try:
            resp = self._http.get(
                f"{self.rest_base}/initiatives",
                headers=self.anon_headers,
                params={"external_uid": "eq." + str(external_uid)},
            )
            if resp.status_code == 200:
                data = resp.json()
                return data[0] if data else None
            return None
        except Exception:
            return None

    def get_count(self, stage: Optional[str] = None) -> int:
        """Get total count of initiatives (anon key, count header)."""
        try:
            params: dict = {"total": "true", "limit": "1"}
            if stage:
                params["stage"] = stage
            resp = self._http.get(
                f"{self.rest_base}/initiatives",
                headers=self.anon_headers,
                params=params,
            )
            count_header = resp.headers.get("content-range", "")
            if count_header and "/" in count_header:
                return int(count_header.split("/")[-1])
            return 0
        except Exception:
            return 0

    def close(self):
        self._http.close()
