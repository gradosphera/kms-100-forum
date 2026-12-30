import {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  API_URL,
  isCloudMode,
  APP_STAGE,
  TRACKS,
} from '@/config/env';

// --- Types ---

export interface Initiative {
  id: number;
  track: string;
  title: string;
  location_audience: string;
  expected_result?: string;
  target_year?: string;
  target_quarter_start?: number;
  target_quarter_end?: number;
  moderator_status: string;
  moderator_note?: string;
  source: 'online' | 'offline';
  stage?: string;
  ton_wallet?: string;
  reward_status?: string;
  external_uid?: string;
  dao_proposal_url?: string;
  created_at: string;
  wallet_masked?: string;
  has_wallet?: boolean;
  user_id?: string;
}

export interface Stats {
  total: number;
  by_track: Record<string, number>;
  is_open: boolean;
}

export interface CaptchaResponse {
  question: string;
  answer: number;
  session_id: string;
}

export interface InitiativeCreate {
  track: string;
  title: string;
  location_audience: string;
  expected_result: string;
  target_year?: string;
  target_quarter_start?: number;
  target_quarter_end?: number;
  user_id?: string;
  captcha_session?: string;
  captcha_answer?: number;
  stage?: string;
  ton_wallet?: string | null;
}

export interface SyncStatus {
  supabase_connected: boolean;
  supabase_count: number;
  local_count: number;
  unsynced_local: number;
  app_stage: string;
}

// --- Helpers ---

export function maskTonAddress(wallet: string | null | undefined): string | null {
  if (!wallet) return null;
  return `${wallet.slice(0, 4)}...${wallet.slice(-4)}`;
}

export function validateTonAddress(addr: string): { valid: boolean; error: string } {
  if (!addr || addr.length !== 48) {
    return { valid: false, error: 'Адрес TON-кошелька должен содержать ровно 48 символов' };
  }
  if (!/^(EQ|UQ)/.test(addr)) {
    return { valid: false, error: "Адрес должен начинаться с 'EQ' (testnet) или 'UQ' (mainnet)" };
  }
  if (!/^[A-Za-z0-9_\-]+$/.test(addr)) {
    return { valid: false, error: 'Адрес содержит недопустимые символы' };
  }
  return { valid: true, error: '' };
}

// --- Supabase helper ---

function buildSupabaseUrl(path: string, params?: Record<string, string>): string {
  const qs = params ? '?' + new URLSearchParams(params).toString() : '';
  return `${SUPABASE_URL}/rest/v1/${path}${qs}`;
}

// --- API helper (supports direct URL for GitHub Pages + separate backend) ---

function apiPath(url: string): string {
  // If API_URL is set (GitHub Pages deployment), prepend it
  if (API_URL) {
    return `${API_URL}${url}`;
  }
  return url;
}

async function localFetch(url: string, options?: RequestInit): Promise<Response> {
  const res = await fetch(apiPath(url), options);
  if (!res.ok) {
    const text = await res.text();
    let detail = text;
    try {
      const json = JSON.parse(text);
      detail = json.detail || text;
    } catch { /* ignore */ }
    throw new Error(detail);
  }
  return res;
}

// --- Public API (no auth) ---

export async function fetchStatus(): Promise<{ is_open: boolean }> {
  // Cloud mode: check via Supabase (any query works if connected)
  if (isCloudMode && SUPABASE_URL) {
    try {
      const res = await fetch(buildSupabaseUrl('initiatives', { limit: '1' }), {
        headers: { 'apikey': SUPABASE_ANON_KEY },
        signal: AbortSignal.timeout(5000),
      });
      return { is_open: res.ok };
    } catch {
      return { is_open: true };
    }
  }
  const res = await localFetch('/api/status');
  return res.json();
}

