/**
 * Vercel Edge Function — proxy for reading public initiatives from Supabase.
 * 
 * This bypasses Cloudflare WAF IP-based blocking by forwarding requests through
 * the Vercel edge network instead of directly from the user's browser.
 * 
 * Deploy to Vercel with: vercel --prod
 * Required env vars: SUPABASE_URL, SUPABASE_ANON_KEY
 */

export const config = {
  runtime: 'edge',
};

declare global {
  namespace NodeJS {
    interface ProcessEnv {
      SUPABASE_URL: string;
      SUPABASE_ANON_KEY: string;
    }
  }
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, apikey, Authorization',
};

export default async function handler(request: Request): Promise<Response> {
  // Handle CORS preflight
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const SUPABASE_URL = process.env.SUPABASE_URL;
  const SUPABASE_ANON = process.env.SUPABASE_ANON_KEY;

  if (!SUPABASE_URL || !SUPABASE_ANON) {
    return new Response(
      JSON.stringify({ error: 'Supabase configuration missing' }),
      { status: 503, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
    );
  }

  const url = new URL(request.url);
  const limit = url.searchParams.get('limit') || '100';
  const track = url.searchParams.get('track');
  const stage = url.searchParams.get('stage');

  const supabaseUrl = `${SUPABASE_URL}/rest/v1/initiatives?limit=${limit}`;

  // Build filter headers (Supabase RLS filter)
  const filters: string[] = [];
  if (track) {
    filters.push(`track.eq.${track}`);
  }
  if (stage) {
    filters.push(`stage.eq.${stage}`);
  }
  // Always exclude rejected
  filters.push(`moderator_status.neq.rejected`);

  const headers: Record<string, string> = {
    'apikey': SUPABASE_ANON,
    'Authorization': `Bearer ${SUPABASE_ANON}`,
    'Content-Type': 'application/json',
    'Prefer': `filter=${filters.join(',')}`,
  };

  try {
    const response = await fetch(supabaseUrl, {
      method: 'GET',
      headers,
    });

    if (!response.ok) {
      const text = await response.text();
      return new Response(
        JSON.stringify({ error: `Supabase error: ${response.status} ${text.substring(0, 200)}` }),
        { status: response.status, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
      );
    }

    const data = await response.json();
    return new Response(
      JSON.stringify(data),
      { status: 200, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: `Network error: ${error.message}` }),
      { status: 502, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
    );
  }
}
