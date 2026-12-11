/**
 * Vercel Edge Function — proxy for submitting initiatives to Supabase.
 * 
 * This bypasses IP-based rate limiting by forwarding requests through
 * the Vercel edge network instead of directly from the user's browser.
 * 
 * Deploy to Vercel with: vercel --prod
 * Required env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 */

export const config = {
  runtime: 'edge',
};

// Vercel Edge Runtime provides process.env as a global (not Node.js)
declare global {
  namespace NodeJS {
    interface ProcessEnv {
      SUPABASE_URL: string;
      SUPABASE_SERVICE_ROLE_KEY: string;
    }
  }
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export default async function handler(request: Request): Promise<Response> {
  // Handle CORS preflight
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const SUPABASE_URL = process.env.SUPABASE_URL;
  const SUPABASE_SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE) {
    return new Response(
      JSON.stringify({ error: 'Supabase configuration missing' }),
      { status: 503, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
    );
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ error: 'Invalid JSON body' }),
      { status: 400, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
    );
  }

  // Validate required fields
  const { track, title, location_audience, expected_result } = body;
  if (!track || !title || !location_audience || !expected_result) {
    return new Response(
      JSON.stringify({ error: 'Missing required fields' }),
      { status: 400, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
    );
  }

  // Forward to Supabase with service role key (bypasses RLS constraints)
  const supabaseUrl = `${SUPABASE_URL}/rest/v1/initiatives`;
  
  try {
    const response = await fetch(supabaseUrl, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_SERVICE_ROLE,
        'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation',
      },
      body: JSON.stringify({
        stage: (body.stage || 'pre_forum').toLowerCase().replace(/-/g, '_'),
        track: body.track,
        title: body.title,
        location_audience: body.location_audience,
        expected_result: body.expected_result,
        target_year: body.target_year,
        target_quarter_start: body.target_quarter_start,
        target_quarter_end: body.target_quarter_end,
        device_hash: body.device_hash,
        ton_wallet: body.ton_wallet,
        user_id: body.user_id,
      }),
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
      JSON.stringify({ id: data.id, success: true }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: `Network error: ${error.message}` }),
      { status: 502, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
    );
  }
}