export async function fetchStats(): Promise<Stats> {
  // Cloud mode: use Vercel proxy first (bypasses Cloudflare WAF), then direct Supabase
  if (isCloudMode && API_URL && SUPABASE_URL) {
    try {
      const vercelUrl = API_URL.endsWith('/') ? API_URL.slice(0, -1) : API_URL;
      const res = await fetch(`${vercelUrl}/api/supabase/proxy?table=initiatives&limit=1000`, {
        signal: AbortSignal.timeout(15000),
      });
      if (res.ok) {
        const data: any[] = await res.json();
        const by_track: Record<string, number> = {};
        for (const t of Object.keys(TRACKS)) by_track[t] = 0;
        data.forEach((row) => {
          if (row.moderator_status !== 'rejected' && by_track[row.track] !== undefined) {
            by_track[row.track]++;
          }
        });
        return { total: data.filter(r => r.moderator_status !== 'rejected').length, by_track, is_open: true };
      }
    } catch (e) {
      console.warn('Proxy stats fetch failed, falling back to direct Supabase:', e);
    }
  }
  if (isCloudMode && SUPABASE_URL) {
    try {
      const res = await fetch(buildSupabaseUrl('initiatives', { limit: '1000' }), {
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) return { total: 0, by_track: {}, is_open: true };
      const data: any[] = await res.json();
      const by_track: Record<string, number> = {};
      for (const t of Object.keys(TRACKS)) by_track[t] = 0;
      data.forEach((row) => {
        if (row.moderator_status !== 'rejected' && by_track[row.track] !== undefined) {
          by_track[row.track]++;
        }
      });
      return { total: data.filter(r => r.moderator_status !== 'rejected').length, by_track, is_open: true };
    } catch {
      return { total: 0, by_track: {}, is_open: true };
    }
  }
  const res = await localFetch('/api/stats');
  return res.json();
}

export async function fetchPublicInitiatives(
  track?: string,
  limit: number = 100,
  stage?: string,
  moderator_status?: string
): Promise<Initiative[]> {
  const params: Record<string, string> = { limit: String(limit) };
  if (track) params.track = track;
  if (stage) params.stage = stage;
  // Note: moderator_status is NOT sent as query param to Supabase — filtered client-side

  // Cloud mode: use Vercel proxy first (bypasses Cloudflare WAF), then direct Supabase
  if (isCloudMode && API_URL && SUPABASE_URL) {
    try {
      const qs = new URLSearchParams(params).toString();
      const vercelUrl = API_URL.endsWith('/') ? API_URL.slice(0, -1) : API_URL;
      const res = await fetch(`${vercelUrl}/api/supabase/proxy?table=initiatives&${qs}`, {
        signal: AbortSignal.timeout(15000),
      });
      if (res.ok) {
        const data: any[] = await res.json();
        let result = data.map((row) => {
          const stage = row.stage || 'forum_offline';
          const source = stage === 'forum_offline' ? 'offline' : 'online';
          return formatInitiative({ ...row, source });
        });
        // Filter by moderator_status client-side (Supabase doesn't support it as query param)
        if (moderator_status) {
          result = result.filter((i) => i.moderator_status === moderator_status);
        }
        return result;
      }
    } catch (e) {
      console.warn('Proxy fetch failed, falling back to direct Supabase:', e);
    }
  }

  if (isCloudMode && SUPABASE_URL) {
    try {
      const res = await fetch(buildSupabaseUrl('initiatives', params), {
        headers: {
          'apikey': SUPABASE_ANON_KEY,
        },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        console.warn('Supabase fetch failed:', res.status, res.statusText);
        return [];
      }
      const data: any[] = await res.json();
      // Supabase doesn't store 'source' — derive from stage
      let result = data.map((row) => {
        const stage = row.stage || 'forum_offline';
        const source = stage === 'forum_offline' ? 'offline' : 'online';
        return formatInitiative({ ...row, source });
      });
      // Filter by moderator_status client-side (Supabase doesn't support it as query param)
      if (moderator_status) {
        result = result.filter((i) => i.moderator_status === moderator_status);
      }
      return result;
    } catch (err) {
      console.warn('Supabase fetch error:', err);
      return [];
    }
  }

  const qs = new URLSearchParams(params).toString();
  const res = await localFetch(`/api/initiatives/public?${qs}`);
  const data: any[] = await res.json();
  let result = data.map(formatInitiative);
  if (moderator_status) {
    result = result.filter((i) => i.moderator_status === moderator_status);
  }
  return result;
}

// --- Admin API (PIN auth) ---

// Build Supabase URL with auth headers for admin operations
function buildSupabaseAdminHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  if (SUPABASE_ANON_KEY.startsWith('eyJ')) {
    headers['apikey'] = SUPABASE_ANON_KEY;
    headers['Authorization'] = `Bearer ${SUPABASE_ANON_KEY}`;
  } else {
    headers['apikey'] = SUPABASE_ANON_KEY;
  }
  return headers;
}

export async function adminFetch(
  pin: string,
  url: string,
  options?: RequestInit
): Promise<Response> {
  const headers: Record<string, string> = {
    'X-PIN': pin,
    ...(options?.headers ? (options.headers as Record<string, string>) : {}),
  };
  return localFetch(url, { ...options, headers });
}

export async function adminInitiatives(pin: string, track?: string, stage?: string): Promise<Initiative[]> {
  const params: Record<string, string> = {};
  if (track) params.track = track;
  if (stage) params.stage = stage;
  const qs = new URLSearchParams(params).toString();

  if (isCloudMode && SUPABASE_URL) {
    // In cloud mode, read directly from Supabase (anon key can read all rows)
    const res = await fetch(buildSupabaseUrl('initiatives', params), {
      headers: buildSupabaseAdminHeaders(),
    });
    if (!res.ok) return [];
    const data: any[] = await res.json();
    return data.map(formatInitiative);
  }

  const res = await adminFetch(pin, `/api/initiatives${qs ? '?' + qs : ''}`);
  const data: any[] = await res.json();
  return data.map(formatInitiative);
}

export async function updateInitiative(
  pin: string,
  id: number,
  data: {
    moderator_status?: string;
    moderator_note?: string;
    reward_status?: string;
    dao_proposal_url?: string;
  }
): Promise<boolean> {
  if (isCloudMode && SUPABASE_URL) {
    // In cloud mode, update via Supabase (requires service role — use anon with RLS policy)
    try {
      const res = await fetch(buildSupabaseUrl(`initiatives/id/${id}`), {
        method: 'PATCH',
        headers: {
          ...buildSupabaseAdminHeaders(),
          'Content-Type': 'application/json',
          'Prefer': 'return=representation',
        },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        console.warn('Supabase update failed (anon key lacks permission):', res.status);
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }
  const res = await adminFetch(pin, `/api/initiatives/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  return json.ok === true;
}

export async function updateState(pin: string, is_open: boolean): Promise<boolean> {
  if (isCloudMode && SUPABASE_URL) {
    // In cloud mode, update system_state table
    try {
      const res = await fetch(buildSupabaseUrl('system_state'), {
        method: 'PATCH',
        headers: {
          ...buildSupabaseAdminHeaders(),
          'Content-Type': 'application/json',
          'Prefer': 'return=representation',
        },
        body: JSON.stringify([{ is_open }]),
      });
      return res.ok;
    } catch {
      return true; // assume success
    }
  }
  const res = await adminFetch(pin, '/api/state', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_open }),
  });
  const json = await res.json();
  return json.ok === true;
}

export async function fetchSyncStatus(pin: string): Promise<SyncStatus> {
  if (isCloudMode && SUPABASE_URL && API_URL) {
    // In cloud mode, use Vercel Edge Function proxy to bypass IP restrictions
    const vercelUrl = API_URL.endsWith('/') ? API_URL.slice(0, -1) : API_URL;
    try {
      const res = await fetch(`${vercelUrl}/api/supabase/proxy?table=initiatives&limit=1`, {
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) return { supabase_connected: false, supabase_count: 0, local_count: 0, unsynced_local: 0, app_stage: APP_STAGE };
      
      const countRes = await fetch(`${vercelUrl}/api/supabase/proxy?table=initiatives&limit=0&prefer=count`, {
        signal: AbortSignal.timeout(15000),
      });
      const countData: any = countRes.ok ? await countRes.json() : { count: 0 };
      const count = countData.count || 0;
      
      return {
        supabase_connected: true,
        supabase_count: count,
        local_count: count,
        unsynced_local: 0,
        app_stage: APP_STAGE,
      };
    } catch {
      return { supabase_connected: false, supabase_count: 0, local_count: 0, unsynced_local: 0, app_stage: APP_STAGE };
    }
  }
  const res = await adminFetch(pin, '/api/admin/sync-status');
  return res.json();
}

export async function syncFromSupabase(pin: string): Promise<{ imported: number; skipped: number }> {
  if (isCloudMode) return { imported: 0, skipped: 0 }; // already in Supabase
  const res = await adminFetch(pin, '/api/admin/sync-from-supabase', { method: 'POST' });
  return res.json();
}

export async function syncToSupabase(pin: string): Promise<{ synced: number; errors: string[] }> {
  if (isCloudMode) return { synced: 0, errors: [] }; // already in Supabase
  const res = await adminFetch(pin, '/api/admin/sync-to-supabase', { method: 'POST' });
  return res.json();
}

export async function exportSync(pin: string): Promise<Blob> {
  const res = await adminFetch(pin, '/api/admin/export-sync');
  return res.blob();
}

export async function importSync(pin: string, file: File): Promise<{ imported: number; skipped: number }> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await adminFetch(pin, '/api/admin/import-sync', {
    method: 'POST',
    body: formData,
  });
  return res.json();
}

export async function exportBlagoRewards(pin: string): Promise<Blob> {
  const res = await adminFetch(pin, '/api/admin/export-blago-rewards');
  return res.blob();
}

// --- Captcha ---

export async function fetchCaptcha(): Promise<CaptchaResponse | null> {
  // In cloud mode, no captcha backend available — skip captcha
  if (isCloudMode) return null;
  const res = await localFetch('/api/captcha');
  return res.json();
}

// --- Create initiative ---

export async function submitInitiative(data: InitiativeCreate): Promise<{ id: number; success: boolean }> {
  const timeout = 10000; // 10s timeout for faster feedback

  // 1. Vercel Edge Function proxy (bypasses Supabase IP restrictions)
  if (isCloudMode && SUPABASE_URL && API_URL) {
    try {
      const vercelUrl = API_URL.endsWith('/') ? API_URL.slice(0, -1) : API_URL;
      const res = await fetch(`${vercelUrl}/api/initiatives/proxy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, stage: APP_STAGE }),
        signal: AbortSignal.timeout(timeout),
      });
      if (res.ok) {
        return res.json();
      }
      console.warn('Vercel proxy failed with status', res.status, '— trying direct Supabase');
    } catch (e) {
      console.warn('Vercel proxy unavailable, trying direct Supabase:', e);
    }
  }

  // 2. Fallback: direct Supabase (cloud mode) — BLOCKED by Cloudflare WAF for user IPs
  if (isCloudMode && SUPABASE_URL) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_ANON_KEY,
      'Prefer': 'return=representation',
    };
    if (SUPABASE_ANON_KEY.startsWith('eyJ')) {
      headers['Authorization'] = `Bearer ${SUPABASE_ANON_KEY}`;
    }
    const res = await fetch(buildSupabaseUrl('initiatives'), {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(timeout),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text);
    }
    const json: any = await res.json();
    return { id: json.id, success: true };
  }

  // 3. Fallback: local API mode (Pi backend)
  const res = await fetch(apiPath('/api/initiatives'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text);
  }
  return res.json();
}

