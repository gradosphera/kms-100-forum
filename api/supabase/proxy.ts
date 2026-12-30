/**
 * Vercel Edge Function — proxy for reading from Supabase.
 * 
 * This bypasses IP-based rate limiting by forwarding requests through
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
  const table = url.searchParams.get('table') || 'initiatives';
  const prefer = url.searchParams.get('prefer');

  // Build Supabase query params from all query params EXCEPT 'table'
  // This forwards track, stage, limit, and any other filter params
  const params = new URLSearchParams();
  for (const [key, value] of url.searchParams) {
    if (key !== 'table') {
      params.set(key, value);
    }
  }
  // Default limit to 1000 if not specified
  if (!params.has('limit')) {
    params.set('limit', '1000');
  }

  const supabaseUrl = `${SUPABASE_URL}/rest/v1/${table}`;

  try {
    const queryString = params.toString();
    const fullUrl = queryString ? `${supabaseUrl}?${queryString}` : supabaseUrl;
    const response = await fetch(fullUrl, {
      method: 'GET',
      headers: {
        'apikey': SUPABASE_ANON,
        'Authorization': `Bearer ${SUPABASE_ANON}`,
        'Content-Type': 'application/json',
        ...(prefer ? { 'Prefer': prefer } : {}),
      },
    });

    if (!response.ok) {
      const text = await response.text();
      return new Response(
        JSON.stringify({ error: `Supabase error: ${response.status} ${text.substring(0, 200)}` }),
        { status: response.status, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
      );
    }

    const data = await response.json();
    const countHeader = response.headers.get('content-range');
    let count = 0;
    if (countHeader && countHeader.includes('/')) {
      count = parseInt(countHeader.split('/')[1], 10);
    } else {
      count = Array.isArray(data) ? data.length : 0;
    }

    return new Response(
      JSON.stringify({ count, data }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: `Network error: ${error.message}` }),
      { status: 502, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
    );
  }
}
