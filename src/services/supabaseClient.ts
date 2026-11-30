import { SUPABASE_URL, SUPABASE_ANON_KEY } from '@/config/env';

export function getSupabaseHeaders(): Record<string, string> {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
  };
}

export function buildSupabaseUrl(path: string, params?: Record<string, string>): string {
  const qs = params ? '?' + new URLSearchParams(params).toString() : '';
  return `${SUPABASE_URL}/rest/v1/${path}${qs}`;
}