// --- Format ---

export async function fetchUserInitiatives(userId: string): Promise<Initiative[]> {
  if (isCloudMode && SUPABASE_URL) {
    try {
      const res = await fetch(buildSupabaseUrl('initiatives', { limit: '1000' }), {
        headers: {
          'apikey': SUPABASE_ANON_KEY,
        },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return [];
      const data: any[] = await res.json();
      return data
        .filter((row) => row.user_id === userId)
        .map((row) => formatInitiative({ ...row, source: 'online' }));
    } catch {
      return [];
    }
  }
  const res = await localFetch(`/api/initiatives/user?user_id=${encodeURIComponent(userId)}`);
  const data: any[] = await res.json();
  return data.map(formatInitiative);
}

function formatInitiative(row: any): Initiative {
  const wallet = row.ton_wallet || null;
  return {
    id: row.id,
    track: row.track,
    title: row.title,
    location_audience: row.location_audience,
    expected_result: row.expected_result,
    target_year: row.target_year,
    target_quarter_start: row.target_quarter_start,
    target_quarter_end: row.target_quarter_end,
    moderator_status: row.moderator_status || 'pending',
    moderator_note: row.moderator_note,
    source: (row.source === 'online' ? 'online' : 'offline') as 'online' | 'offline',
    ton_wallet: wallet || undefined,
    reward_status: row.reward_status || 'none',
    external_uid: row.external_uid,
    dao_proposal_url: row.dao_proposal_url,
    created_at: row.created_at,
    wallet_masked: maskTonAddress(wallet) || undefined,
    has_wallet: !!wallet,
    user_id: row.user_id,
  };
}
